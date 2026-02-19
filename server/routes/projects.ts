import type { Express, Request, Response } from "express";
import { insertProjectSchema, updateProjectSchema } from "@shared/schema";
import { ProjectService } from "../services";
import { AuditService } from "../lib/audit-service";
import { validateRequiredId } from "../lib/safe-parsing";
import { createValidationMiddleware } from "../lib/validation-middleware";
import { asyncHandler } from "../middleware";
import type { ServiceContext } from "../types";

interface ServiceContextResult {
  user: {
    id: number;
  };
  context: ServiceContext;
}

interface ProjectRouteDependencies {
  getServiceContext: (req: Request) => ServiceContextResult;
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
  requireProjectManageAccess: (
    projectId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
  getProjectOwnerId: (projectId: number) => Promise<number | null>;
  canManageProject: (projectId: number, req: Request) => Promise<boolean>;
}

export function setupProjectRoutes(
  app: Express,
  deps: ProjectRouteDependencies,
): void {
  const {
    getServiceContext,
    sameOrg,
    requireProjectManageAccess,
    getProjectOwnerId,
    canManageProject,
  } = deps;

  app.get(
    "/api/projects/:id",
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Project ID");
      const { context } = getServiceContext(req);
      const project = await ProjectService.getById(id, context);
      if (!project) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((project as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireProjectManageAccess(id, req, res))) {
        return;
      }
      res.json(project);
    }),
  );

  app.get(
    "/api/projects/:id/access",
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Project ID");
      const project = await ProjectService.getById(id);
      if (!project) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((project as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireProjectManageAccess(id, req, res))) {
        return;
      }
      const ownerId = await getProjectOwnerId(id);
      const requesterId = Number((req.user as any)?.id ?? 0);
      const isOwner = ownerId !== null && ownerId === requesterId;
      const canManage = await canManageProject(id, req);
      res.json({
        projectId: id,
        ownerUserId: ownerId,
        isOwner,
        canManage,
      });
    }),
  );

  app.post(
    "/api/projects/:id/claim-ownership",
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Project ID");
      const project = await ProjectService.getById(id);
      if (!project) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((project as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }

      const requesterId = Number((req.user as any)?.id ?? 0);
      if (!Number.isFinite(requesterId) || requesterId <= 0) {
        res.sendStatus(401);
        return;
      }

      const ownerId = await getProjectOwnerId(id);
      if (ownerId !== null && ownerId !== requesterId) {
        res.status(403).json({
          message: "Forbidden",
          detail: "Only the current owner can reassign ownership",
        });
        return;
      }

      await AuditService.logAction({
        userId: requesterId,
        action: "PROJECT_OWNER_ASSIGN",
        entityType: "Project",
        entityId: String(id),
        newValue: { ownerUserId: requesterId, source: "claim_ownership" },
      });

      res.json({
        projectId: id,
        ownerUserId: requesterId,
        isOwner: true,
        canManage: true,
      });
    }),
  );

  app.post(
    "/api/projects",
    createValidationMiddleware(insertProjectSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const { user, context } = getServiceContext(req);

      const project = await ProjectService.create(req.body, context);
      await AuditService.logAction({
        userId: user.id,
        action: "PROJECT_OWNER_ASSIGN",
        entityType: "Project",
        entityId: String((project as any).id),
        newValue: { ownerUserId: user.id, source: "project_create" },
      });
      res.status(201).json(project);
    }),
  );

  app.patch(
    "/api/projects/:id",
    createValidationMiddleware(updateProjectSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Project ID");
      const { context } = getServiceContext(req);

      const existing = await ProjectService.getById(id, context);
      if (!existing) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((existing as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireProjectManageAccess(id, req, res))) {
        return;
      }
      const project = await ProjectService.update(id, req.body, context);
      res.json(project);
    }),
  );

  app.delete(
    "/api/projects/:id",
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Project ID");
      const { context } = getServiceContext(req);

      const existing = await ProjectService.getById(id, context);
      if (!existing) {
        res.sendStatus(404);
        return;
      }
      if (!sameOrg((existing as any).organizationId, req)) {
        res.sendStatus(403);
        return;
      }
      if (!(await requireProjectManageAccess(id, req, res))) {
        return;
      }
      await ProjectService.delete(id, context);

      res.json({ message: "Project deleted successfully", projectId: id });
    }),
  );
}
