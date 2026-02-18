import { Task, Project, ChangeOrder } from "@shared/schema";

import { EarnedValueMetrics } from "@/types/metrics";
import { TaskDrawerData } from "./utils/task-drawer";

export interface ViewProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: EarnedValueMetrics | null;
  currentApprovedBudget?: number; // CO-adjusted budget (BAC + approved COs)
  changeOrders?: ChangeOrder[];
  updateTask?: (taskId: number, updates: Partial<Task>) => Promise<void>;
  updateTaskProgress?: (taskId: number, progress: number, actualCost: number) => Promise<void>;
  refreshAll?: () => Promise<void>;
  headerless?: boolean;
  gridId?: string;
  resetToTodayKey?: number;
  onUserPan?: () => void;
  zoomLevel?: number;
  zoomToFit?: boolean;
  onZoomChange?: (days: number) => void;
  openScheduleCardDialog?: (card: "plannedDuration" | "daysInProgress" | "atRiskTasks" | "daysRemaining") => void;
  openDetailCardDialog?: (
    card:
      | "totalTasks"
      | "completedTasks"
      | "atRiskTasks"
      | "overdueTasks"
      | "estBudget"
      | "actualCost"
      | "avgProgress"
      | "budgetVariance"
  ) => void;
  openMetricDialog?: (metric: "criticalPath" | "totalFloat" | "parallelActivities" | "riskScore") => void;
  openMilestoneDrawer?: (milestone: TaskDrawerData) => void;
  filteredTasks?: Task[];
  searchTerm?: string;
  setSearchTerm?: (value: string) => void;
  activeFilters?: string[];
  setActiveFilters?: (value: string[]) => void;
}
