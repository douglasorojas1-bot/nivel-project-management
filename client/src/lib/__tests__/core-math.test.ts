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

    const result = calculateCPM(tasks).tasks;

    const criticalPath = result.filter(task => task.isCritical).map(task => task.id);
    const floats = result.map(task => task.float);

    expect(criticalPath).toEqual([1, 2, 3]);
    floats.forEach(value => expect(value).toBeCloseTo(0));
  });

  it('calculates task float as Late Start minus Early Start', () => {
    const tasks: Task[] = [
      makeTask({ id: 1, name: 'A', startDate: '2024-01-01', endDate: '2024-01-03', dependencies: '' }),
      makeTask({ id: 2, name: 'B', startDate: '2024-01-03', endDate: '2024-01-05', dependencies: '1' }),
      makeTask({ id: 3, name: 'C', startDate: '2024-01-03', endDate: '2024-01-08', dependencies: '1' }),
    ];

    const result = calculateCPM(tasks).tasks;
    const taskB = result.find(task => task.id === 2);
    const taskC = result.find(task => task.id === 3);

    expect(taskB).toBeDefined();
    expect(taskC).toBeDefined();
    expect(taskB?.float).toBeCloseTo((taskB?.ls ?? 0) - (taskB?.es ?? 0));
    expect(taskB?.float).toBeGreaterThan(0);
    expect(taskC?.float).toBeCloseTo(0);
  });

  it('marks the minimum-float path as critical when global float exists', () => {
    const tasks: Task[] = [
      makeTask({ id: 1, name: 'A', startDate: '2024-01-01', endDate: '2024-01-03', dependencies: '' }),
      makeTask({ id: 2, name: 'B', startDate: '2024-01-03', endDate: '2024-01-08', dependencies: '1' }),
      makeTask({ id: 3, name: 'C', startDate: '2024-01-03', endDate: '2024-01-05', dependencies: '1' }),
      makeTask({ id: 4, name: 'D', startDate: '2024-01-08', endDate: '2024-01-10', dependencies: '2,3' }),
    ];

    const constrained = calculateCPM(tasks, { requiredFinishDate: '2024-01-20' }).tasks;
    const criticalIds = constrained
      .filter((task) => task.isCritical)
      .map((task) => task.id)
      .sort((a, b) => a - b);

    expect(Math.min(...constrained.map((task) => task.float))).toBeGreaterThan(0);
    expect(criticalIds).toEqual([1, 2, 4]);
    expect(constrained.find((task) => task.id === 3)?.isCritical).toBe(false);
  });

  it('supports switching between calendar and business duration modes', () => {
    const tasks: Task[] = [
      makeTask({
        id: 11,
        name: 'Weekend-spanning task',
        startDate: '2024-01-05',
        endDate: '2024-01-10',
      }),
    ];

    const businessResult = calculateCPM(tasks).tasks;
    const calendarResult = calculateCPM(tasks, { calendarMode: 'calendar' }).tasks;

    expect(businessResult[0].duration).toBe(3);
    expect(businessResult[0].ef).toBe(3);
    expect(calendarResult[0].duration).toBe(5);
    expect(calendarResult[0].ef).toBe(5);
  });

  it('supports project-specific nonWorkingDates in business mode', () => {
    const tasks: Task[] = [
      makeTask({
        id: 12,
        name: 'Holiday-affected task',
        startDate: '2024-01-05',
        endDate: '2024-01-10',
      }),
    ];

    const businessResult = calculateCPM(tasks, { calendarMode: 'business' }).tasks;
    const holidayResult = calculateCPM(tasks, {
      calendarMode: 'business',
      nonWorkingDates: new Set(['2024-01-08']),
    }).tasks;

    expect(businessResult[0].duration).toBe(3);
    expect(holidayResult[0].duration).toBe(2);
  });

  it('returns explicit error for missing dependency references', () => {
    const tasks: Task[] = [
      makeTask({ id: 1, name: 'A', dependencies: '' }),
      makeTask({ id: 2, name: 'B', dependencies: '1,99' }),
    ];

    const result = calculateCPM(tasks);

    expect(result.error).toBe('missing_dependency');
    expect(result.tasks).toEqual([]);
    expect(result.missingDependencyIds).toEqual([99]);
    expect(result.missingDependencies).toEqual([{ taskId: 2, dependencyId: 99 }]);
  });

  it('returns explicit error for circular dependencies', () => {
    const tasks: Task[] = [
      makeTask({ id: 1, name: 'A', dependencies: '2' }),
      makeTask({ id: 2, name: 'B', dependencies: '1' }),
    ];

    const result = calculateCPM(tasks);

    expect(result.error).toBe('circular_dependency');
    expect(result.tasks).toEqual([]);
    expect(result.cycleTaskIds?.sort((a, b) => a - b)).toEqual([1, 2]);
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

    expect(metrics.schedulePerformanceIndex).toBeCloseTo(0.8, 3);
    expect(metrics.costPerformanceIndex).toBeCloseTo(0.667, 3);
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
    expect(metrics.schedulePerformanceIndex).toBe(1);
    expect(metrics.schedulePerformanceState).toBe('ahead_prestart');
    expect(metrics.schedulePerformanceIndexRaw).toBeNull();
    expect(Number.isNaN(metrics.schedulePerformanceIndex)).toBe(false);
  });

  it('marks pre-start period as neutral when EV and PV are zero', () => {
    const tasks: Task[] = [
      makeTask({
        id: 9,
        name: 'Not started',
        estimatedCost: '100',
        actualCost: '0',
        progressPercent: 0,
        startDate: '2024-02-01',
        endDate: '2024-02-05',
      }),
    ];

    const metrics = calculateCompleteEarnedValueMetrics(tasks);

    expect(metrics.plannedValue).toBe(0);
    expect(metrics.earnedValue).toBe(0);
    expect(metrics.schedulePerformanceIndex).toBe(1);
    expect(metrics.schedulePerformanceState).toBe('on_plan_prestart');
    expect(metrics.schedulePerformanceIndexRaw).toBeNull();
  });

  it('keeps decimal money arithmetic stable via cent-based math', () => {
    const tasks: Task[] = [
      makeTask({
        id: 20,
        estimatedCost: '0.10',
        actualCost: '0.10',
        progressPercent: 100,
        startDate: '2024-01-01',
        endDate: '2024-01-05',
      }),
      makeTask({
        id: 21,
        estimatedCost: '0.20',
        actualCost: '0.20',
        progressPercent: 100,
        startDate: '2024-01-01',
        endDate: '2024-01-05',
      }),
    ];

    const metrics = calculateCompleteEarnedValueMetrics(tasks);

    expect(metrics.earnedValue).toBe(0.3);
    expect(metrics.actualCost).toBe(0.3);
    expect(metrics.costVariance).toBe(0);
  });
});

describe('calculateCPM (deadline constrained)', () => {
  it('produces negative float when required finish is before natural finish', () => {
    const tasks: Task[] = [
      makeTask({ id: 1, name: 'A', startDate: '2024-01-01', endDate: '2024-01-04', dependencies: '' }),
      makeTask({ id: 2, name: 'B', startDate: '2024-01-04', endDate: '2024-01-08', dependencies: '1' }),
    ];

    const unconstrained = calculateCPM(tasks, { requiredFinishDate: null }).tasks;
    const constrained = calculateCPM(tasks, { requiredFinishDate: '2024-01-06' }).tasks;

    expect(unconstrained.every((task) => task.float >= 0)).toBe(true);
    expect(constrained.some((task) => task.float < 0)).toBe(true);
    expect(constrained.every((task) => task.isCritical)).toBe(true);
  });
});
