import type { Project } from '@shared/schema';

export interface ProjectSummary extends Pick<Project, 'id' | 'name' | 'startDate' | 'endDate' | 'totalBudget' | 'description' | 'location'> {}

export interface BaselineSnapshot {
  id: string;
  name: string;
  type?: 'auto' | 'milestone' | 'weekly' | 'manual';
  createdAt: string;
  scheduleVariance: number;
  costVariance: number;
  spi: number;
  cpi: number;
  progressPercent: number;
  totalBudget: number;
  isActive: boolean;
  milestonePercent?: number;
}

export interface ExportChartSelection {
  kpiMetrics: boolean;
  cashFlowForecast: boolean;
  performanceIntelligence: boolean;
  ganttChart: boolean;
}

export type ChartImageMap = Record<string, string>;
