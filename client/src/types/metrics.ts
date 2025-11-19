import { z } from 'zod';

// CPM Task type for Critical Path Method calculations
export interface CPMTask {
  id: number;
  name: string;
  duration: number; // in days
  dependencies: number[]; // array of task IDs this task depends on
  earlyStart: number; // calculated early start time
  earlyFinish: number; // calculated early finish time
  lateStart: number; // calculated late start time
  lateFinish: number; // calculated late finish time
  totalFloat: number; // calculated total float (slack)
  isCritical: boolean; // whether this task is on the critical path
  status: 'scheduled' | 'active' | 'complete' | 'at-risk';
  progressPercent: number;
  estimatedCost: string | number; // Backend returns string, client may parse to number
  actualCost: string | number; // Backend returns string, client may parse to number
  startDate: string;
  endDate: string;
  projectId: number;
}

// Zod schema for CPM Task validation
export const CPMTaskSchema = z.object({
  id: z.number(),
  name: z.string(),
  duration: z.number().min(0),
  dependencies: z.array(z.number()),
  earlyStart: z.number(),
  earlyFinish: z.number(),
  lateStart: z.number(),
  lateFinish: z.number(),
  totalFloat: z.number(),
  isCritical: z.boolean(),
  status: z.enum(['scheduled', 'active', 'complete', 'at-risk']),
  progressPercent: z.number().min(0).max(100),
  estimatedCost: z.union([z.string(), z.number()]).transform(val => typeof val === 'string' ? parseFloat(val) : val),
  actualCost: z.union([z.string(), z.number()]).transform(val => typeof val === 'string' ? parseFloat(val) : val),
  startDate: z.string(),
  endDate: z.string(),
  projectId: z.number(),
});

// Earned Value Metrics type
export interface EarnedValueMetrics {
  plannedValue: number;
  earnedValue: number;
  actualCost: number;
  scheduleVariance: number;
  costVariance: number;
  schedulePerformanceIndex: number;
  costPerformanceIndex: number;
  budgetAtCompletion: number;
  estimateAtCompletion: number;
  varianceAtCompletion: number;
}

// Zod schema for Earned Value Metrics validation
export const EarnedValueMetricsSchema = z.object({
  plannedValue: z.number(),
  earnedValue: z.number(),
  actualCost: z.number(),
  scheduleVariance: z.number(),
  costVariance: z.number(),
  schedulePerformanceIndex: z.number(),
  costPerformanceIndex: z.number(),
  budgetAtCompletion: z.number().optional(),
  estimateAtCompletion: z.number().optional(),
  varianceAtCompletion: z.number().optional(),
});

// Schedule Metrics type
export interface ScheduleMetrics {
  criticalPathLength: number;
  totalFloat: number;
  resourceEfficiency: number;
  scheduleCompression: number;
  parallelActivities: number;
  riskScore: number;
}

// Zod schema for Schedule Metrics validation
export const ScheduleMetricsSchema = z.object({
  criticalPathLength: z.number(),
  totalFloat: z.number(),
  resourceEfficiency: z.number().min(0).max(100),
  scheduleCompression: z.number(),
  parallelActivities: z.number(),
  riskScore: z.number().min(0).max(100),
});

// Task validation schema for mutations
export const TaskUpdateSchema = z.object({
  name: z.string().optional(),
  status: z.enum(['scheduled', 'active', 'complete', 'at-risk']).optional(),
  progressPercent: z.number().min(0).max(100).optional(),
  estimatedCost: z.union([z.string(), z.number()]).transform(val => typeof val === 'string' ? parseFloat(val) : val).optional(),
  actualCost: z.union([z.string(), z.number()]).transform(val => typeof val === 'string' ? parseFloat(val) : val).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  dependencies: z.string().optional(),
  description: z.string().optional(),
}).refine((data) => {
  // Validate that actualCost doesn't exceed estimatedCost by more than 200%
  if (data.actualCost && data.estimatedCost) {
    return Number(data.actualCost) <= Number(data.estimatedCost) * 2;
  }
  return true;
}, {
  message: "Actual cost cannot exceed 200% of estimated cost",
  path: ["actualCost"]
});

// Project validation schema
export const ProjectUpdateSchema = z.object({
  name: z.string().optional(),
  totalBudget: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  location: z.string().optional(),
  description: z.string().optional(),
}).refine((data) => {
  // Validate date range if both dates are provided
  if (data.startDate && data.endDate) {
    return new Date(data.startDate) <= new Date(data.endDate);
  }
  return true;
}, {
  message: "End date must be after start date",
  path: ["endDate"]
});