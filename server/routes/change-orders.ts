import type { Express, Request, Response } from "express";
import { ChangeOrderService, type ChangeOrderStatus } from "../services";
import { storage } from "../storage";
import { requirePermission } from "../lib/permission-middleware";
import { validateRequiredId } from "../lib/safe-parsing";
import { asyncHandler } from "../middleware";
import type { ServiceContext } from "../types";

interface ServiceContextResult {
  context: ServiceContext;
}

interface ChangeOrderRouteDependencies {
  getServiceContext: (req: Request) => ServiceContextResult;
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
  requireProjectManageAccess: (
    projectId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
}

export function setupChangeOrderRoutes(
  app: Express,
  deps: ChangeOrderRouteDependencies,
): void {
  const { getServiceContext, sameOrg, requireProjectManageAccess } = deps;

  app.get(
    "/api/projects/:projectId/change-orders",
    requirePermission("read"),
    asyncHandler(async (req: Request, res: Response) => {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const project = await storage.getProject(projectId);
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
      const changeOrders = await ChangeOrderService.getByProject(projectId);
      res.json(changeOrders);
    }),
  );

  app.post(
    "/api/projects/:projectId/change-orders",
    asyncHandler(async (req: Request, res: Response) => {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const { context } = getServiceContext(req);
      const project = await storage.getProject(projectId);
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

      const changeOrder = await ChangeOrderService.create(
        { ...req.body, projectId },
        context,
      );

      res.status(201).json(changeOrder);
    }),
  );

  app.patch(
    "/api/change-orders/:id",
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Change Order ID");
      const { context } = getServiceContext(req);
      const existing = await storage.getChangeOrder(id);
      if (!existing) {
        res.sendStatus(404);
        return;
      }
      const project = await storage.getProject((existing as any).projectId);
      if (!project) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((project as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireProjectManageAccess((project as any).id, req, res))) {
        return;
      }
      const status =
        typeof req.body?.status === "string" ? req.body.status : null;

      if (status && ["approved", "rejected"].includes(status.toLowerCase())) {
        const updatedStatus = await ChangeOrderService.updateStatus(
          id,
          status.toLowerCase() as ChangeOrderStatus,
          context,
        );
        res.json(updatedStatus);
        return;
      }

      const updatedChangeOrder = await ChangeOrderService.update(
        id,
        req.body,
        context,
      );
      res.json(updatedChangeOrder);
    }),
  );

  app.delete(
    "/api/change-orders/:id",
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Change Order ID");
      const { context } = getServiceContext(req);
      const existing = await storage.getChangeOrder(id);
      if (!existing) {
        res.sendStatus(404);
        return;
      }
      const project = await storage.getProject((existing as any).projectId);
      if (!project) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((project as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireProjectManageAccess((project as any).id, req, res))) {
        return;
      }

      await ChangeOrderService.delete(id, context);
      res.status(204).send();
    }),
  );
}
