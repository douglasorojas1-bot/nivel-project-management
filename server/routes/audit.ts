import type { Express, Request, Response } from "express";
import { storage } from "../storage";
import { requirePermission, requireRole } from "../lib/permission-middleware";
import { AuditService, type AuditEntityType } from "../lib/audit-service";
import { safeParseInt } from "../lib/safe-parsing";

interface AuditRouteDependencies {
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
}

const AUDIT_ENTITY_TYPES: ReadonlySet<AuditEntityType> = new Set([
  "Project",
  "Task",
  "User",
  "Role",
  "ChangeOrder",
]);

const normalizeQueryParam = (value: unknown): string | undefined => {
  if (Array.isArray(value)) {
    return typeof value[0] === "string" ? value[0] : undefined;
  }
  return typeof value === "string" ? value : undefined;
};

const normalizePositiveIntParam = (value: unknown): number | undefined => {
  const normalized = normalizeQueryParam(value);
  if (!normalized) return undefined;
  const parsed = Number.parseInt(normalized, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) return undefined;
  return parsed;
};

const normalizeBoundedIntParam = (
  value: unknown,
  min: number,
  max: number,
): number | undefined => {
  const parsed = normalizePositiveIntParam(value);
  if (parsed === undefined) return undefined;
  if (parsed < min || parsed > max) return undefined;
  return parsed;
};

const isValidAuditEntityType = (value: string): value is AuditEntityType =>
  AUDIT_ENTITY_TYPES.has(value as AuditEntityType);

const enforceAuditEntityAccess = async (
  entityTypeParam: AuditEntityType,
  entityIdParam: string,
  req: Request,
  res: Response,
  sameOrg: AuditRouteDependencies["sameOrg"],
): Promise<boolean> => {
  if (entityTypeParam === "Project") {
    const id = safeParseInt(entityIdParam);
    if (id <= 0) {
      res.status(400).json({ message: "Invalid entityId" });
      return false;
    }
    const project = await storage.getProject(id);
    if (!project) {
      res.sendStatus(404);
      return false;
    }
    if (!sameOrg((project as any).organizationId, req)) {
      res.sendStatus(403);
      return false;
    }
    return true;
  }

  if (entityTypeParam === "Task") {
    const id = safeParseInt(entityIdParam);
    if (id <= 0) {
      res.status(400).json({ message: "Invalid entityId" });
      return false;
    }
    const task = await storage.getTask(id);
    if (!task) {
      res.sendStatus(404);
      return false;
    }
    const project = await storage.getProject((task as any).projectId);
    if (!project) {
      res.sendStatus(404);
      return false;
    }
    if (!sameOrg((project as any).organizationId, req)) {
      res.sendStatus(403);
      return false;
    }
    return true;
  }

  if (entityTypeParam === "ChangeOrder") {
    const id = safeParseInt(entityIdParam);
    if (id <= 0) {
      res.status(400).json({ message: "Invalid entityId" });
      return false;
    }
    const changeOrder = await storage.getChangeOrder(id);
    if (!changeOrder) {
      res.sendStatus(404);
      return false;
    }
    const project = await storage.getProject((changeOrder as any).projectId);
    if (!project) {
      res.sendStatus(404);
      return false;
    }
    if (!sameOrg((project as any).organizationId, req)) {
      res.sendStatus(403);
      return false;
    }
    return true;
  }

  if (entityTypeParam === "User") {
    const id = safeParseInt(entityIdParam);
    if (id <= 0) {
      res.status(400).json({ message: "Invalid entityId" });
      return false;
    }
    const targetUser = await storage.getUser(id);
    if (!targetUser) {
      res.sendStatus(404);
      return false;
    }
    const sameUser = (req.user as any)?.id === (targetUser as any).id;
    const sameOrgUser = sameOrg((targetUser as any).organizationId, req);
    if (!sameUser && !sameOrgUser) {
      res.sendStatus(403);
      return false;
    }
    return true;
  }

  // Role audit entries are global; not accessible in tenant-only mode.
  res.status(403).json({ message: "Forbidden" });
  return false;
};

