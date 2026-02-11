import type { Express, Request, Response } from "express";
import { storage } from "../storage";
import { broadcastProjectEvent } from "../lib/sse";
import { getCurrentUser, requirePermission } from "../lib/permission-middleware";
import { AuditService } from "../lib/audit-service";
import { validateRequiredId } from "../lib/safe-parsing";

interface TaskFinanceRouteDependencies {
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
  requireTaskManageAccess: (
    taskId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
  handleRouteError: (res: Response, error: unknown, message: string) => Response;
}

export function setupTaskFinanceRoutes(
  app: Express,
  deps: TaskFinanceRouteDependencies,
): void {
  const { sameOrg, requireTaskManageAccess, handleRouteError } = deps;

  app.post("/api/tasks/:taskId/budget-update", async (req, res) => {
    try {
      const taskId = parseInt(req.params.taskId, 10);
      if (isNaN(taskId) || taskId <= 0) {
        return res.status(400).json({ message: "Invalid Task ID" });
      }
      if (!(await requireTaskManageAccess(taskId, req, res))) {
        return;
      }

      const user = getCurrentUser(req);
      const userId = user.id;

      const existingTask = await storage.getTask(taskId);
      if (!existingTask) {
        return res.status(404).json({ message: "Task not found" });
      }

      const project = await storage.getProject((existingTask as any).projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        console.warn(
          `[Security Block] User ${userId} tried to modify Task ${taskId}`,
        );
        return res.status(403).json({ message: "Forbidden" });
      }

      const rawAmount = req.body.newAmount;
      const parsedAmount = parseFloat(String(rawAmount)) || 0;
      const safeAmount = Math.max(0, parsedAmount).toString();
      const safeReason = String(req.body.reason || "Manual update");

      if (parsedAmount <= 0) {
        return res.status(400).json({
          message: "Valid new amount is required (must be positive)",
        });
      }

      const task = await storage.getTask(taskId);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      const previousAmount = task.estimatedCost;
      const { task: updatedTask, log: budgetLog } = await storage.updateTaskBudget(
        taskId,
        safeAmount,
        safeReason,
        userId,
        userId,
      );

      try {
        await AuditService.logAction({
          userId,
          action: "BUDGET_UPDATE",
          entityType: "Task",
          entityId: taskId.toString(),
          oldValue: { estimatedCost: previousAmount },
          newValue: { estimatedCost: safeAmount, reason: safeReason },
        });
      } catch (auditError) {
        console.warn("[Task Finance] Audit log failed (non-fatal):", auditError);
      }

      try {
        if (updatedTask.projectId) {
          broadcastProjectEvent(updatedTask.projectId, "task:update", {
            id: taskId,
          });
        }
      } catch (sseError) {
        console.warn("[Task Finance] SSE broadcast failed (non-fatal):", sseError);
      }

      res.json({ task: updatedTask, log: budgetLog });
    } catch (err) {
      console.error("[Task Finance] Budget update failure:", err);
      res.status(500).json({
        message: "Failed to update task budget",
        error: process.env.NODE_ENV === "development" ? String(err) : undefined,
      });
    }
  });

  app.get(
    "/api/tasks/:taskId/budget-logs",
    requirePermission("read"),
    async (req, res) => {
      try {
        const taskId = validateRequiredId(req.params.taskId, "Task ID");
        if (!(await requireTaskManageAccess(taskId, req, res))) {
          return;
        }
        const logs = await storage.getBudgetLogs(taskId);
        res.json(logs);
      } catch (error) {
        return handleRouteError(res, error, "Failed to fetch budget logs");
      }
    },
  );

  app.get(
    "/api/tasks/:taskId/progress-updates",
    requirePermission("read"),
    async (req, res) => {
      try {
        const taskId = validateRequiredId(req.params.taskId, "Task ID");
        if (!(await requireTaskManageAccess(taskId, req, res))) {
          return;
        }
        const updates = await storage.getProgressUpdatesByTask(taskId);
        res.json(updates);
      } catch (error) {
        return handleRouteError(res, error, "Failed to fetch progress updates");
      }
    },
  );
}
