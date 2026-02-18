import type { Express, Request } from "express";
import { storage } from "../storage";
import { calculateEarnedValueMetrics } from "../lib/earned-value-calculations";
import { runScenarioSimulation } from "../lib/scenario-engine";
import { requirePermission, requireRole } from "../lib/permission-middleware";

interface SimulationRouteDependencies {
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
}

export function setupSimulationRoutes(
  app: Express,
  deps: SimulationRouteDependencies,
): void {
  const { sameOrg } = deps;

  app.get(
    "/api/data-integrity/test/:projectId?",
    requireRole("Admin"),
    async (req, res) => {
      try {
        const projectId = req.params.projectId
          ? parseInt(req.params.projectId, 10)
          : 1;

        const { dataIntegrityTester } = await import("../lib/data-integrity-testing");
        const testReport = await dataIntegrityTester.runAllTests(projectId);

        res.json({
          success: true,
          report: testReport,
          summary: {
            status: testReport.status,
            totalTests: testReport.totalTests,
            passedTests: testReport.passedTests,
            failedTests: testReport.failedTests,
            successRate: `${testReport.successRate.toFixed(1)}%`,
            timestamp: testReport.timestamp,
          },
        });
      } catch (error) {
        console.error("Data Integrity Test Error:", error);
        res.status(500).json({
          success: false,
          error: "Failed to run data integrity tests",
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
  );

  app.post("/api/simulate/advanced", requirePermission("read"), async (req, res) => {
    try {
      const { taskId, projectId, variables, simulationType } = req.body;

      const project = await storage.getProject(projectId);
      const tasks = await storage.getTasksByProject(projectId);
      const task = tasks.find((t: any) => t.id === taskId);

      if (!project || !task) {
        return res.status(404).json({ message: "Project or task not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.sendStatus(403);
      }

      const baselineMetrics = calculateEarnedValueMetrics(tasks, {
        calendarMode: "business",
      });
      const baselineFinishDate = tasks.reduce((latest, currentTask) => {
        const endDate = new Date(currentTask.endDate);
        return endDate > latest ? endDate : latest;
      }, new Date(task.endDate));

      const scenarioResponses = (variables ?? []).map((variable: any) => {
        const adjustments = variable?.adjustments ?? {};
        const durationDelta = Number(adjustments.duration ?? 0);
        const costDelta = Number(adjustments.cost ?? 0);

        const simulation = runScenarioSimulation({
          tasks,
          targetTaskId: taskId,
          durationDelta,
          costDelta,
          baselineMetrics,
          baselineFinishDate,
        });

        return {
          name: variable?.name ?? "Scenario",
          adjustments,
          impacts: {
            spi: simulation.metrics.schedulePerformanceIndex,
            cpi: simulation.metrics.costPerformanceIndex,
            sv: simulation.metrics.scheduleVariance,
            cv: simulation.metrics.costVariance,
            finishDeltaDays: simulation.finishDeltaDays,
            baselineEndDate: simulation.baselineFinishDate,
            newEndDate: simulation.scenarioFinishDate,
            totalCostImpact: simulation.totalCostImpact,
            warnings: simulation.warnings,
          },
        };
      });

      res.json({
        projectId,
        taskId,
        baselineSPI: baselineMetrics.schedulePerformanceIndex,
        baselineCPI: baselineMetrics.costPerformanceIndex,
        baselineEndDate: baselineFinishDate.toISOString(),
        scenarios: scenarioResponses,
        timestamp: new Date().toISOString(),
        billable: true,
        simulationType,
      });
    } catch (error: any) {
      console.error("Advanced simulation error:", error);
      res.status(500).json({
        message: "Failed to run advanced simulation",
        error: error.message,
      });
    }
  });
}
