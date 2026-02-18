import type { Express, Request, Response } from "express";
import { TaskService, ProjectService } from "../services";
import { asyncHandler } from "../middleware";
import { validateRequiredId } from "../lib/safe-parsing";
import type { ServiceContext } from "../types";

interface ServiceContextResult {
  context: ServiceContext;
}

interface TaskRouteDependencies {
  getServiceContext: (req: Request) => ServiceContextResult;
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
  requireProjectManageAccess: (
    projectId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
  requireTaskManageAccess: (
    taskId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
}

export function setupTaskRoutes(
  app: Express,
  deps: TaskRouteDependencies,
): void {
  const {
    getServiceContext,
    sameOrg,
    requireProjectManageAccess,
    requireTaskManageAccess,
  } = deps;

  app.get(
    "/api/projects/:projectId/tasks",
    asyncHandler(async (req: Request, res: Response) => {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const project = await ProjectService.getById(projectId);
      if (!project) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((project as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireProjectManageAccess(projectId, req, res))) {
        return;
      }
      const tasks = await TaskService.getByProject(projectId);
      res.json(tasks);
    }),
  );

  app.post(
    "/api/projects/:projectId/tasks",
    asyncHandler(async (req: Request, res: Response) => {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const { context } = getServiceContext(req);

      const project = await ProjectService.getById(projectId);
      if (!project) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((project as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireProjectManageAccess(projectId, req, res))) {
        return;
      }

      const task = await TaskService.create({ ...req.body, projectId }, context);
      res.status(201).json(task);
    }),
  );

  app.post(
    "/api/projects/:projectId/tasks/batch",
    asyncHandler(async (req: Request, res: Response) => {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const { context } = getServiceContext(req);

      const project = await ProjectService.getById(projectId);
      if (!project) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((project as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireProjectManageAccess(projectId, req, res))) {
        return;
      }

      const incomingTasks = Array.isArray((req.body as any)?.tasks)
        ? ((req.body as any).tasks as Array<Record<string, unknown>>)
        : [];

      if (incomingTasks.length === 0) {
        res.status(400).json({ message: "tasks array is required" });
        return;
      }

      const createdTasks = await Promise.all(
        incomingTasks.map((taskInput) =>
          TaskService.create({ ...taskInput, projectId } as any, context),
        ),
      );

      res.status(201).json({ tasks: createdTasks });
    }),
  );

  app.patch(
    "/api/tasks/:taskId",
    asyncHandler(async (req: Request, res: Response) => {
      const taskId = validateRequiredId(req.params.taskId, "Task ID");
      const { context } = getServiceContext(req);

      const existing = await TaskService.getById(taskId);
      if (!existing) {
        res.sendStatus(404);
        return;
      }
      const project = await ProjectService.getById((existing as any).projectId);
      if (!project) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((project as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireTaskManageAccess(taskId, req, res))) {
        return;
      }

      const bodyExpectedLastModifiedAt =
        typeof req.body?.expectedLastModifiedAt === "string"
          ? req.body.expectedLastModifiedAt
          : undefined;
      const headerExpectedLastModifiedAt = req.header("if-unmodified-since");
      const expectedLastModifiedAt =
        bodyExpectedLastModifiedAt ?? headerExpectedLastModifiedAt ?? undefined;

      const updatePayload = expectedLastModifiedAt
        ? { ...req.body, expectedLastModifiedAt }
        : req.body;

      const updatedTask = await TaskService.update(taskId, updatePayload, context);
      res.json(updatedTask);
    }),
  );

  app.delete(
    "/api/tasks/:id",
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Task ID");
      const { context } = getServiceContext(req);

      const existing = await TaskService.getById(id);
      if (!existing) {
        res.sendStatus(404);
        return;
      }
      const project = await ProjectService.getById((existing as any).projectId);
      if (!project) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((project as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireTaskManageAccess(id, req, res))) {
        return;
      }
      await TaskService.delete(id, context);
      res.status(204).send();
    }),
  );
}
