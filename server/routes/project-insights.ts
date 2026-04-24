import type { Express, Request, Response } from "express";
import { storage } from "../storage";
import { broadcastProjectEvent } from "../lib/sse";
import { requireAnyPermission, requirePermission } from "../lib/permission-middleware";
import { validateRequiredId } from "../lib/safe-parsing";
import { calculatePlannedProgress } from "../../shared/calendar-utils";

interface ProjectInsightsRouteDependencies {
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
  requireProjectManageAccess: (
    projectId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
  handleRouteError: (res: Response, error: unknown, message: string) => Response;
}

const DASHBOARD_CACHE_TTL_MS = 45_000;
type DashboardCacheEntry = {
  expiresAt: number;
  payload: unknown;
};
const dashboardCache = new Map<string, DashboardCacheEntry>();

const getDashboardCacheKey = (projectId: number, userId: number): string =>
  `${projectId}:${userId}`;

const readDashboardCache = (cacheKey: string): unknown | null => {
  const entry = dashboardCache.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    dashboardCache.delete(cacheKey);
    return null;
  }
  return entry.payload;
};

const writeDashboardCache = (cacheKey: string, payload: unknown): void => {
  dashboardCache.set(cacheKey, {
    expiresAt: Date.now() + DASHBOARD_CACHE_TTL_MS,
    payload,
  });
};

