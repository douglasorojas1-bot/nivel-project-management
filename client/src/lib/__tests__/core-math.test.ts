import { describe, it, expect, vi } from 'vitest';

import { calculateCPM } from '../cpm-calculations';
import { calculateCompleteEarnedValueMetrics } from '../earned-value';
import type { Task } from '@shared/schema';

vi.mock('../timezone-utils', () => ({
  getCurrentUtcDate: () => new Date('2024-01-06T00:00:00Z'),
  parseTaskDateToUtc: (date: string | Date) => (date instanceof Date ? date : new Date(date)),
  calculateTimeElapsed: () => 0,
}));

const makeTask = (overrides: Partial<Task>): Task => ({
  id: 1,
  projectId: 1,
  name: 'Task',
  description: 'Test task',
  startDate: '2024-01-01',
  endDate: '2024-01-02',
  baselineStartDate: null,
  baselineEndDate: null,
  estimatedCost: '0',
  actualCost: '0',
  progressPercent: 0,
  status: 'scheduled',
  statusOverride: null,
  dependencies: '',
  phase: 'Other',
  contractor: null,
  subcontractor: null,
  assigneeId: null,
  lastModifiedById: null,
  lastModifiedAt: null,
  createdAt: new Date('2024-01-01T00:00:00Z'),
  ...overrides,
} as unknown as Task);

describe('calculateCPM', () => {
  it('identifies the critical path for a linear sequence', () => {
    const tasks: Task[] = [
      makeTask({ id: 1, name: 'A', startDate: '2024-01-01', endDate: '2024-01-03', dependencies: '' }),
      makeTask({ id: 2, name: 'B', startDate: '2024-01-03', endDate: '2024-01-06', dependencies: '1' }),
      makeTask({ id: 3, name: 'C', startDate: '2024-01-06', endDate: '2024-01-09', dependencies: '2' }),
    ];

    const result = calculateCPM(tasks);

    const criticalPath = result.filter(task => task.isCritical).map(task => task.id);
    const floats = result.map(task => task.float);

    expect(criticalPath).toEqual([1, 2, 3]);
    floats.forEach(value => expect(value).toBeCloseTo(0));
  });

  it('calculates task float as Late Start minus Early Start', () => {
    const tasks: Task[] = [
      makeTask({ id: 1, name: 'A', startDate: '2024-01-01', endDate: '2024-01-03', dependencies: '' }),
      makeTask({ id: 2, name: 'B', startDate: '2024-01-03', endDate: '2024-01-05', dependencies: '1' }),
      makeTask({ id: 3, name: 'C', startDate: '2024-01-03', endDate: '2024-01-07', dependencies: '1' }),
    ];

    const result = calculateCPM(tasks);
    const taskB = result.find(task => task.id === 2);
    const taskC = result.find(task => task.id === 3);

    expect(taskB).toBeDefined();
    expect(taskC).toBeDefined();
    expect(taskB?.float).toBeCloseTo((taskB?.ls ?? 0) - (taskB?.es ?? 0));
    expect(taskB?.float).toBeGreaterThan(0);
    expect(taskC?.float).toBeCloseTo(0);
  });
});

describe('calculateCompleteEarnedValueMetrics', () => {
  it('computes SPI and CPI as EV divided by PV and AC', () => {
    const tasks: Task[] = [
      makeTask({
        id: 1,
        name: 'Structural',
        estimatedCost: '100',
        actualCost: '60',
        progressPercent: 50,
        startDate: '2024-01-01',
        endDate: '2024-01-11',
      }),
      makeTask({
        id: 2,
        name: 'MEP',
        estimatedCost: '50',
        actualCost: '30',
        progressPercent: 20,
        startDate: '2024-01-01',
        endDate: '2024-01-11',
      }),
    ];

    const metrics = calculateCompleteEarnedValueMetrics(tasks);

    expect(metrics.schedulePerformanceIndex).toBeCloseTo(0.8, 3); // 60 / 75
    expect(metrics.costPerformanceIndex).toBeCloseTo(0.667, 3); // 60 / 90
  });

  it('handles zero planned value without producing NaN SPI', () => {
    const tasks: Task[] = [
      makeTask({
        id: 1,
        name: 'Future task',
        estimatedCost: '100',
        actualCost: '20',
        progressPercent: 50,
        startDate: '2024-02-01',
        endDate: '2024-02-05',
      }),
    ];

    const metrics = calculateCompleteEarnedValueMetrics(tasks);

    expect(metrics.plannedValue).toBe(0);
    expect(metrics.schedulePerformanceIndex).toBe(1); // fallback when PV is 0
    expect(Number.isNaN(metrics.schedulePerformanceIndex)).toBe(false);
  });
});

