import type { Express, Request } from "express";
import { storage } from "../storage";
import { centsToMoney, parseMoneyToCents } from "../../shared/money-utils";

interface ReportRouteDependencies {
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
}

export function setupReportRoutes(
  app: Express,
  deps: ReportRouteDependencies,
): void {
  const { sameOrg } = deps;

  app.get("/api/reports/:projectId/data", async (req, res) => {
    try {
      const { projectId } = req.params;
      const { reportType = "executive", format = "json" } = req.query;

      const project = await storage.getProject(parseInt(projectId));
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const tasks = await storage.getTasksByProject(parseInt(projectId));
      const totalBudgetCents = parseMoneyToCents(project.totalBudget);

      const reportData = {
        metadata: {
          generatedAt: new Date().toISOString(),
          projectId: parseInt(projectId),
          projectName: project.name,
          reportType,
          format,
        },

        project: {
          ...project,
          totalBudget: centsToMoney(totalBudgetCents),
          duration: {
            start: project.startDate,
            end: project.endDate,
            totalDays: Math.ceil(
              (new Date(project.endDate).getTime() -
                new Date(project.startDate).getTime()) /
                (1000 * 60 * 60 * 24),
            ),
          },
        },

        tasks: tasks.map((task) => ({
          ...task,
          ...(function () {
            const estimatedCostCents = parseMoneyToCents(task.estimatedCost);
            const actualCostCents = parseMoneyToCents(task.actualCost);
            const varianceCents = actualCostCents - estimatedCostCents;
            return {
              estimatedCost: centsToMoney(estimatedCostCents),
              actualCost: centsToMoney(actualCostCents),
              budgetVariance: {
                amount: centsToMoney(varianceCents),
                percentage:
                  estimatedCostCents > 0
                    ? (varianceCents / estimatedCostCents) * 100
                    : 0,
              },
            };
          })(),
        })),

        summary: {
          totalTasks: tasks.length,
          completedTasks: tasks.filter((t) => t.status === "complete").length,
          activeTasks: tasks.filter((t) => t.status === "active").length,
          atRiskTasks: tasks.filter((t) => t.status === "at-risk").length,
          scheduledTasks: tasks.filter((t) => t.status === "scheduled").length,

          budget: {
            total: centsToMoney(totalBudgetCents),
            estimated: centsToMoney(
              tasks.reduce(
                (sum, task) => sum + parseMoneyToCents(task.estimatedCost),
                0,
              ),
            ),
            actual: centsToMoney(
              tasks.reduce(
                (sum, task) => sum + parseMoneyToCents(task.actualCost),
                0,
              ),
            ),
            variance: centsToMoney(
              tasks.reduce((sum, task) => {
                const estimatedCents = parseMoneyToCents(task.estimatedCost);
                const actualCents = parseMoneyToCents(task.actualCost);
                return sum + (actualCents - estimatedCents);
              }, 0),
            ),
          },

          progress: {
            overall:
              tasks.length > 0
                ? tasks.reduce(
                    (sum, task) => sum + (task.progressPercent || 0),
                    0,
                  ) / tasks.length
                : 0,
            weighted:
              (() => {
                const totalEstimated = tasks.reduce(
                  (sum, task) => sum + parseMoneyToCents(task.estimatedCost),
                  0,
                );
                if (totalEstimated <= 0) return 0;
                const earned = tasks.reduce((sum, task) => {
                  const cost = parseMoneyToCents(task.estimatedCost);
                  const progress = task.progressPercent || 0;
                  return sum + (cost * progress) / 100;
                }, 0);
                return (earned / totalEstimated) * 100;
              })(),
          },
        },
      };

      res.json(reportData);
    } catch (error) {
      console.error("Report generation error:", error);
      res.status(500).json({
        error: "Failed to generate report",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  app.get("/api/reports/templates", async (_req, res) => {
    try {
      const templates = [
        {
          id: "executive",
          name: "Executive Summary",
          description: "High-level overview for stakeholders",
          fields: [
            "project_overview",
            "budget_summary",
            "schedule_status",
            "risk_assessment",
          ],
          formats: ["pdf", "json"],
        },
        {
          id: "detailed",
          name: "Detailed Analysis",
          description: "Comprehensive task and cost breakdown",
          fields: [
            "all_tasks",
            "cost_analysis",
            "timeline_details",
            "variance_analysis",
          ],
          formats: ["csv", "json", "pdf"],
        },
        {
          id: "financial",
          name: "Financial Report",
          description: "Budget and cost analysis focus",
          fields: [
            "budget_breakdown",
            "cost_variances",
            "cash_flow",
            "financial_metrics",
          ],
          formats: ["csv", "pdf"],
        },
        {
          id: "timeline",
          name: "Timeline Report",
          description: "Schedule and milestone tracking",
          fields: [
            "schedule_analysis",
            "milestones",
            "critical_path",
            "dependencies",
          ],
          formats: ["pdf", "json"],
        },
      ];

      res.json({ templates });
    } catch (error) {
      console.error("Template fetch error:", error);
      res.status(500).json({ error: "Failed to fetch report templates" });
    }
  });
}