const parseMoney = (value: unknown): number => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const parseDate = (value: unknown): Date | null => {
  if (!value) return null;
  const parsed = new Date(value as string | number | Date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const resolveProjectBudget = (project: any): number => {
  const totalBudget = parseMoney(project?.totalBudget);
  if (totalBudget > 0) return totalBudget;
  return parseMoney(project?.budget);
};

const getChangeOrderNetAmount = (order: any): number => {
  const amount = parseMoney(order?.amount);
  const type = String(order?.type ?? "scope").toLowerCase();
  return type === "credit" ? -amount : amount;
};

const resolveCurrentApprovedBudget = (project: any, changeOrders: any[]): number => {
  const approvedChangeOrders = changeOrders.reduce((sum, order) => {
    const status = String(order?.status ?? "pending").toLowerCase();
    return status === "approved" ? sum + getChangeOrderNetAmount(order) : sum;
  }, 0);
  return resolveProjectBudget(project) + approvedChangeOrders;
};

const getTaskProgressFraction = (task: any): number => {
  const progress = Number(task?.progressPercent ?? 0);
  return Number.isFinite(progress) ? Math.max(0, Math.min(1, progress / 100)) : 0;
};

const getMonthEnd = (year: number, monthIndex: number): Date =>
  new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);

export function setupProjectInsightsRoutes(
  app: Express,
  deps: ProjectInsightsRouteDependencies,
): void {
  const { sameOrg, requireProjectManageAccess, handleRouteError } = deps;

  app.get("/api/projects/:id/dashboard", async (req, res) => {
    try {
      const id = validateRequiredId(req.params.id, "Project ID");
      const project = await storage.getProject(id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (!(await requireProjectManageAccess(id, req, res))) {
        return;
      }

      const requesterId = Number((req.user as any)?.id ?? 0);
      const cacheKey = getDashboardCacheKey(id, Number.isFinite(requesterId) ? requesterId : 0);
      const cachedPayload = readDashboardCache(cacheKey);
      if (cachedPayload) {
        res.json(cachedPayload);
        return;
      }

      const tasks = await storage.getTasksByProject(id);
      const changeOrders = await storage.getChangeOrdersByProject(id);
      const currentApprovedBudget = resolveCurrentApprovedBudget(project, changeOrders);
      const { calculateEarnedValueMetrics } = await import(
        "../lib/earned-value-calculations"
      );
      const earnedValueMetrics = calculateEarnedValueMetrics(tasks, {
        calendarMode: "business",
        budgetAtCompletion: currentApprovedBudget,
      });
      const metricsUpdatedAt = new Date().toISOString();
      const enrichedProject = {
        ...project,
        currentApprovedBudget,
        plannedValue: earnedValueMetrics.plannedValue,
        earnedValue: earnedValueMetrics.earnedValue,
        actualCost: earnedValueMetrics.actualCost,
        stats: {
          scheduleVariance: earnedValueMetrics.scheduleVariance,
          costVariance: earnedValueMetrics.costVariance,
          schedulePerformanceIndex: earnedValueMetrics.schedulePerformanceIndex,
          costPerformanceIndex: earnedValueMetrics.costPerformanceIndex,
          budgetAtCompletion: earnedValueMetrics.budgetAtCompletion,
          budgetAtCompletionBasis: earnedValueMetrics.budgetAtCompletionBasis,
          estimateAtCompletion: earnedValueMetrics.estimateAtCompletion,
          varianceAtCompletion: earnedValueMetrics.varianceAtCompletion,
          toCompletePerformanceIndex:
            earnedValueMetrics.toCompletePerformanceIndex,
          cashFlowVariance: earnedValueMetrics.cashFlowVariance,
          constructionProgress: earnedValueMetrics.constructionProgress,
          riskLevel: earnedValueMetrics.riskLevel,
          performanceStatus: earnedValueMetrics.performanceStatus,
          metricsUpdatedAt,
        },
      };

      const payload = {
        project: enrichedProject,
        tasks,
        changeOrders,
        earnedValueMetrics: {
          spi: earnedValueMetrics.schedulePerformanceIndex,
          cpi: earnedValueMetrics.costPerformanceIndex,
          sv: earnedValueMetrics.scheduleVariance,
          cv: earnedValueMetrics.costVariance,
          pv: earnedValueMetrics.plannedValue,
          ev: earnedValueMetrics.earnedValue,
          ac: earnedValueMetrics.actualCost,
          budgetAtCompletion: earnedValueMetrics.budgetAtCompletion,
          budgetAtCompletionBasis: earnedValueMetrics.budgetAtCompletionBasis,
          estimateAtCompletion: earnedValueMetrics.estimateAtCompletion,
          varianceAtCompletion: earnedValueMetrics.varianceAtCompletion,
          toCompletePerformanceIndex: earnedValueMetrics.toCompletePerformanceIndex,
          progress: earnedValueMetrics.progress,
          riskLevel: earnedValueMetrics.riskLevel,
          performanceStatus: earnedValueMetrics.performanceStatus,
          schedulePerformanceState: earnedValueMetrics.schedulePerformanceState,
          costPerformanceState: earnedValueMetrics.costPerformanceState,
          schedulePerformanceIndexRaw: earnedValueMetrics.schedulePerformanceIndexRaw,
          costPerformanceIndexRaw: earnedValueMetrics.costPerformanceIndexRaw,
          timelineProgressPercent: earnedValueMetrics.timelineProgressPercent,
        },
      };
      writeDashboardCache(cacheKey, payload);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, "Failed to fetch dashboard data");
    }
  });

  app.get("/api/projects/:id/aggregates/cash-flow-monthly", async (req, res) => {
    try {
      const id = validateRequiredId(req.params.id, "Project ID");
      const project = await storage.getProject(id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.sendStatus(403);
      }
      if (!(await requireProjectManageAccess(id, req, res))) {
        return;
      }
      const tasks = await storage.getTasksByProject(id);
      const startDate = parseDate((project as any).startDate);
      const endDate = parseDate((project as any).endDate);
      if (!startDate || !endDate) {
        return res.status(400).json({ message: "Project schedule dates are invalid" });
      }

      const buckets: Array<{ key: string; monthEnd: Date }> = [];
      let cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
      while (cursor <= endDate) {
        const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
        buckets.push({ key, monthEnd: getMonthEnd(cursor.getFullYear(), cursor.getMonth()) });
        cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      }

      const today = new Date();
      const data = buckets.map(({ key, monthEnd }) => {
        let planned = 0;
        let actual = 0;
        for (const task of tasks) {
          const taskStart = parseDate((task as any).startDate);
          const taskEnd = parseDate((task as any).endDate);
          if (!taskStart || !taskEnd) continue;

          const estimatedCost = parseMoney((task as any).estimatedCost);
          const actualCost = parseMoney((task as any).actualCost);
          const plannedFraction = calculatePlannedProgress(
            taskStart,
            taskEnd,
            monthEnd,
            "business",
          );
          planned += estimatedCost * plannedFraction;

          if (actualCost <= 0) continue;
          if (monthEnd >= today) {
            actual += actualCost;
            continue;
          }

          const actualProgress = getTaskProgressFraction(task);
          const progressThroughToday = calculatePlannedProgress(
            taskStart,
            taskEnd,
            today,
            "business",
          );
          const recognitionDenominator = Math.max(actualProgress, progressThroughToday, 0.0001);
          const recognizedFraction = Math.min(
            1,
            plannedFraction / recognitionDenominator,
          );
          actual += actualCost * Math.max(0, recognizedFraction);
        }
        return {
          key,
          plannedCumulative: Math.round(planned),
          actualCumulative: Math.round(actual),
        };
      });

      res.json({
        projectId: id,
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        data,
      });
    } catch (error) {
      return handleRouteError(res, error, "Failed to compute aggregates");
    }
  });

  app.get(
    "/api/projects/:id/baselines/trends",
    requirePermission("read"),
    async (req, res) => {
      try {
        const id = validateRequiredId(req.params.id, "Project ID");
        const project = await storage.getProject(id);
        if (!project) {
          return res.sendStatus(404);
        }
        if (!sameOrg((project as any).organizationId, req)) {
          return res.sendStatus(403);
        }
        if (!(await requireProjectManageAccess(id, req, res))) {
          return;
        }
        const baselines = await storage.getBaselineSnapshotsByProject(id);
        const series = baselines
          .slice()
          .sort((a: any, b: any) => {
            const at = new Date(a.createdAt).getTime();
            const bt = new Date(b.createdAt).getTime();
            return at - bt;
          })
          .map((b: any) => ({
            date:
              b.createdAt instanceof Date
                ? b.createdAt.toISOString()
                : String(b.createdAt),
            spi: Number(b.spi ?? 1) || 1,
            cpi: Number(b.cpi ?? 1) || 1,
            progressPercent: Number(b.progressPercent ?? 0) || 0,
          }));
        res.json({ projectId: id, series });
      } catch (error) {
        return handleRouteError(res, error, "Failed to fetch trends");
      }
    },
  );

  app.post("/api/baselines/create", requireAnyPermission(["read", "write", "write_own"]), async (req, res) => {
    try {
      const { projectId, name } = req.body;

      if (!projectId || !name) {
        return res
          .status(400)
          .json({ error: "Missing required fields: projectId, name" });
      }
      const parsedProjectId = parseInt(String(projectId), 10);
      if (!Number.isFinite(parsedProjectId) || parsedProjectId <= 0) {
        return res.status(400).json({ error: "Invalid projectId" });
      }

      const projectData = await storage.getProjectDashboard(parsedProjectId);
      if (!projectData) {
        return res.status(404).json({ error: "Project not found" });
      }
      if (!sameOrg((projectData.project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const changeOrders = await storage.getChangeOrdersByProject(parsedProjectId);
      const currentApprovedBudget = resolveCurrentApprovedBudget(projectData.project, changeOrders);
      const { calculateEarnedValueMetrics } = await import(
        "../lib/earned-value-calculations"
      );
      const earnedValueMetrics = calculateEarnedValueMetrics(projectData.tasks, {
        calendarMode: "business",
        budgetAtCompletion: currentApprovedBudget,
      });

      const baseline = {
        id: `baseline_${parsedProjectId}_${Date.now()}`,
        name,
        projectId: parsedProjectId,
        createdAt: new Date(),
        scheduleVariance: earnedValueMetrics.sv || 0,
        costVariance: earnedValueMetrics.cv || 0,
        spi: earnedValueMetrics.spi,
        cpi: earnedValueMetrics.cpi,
        progressPercent: Math.round(earnedValueMetrics.progress || 0),
        totalBudget: earnedValueMetrics.budgetAtCompletion,
        isActive: true,
        snapshot: {
          project: {
            ...projectData.project,
            currentApprovedBudget,
          },
          tasks: projectData.tasks,
          changeOrders,
          earnedValueMetrics,
        },
      };

      await storage.createBaselineSnapshot({
        id: baseline.id,
        projectId: baseline.projectId,
        name: baseline.name,
        createdAt: baseline.createdAt,
        scheduleVariance: String(baseline.scheduleVariance ?? 0),
        costVariance: String(baseline.costVariance ?? 0),
        spi: String(baseline.spi ?? 1),
        cpi: String(baseline.cpi ?? 1),
        progressPercent: baseline.progressPercent ?? 0,
        totalBudget: String(baseline.totalBudget ?? 0),
        isActive: true,
        snapshot: JSON.stringify(baseline.snapshot),
      } as any);
      await storage.setActiveBaseline(baseline.id);
      try {
        broadcastProjectEvent(parsedProjectId, "baseline:create", {
          id: baseline.id,
        });
      } catch (err) {
        console.error("Baseline broadcast failed:", err);
      }

      res.json({
        success: true,
        baseline: {
          id: baseline.id,
          name: baseline.name,
          createdAt: baseline.createdAt.toISOString(),
          scheduleVariance: Number(baseline.scheduleVariance ?? 0) || 0,
          costVariance: Number(baseline.costVariance ?? 0) || 0,
        },
      });
    } catch (error: any) {
      console.error("Baseline creation error details:", {
        message: error.message,
        stack: error.stack,
        projectId: req.body?.projectId,
        name: req.body?.name,
      });
      res.status(500).json({
        error: "Failed to create baseline snapshot",
        details: error?.message || "Unknown error",
      });
    }
  });

  app.get("/api/baselines/:projectId", requirePermission("read"), async (req, res) => {
    try {
      const { projectId } = req.params;
      const project = await storage.getProject(parseInt(projectId, 10));
      if (!project) {
        return res.sendStatus(404);
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.sendStatus(403);
      }
      const parsedProjectId = parseInt(projectId, 10);
      let baselines = await storage.getBaselineSnapshotsByProject(parsedProjectId);
      let projectBaselines = baselines.map((b: any) => ({
        id: b.id,
        name: b.name,
        createdAt:
          b.createdAt instanceof Date ? b.createdAt.toISOString() : String(b.createdAt),
        scheduleVariance: Number(b.scheduleVariance ?? 0) || 0,
        costVariance: Number(b.costVariance ?? 0) || 0,
        spi: Number(b.spi ?? 1) || 1,
        cpi: Number(b.cpi ?? 1) || 1,
        progressPercent: Number(b.progressPercent ?? 0) || 0,
        totalBudget: Number(b.totalBudget ?? 0) || 0,
        isActive: Boolean(b.isActive),
      }));

      if (projectBaselines.length === 0) {
        try {
          const projectData = await storage.getProjectDashboard(parseInt(projectId, 10));
          if (projectData) {
            const changeOrders = await storage.getChangeOrdersByProject(parsedProjectId);
            const currentApprovedBudget = resolveCurrentApprovedBudget(projectData.project, changeOrders);
            const defaultBaselineId = `baseline_${projectId}_initial`;
            await storage.createBaselineSnapshot({
              id: defaultBaselineId,
              name: "Initial Baseline",
              projectId: parseInt(projectId, 10),
              createdAt:
                (projectData.project as any).startDate instanceof Date
                  ? (projectData.project as any).startDate
                  : new Date((projectData.project as any).startDate ?? Date.now()),
              scheduleVariance: "0",
              costVariance: "0",
              spi: "1",
              cpi: "1",
              progressPercent: 0,
              totalBudget: String(currentApprovedBudget),
              isActive: false,
              snapshot: null,
            } as any);
            baselines = await storage.getBaselineSnapshotsByProject(parsedProjectId);
            projectBaselines = baselines.map((b: any) => ({
              id: b.id,
              name: b.name,
              createdAt:
                b.createdAt instanceof Date ? b.createdAt.toISOString() : String(b.createdAt),
              scheduleVariance: Number(b.scheduleVariance ?? 0) || 0,
              costVariance: Number(b.costVariance ?? 0) || 0,
              spi: Number(b.spi ?? 1) || 1,
              cpi: Number(b.cpi ?? 1) || 1,
              progressPercent: Number(b.progressPercent ?? 0) || 0,
              totalBudget: Number(b.totalBudget ?? 0) || 0,
              isActive: Boolean(b.isActive),
            }));
          }
        } catch (projectError) {
          console.error("Error creating default baseline:", projectError);
        }
      }

      res.json(projectBaselines);
    } catch (error) {
      console.error("Baseline fetch error:", error);
      res.status(500).json({ error: "Failed to fetch baselines" });
    }
  });

  app.post(
    "/api/baselines/:baselineId/activate",
    requirePermission("write"),
    async (req, res) => {
      try {
        const { baselineId } = req.params;
        const target = await storage.getBaselineSnapshot(baselineId);
        if (!target) {
          return res.status(404).json({ error: "Baseline not found" });
        }
        const project = await storage.getProject((target as any).projectId);
        if (!project || !sameOrg((project as any).organizationId, req)) {
          return res.status(403).json({ message: "Forbidden" });
        }
        await storage.setActiveBaseline(baselineId);
        try {
          broadcastProjectEvent((target as any).projectId, "baseline:activate", {
            id: baselineId,
          });
        } catch (err) {
          console.error("Baseline activation broadcast failed:", err);
        }
        res.json({ success: true });
      } catch {
        res.status(500).json({ error: "Failed to activate baseline" });
      }
    },
  );
}
