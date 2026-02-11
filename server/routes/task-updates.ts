import type { Express, Request, Response } from "express";
import { TaskService } from "../services";
import { getCurrentUser } from "../lib/permission-middleware";
import { validateRequiredId } from "../lib/safe-parsing";
import { asyncHandler } from "../middleware";
import { createServiceContext } from "../types";

interface TaskUpdateRouteDependencies {
  requireTaskManageAccess: (
    taskId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
}

export function setupTaskUpdateRoutes(
  app: Express,
  deps: TaskUpdateRouteDependencies,
): void {
  const { requireTaskManageAccess } = deps;

  // POST progress update
  app.post(
    "/api/tasks/:taskId/progress",
    asyncHandler(async (req: Request, res: Response) => {
      const taskId = validateRequiredId(req.params.taskId, "Task ID");
      if (!(await requireTaskManageAccess(taskId, req, res))) {
        return;
      }

      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: (user as any).organizationId ?? 1,
      });

      const { progressPercent, actualCost, notes } = req.body;

      const updatedTask = await TaskService.updateProgress(
        taskId,
        progressPercent,
        actualCost,
        context,
        notes,
      );

      res.json(updatedTask);
    }),
  );

  // PATCH progress update (compatibility route)
  app.patch(
    "/api/tasks/:taskId/progress",
    asyncHandler(async (req: Request, res: Response) => {
      const taskId = validateRequiredId(req.params.taskId, "Task ID");
      if (!(await requireTaskManageAccess(taskId, req, res))) {
        return;
      }

      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: (user as any).organizationId ?? 1,
      });

      const { progressPercent, actualCost, notes } = req.body;

      const updatedTask = await TaskService.updateProgress(
        taskId,
        progressPercent,
        actualCost,
        context,
        notes,
      );

      res.json(updatedTask);
    }),
  );

  // PATCH cost update
  app.patch(
    "/api/tasks/:taskId/cost",
    asyncHandler(async (req: Request, res: Response) => {
      const taskId = validateRequiredId(req.params.taskId, "Task ID");
      if (!(await requireTaskManageAccess(taskId, req, res))) {
        return;
      }

      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: (user as any).organizationId ?? 1,
      });

      const { actualCost, estimatedCost } = req.body;

      const updatedTask = await TaskService.updateCost(
        taskId,
        { actualCost, estimatedCost },
        context,
      );

      res.json(updatedTask);
    }),
  );
}
