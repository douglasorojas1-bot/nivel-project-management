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
}

export function ProjectSidebar({
  project,
  tasks,
  riskCounts,
  onFilterByTrade,
  adaptiveThresholds,
  projectContext,
  refreshStrategy,
  lastUpdated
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

  return (
    <div className="space-y-6">
      {/* Risk Alerts Drawer */}
      <RiskAlertsDrawer 
        open={isRiskDrawerOpen}
        onOpenChange={setIsRiskDrawerOpen}
        tasks={tasks}
        projectEndDate={project.endDate}
        onFilterByTrade={handleFilterByTrade}
        projectBudget={project ? parseFloat(project.totalBudget) : 0}
      />
    </div>
  );
}
