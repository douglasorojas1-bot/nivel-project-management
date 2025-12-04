import React, { useState } from "react";
import { RiskAlertsDrawer } from "./risk-alerts-drawer";
import { Project, Task } from "@shared/schema";

interface ProjectSidebarProps {
  project: Project;
  tasks: Task[];
  riskCounts: { Critical: number; High: number; Medium: number };
  onFilterByTrade?: (trade: string) => void;
  adaptiveThresholds?: any;
  projectContext?: any;
  refreshStrategy?: any;
  lastUpdated?: Date;
  currentApprovedBudget?: number;
}

export function ProjectSidebar({
  project,
  tasks,
  riskCounts,
  onFilterByTrade,
  adaptiveThresholds,
  projectContext,
  refreshStrategy,
  lastUpdated,
  currentApprovedBudget
}: ProjectSidebarProps) {
  const [isRiskDrawerOpen, setIsRiskDrawerOpen] = useState(false);

  const handleRiskDrawerOpen = () => {
    setIsRiskDrawerOpen(true);
  };

  const handleFilterByTrade = (trade: string) => {
    if (onFilterByTrade) {
      onFilterByTrade(trade);
    }
    setIsRiskDrawerOpen(false);
  };

  const fallbackBudget =
    typeof project?.totalBudget === "number"
      ? project.totalBudget
      : typeof project?.totalBudget === "string"
        ? parseFloat(project.totalBudget) || 0
        : 0;
  const resolvedBudget =
    typeof currentApprovedBudget === "number" && Number.isFinite(currentApprovedBudget)
      ? currentApprovedBudget
      : fallbackBudget;

  return (
    <div className="space-y-6">
      {/* Risk Alerts Drawer */}
      <RiskAlertsDrawer 
        open={isRiskDrawerOpen}
        onOpenChange={setIsRiskDrawerOpen}
        tasks={tasks}
        projectEndDate={project.endDate}
        onFilterByTrade={handleFilterByTrade}
        projectBudget={resolvedBudget}
      />
    </div>
  );
}