export function setupAuditRoutes(app: Express, deps: AuditRouteDependencies): void {
  const { sameOrg } = deps;

  app.get("/api/audit-logs", requirePermission("read"), async (req, res) => {
    try {
      const entityTypeParam = normalizeQueryParam(req.query.entityType);
      if (entityTypeParam && !isValidAuditEntityType(entityTypeParam)) {
        return res
          .status(400)
          .json({ message: "Invalid entityType parameter" });
      }

      const entityIdParamRaw = normalizeQueryParam(req.query.entityId);
      const entityIdParam = entityIdParamRaw?.trim()
        ? entityIdParamRaw.trim()
        : undefined;

      if (!entityTypeParam || !entityIdParam) {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (!isValidAuditEntityType(entityTypeParam)) {
        return res.status(400).json({ message: "Invalid entityType parameter" });
      }
      if (
        req.query.startId !== undefined &&
        normalizePositiveIntParam(req.query.startId) === undefined
      ) {
        return res.status(400).json({ message: "Invalid startId parameter" });
      }
      if (
        req.query.endId !== undefined &&
        normalizePositiveIntParam(req.query.endId) === undefined
      ) {
        return res.status(400).json({ message: "Invalid endId parameter" });
      }
      if (
        req.query.maxErrors !== undefined &&
        normalizeBoundedIntParam(req.query.maxErrors, 1, 5000) === undefined
      ) {
        return res
          .status(400)
          .json({ message: "Invalid maxErrors parameter (1-5000)" });
      }

      const hasAccess = await enforceAuditEntityAccess(
        entityTypeParam,
        entityIdParam,
        req,
        res,
        sameOrg,
      );
      if (!hasAccess) return;

      const logs = await AuditService.getAuditLogs(entityTypeParam, entityIdParam);
      res.json(logs);
    } catch {
      res.status(500).json({ message: "Failed to fetch audit logs" });
    }
  });

  app.get("/api/audit-logs/verify", requirePermission("read"), async (req, res) => {
    try {
      const entityTypeParam = normalizeQueryParam(req.query.entityType);
      const entityIdParam = normalizeQueryParam(req.query.entityId)?.trim();

      if (!entityTypeParam || !entityIdParam) {
        return res.status(400).json({
          message: "entityType and entityId are required query parameters",
        });
      }
      if (!isValidAuditEntityType(entityTypeParam)) {
        return res.status(400).json({ message: "Invalid entityType parameter" });
      }
      if (
        req.query.startId !== undefined &&
        normalizePositiveIntParam(req.query.startId) === undefined
      ) {
        return res.status(400).json({ message: "Invalid startId parameter" });
      }
      if (
        req.query.endId !== undefined &&
        normalizePositiveIntParam(req.query.endId) === undefined
      ) {
        return res.status(400).json({ message: "Invalid endId parameter" });
      }

      const hasAccess = await enforceAuditEntityAccess(
        entityTypeParam,
        entityIdParam,
        req,
        res,
        sameOrg,
      );
      if (!hasAccess) return;

      const verification = await AuditService.verifyAuditChain(
        entityTypeParam,
        entityIdParam,
        {
          startId: normalizePositiveIntParam(req.query.startId),
          endId: normalizePositiveIntParam(req.query.endId),
        },
        {
          maxErrors: normalizeBoundedIntParam(req.query.maxErrors, 1, 5000),
        },
      );

      res.json({
        entityType: entityTypeParam,
        entityId: entityIdParam,
        ...verification,
      });
    } catch {
      res.status(500).json({ message: "Failed to verify audit chain" });
    }
  });

  app.get(
    "/api/audit-logs/verify/global",
    requireRole("Admin"),
    async (req, res) => {
      try {
        if (
          req.query.startId !== undefined &&
          normalizePositiveIntParam(req.query.startId) === undefined
        ) {
          return res.status(400).json({ message: "Invalid startId parameter" });
        }
        if (
          req.query.endId !== undefined &&
          normalizePositiveIntParam(req.query.endId) === undefined
        ) {
          return res.status(400).json({ message: "Invalid endId parameter" });
        }
        if (
          req.query.maxErrors !== undefined &&
          normalizeBoundedIntParam(req.query.maxErrors, 1, 5000) === undefined
        ) {
          return res
            .status(400)
            .json({ message: "Invalid maxErrors parameter (1-5000)" });
        }

        const verification = await AuditService.verifyAuditChainGlobal({
          startId: normalizePositiveIntParam(req.query.startId),
          endId: normalizePositiveIntParam(req.query.endId),
        }, {
          maxErrors: normalizeBoundedIntParam(req.query.maxErrors, 1, 5000),
        });
        res.json(verification);
      } catch {
        res.status(500).json({ message: "Failed to verify global audit chain" });
      }
    },
  );
}
