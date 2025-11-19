import { z } from "zod";

// Mock Schema Types matching the structure expected by the provided code
export interface Project {
  id: number;
  name: string;
  description: string | null;
  location: string | null;
  startDate: Date;
  endDate: Date;
  totalBudget: string;
  createdAt: Date;
}

export interface Task {
  id: number;
  projectId: number;
  name: string;
  description: string | null;
  startDate: Date;
  endDate: Date;
  baselineStartDate: Date | null;
  baselineEndDate: Date | null;
  estimatedCost: string;
  actualCost: string | null;
  progressPercent: number | null;
  status: string | null; // scheduled, active, completed, at-risk, delayed
  dependencies: string | null;
  createdAt: Date;
}
