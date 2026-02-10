import type { Express, Response, Request } from "express";
import { createServer, type Server } from "http";
import {
  broadcastProjectEvent,
  addSSEClient,
  removeSSEClient,
  getSSEStats,
} from "./lib/sse";
import { enqueuePDF, getJobStatus, getJobResult } from "./lib/pdf-queue";
import { renderPdfFromHtml, renderPdfFromUrl } from "./lib/pdf-renderer";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { storage } from "./storage";
import { db } from "./db";
import {
  insertProjectSchema,
  insertTaskSchema,
  insertProgressUpdateSchema,
  insertChatMessageSchema,
  users,
} from "@shared/schema";
import { calculateEarnedValueMetrics } from "./lib/earned-value-calculations";
import { runScenarioSimulation } from "./lib/scenario-engine";
import {
  createValidationMiddleware,
  errorHandler,
} from "./lib/validation-middleware";
import { setupAdvancedBaselineRoutes } from "./routes-baseline-advanced";
import {
  requirePermission,
  requireRole,
  getCurrentUser,
} from "./lib/permission-middleware";
import { AuditService, type AuditEntityType } from "./lib/audit-service";
import {
  safeParseInt,
  validateRequiredId,
  ClientError,
} from "./lib/safe-parsing";
import { getRecentErrors } from "./lib/error-monitor";

// ============================================================================
// SERVICE LAYER IMPORTS (Phase 3.1 - Professional Backend Architecture)
// ============================================================================
import {
  TaskService,
  ProjectService,
  ChangeOrderService,
  UserService,
  type ChangeOrderStatus,
} from "./services";
import { asyncHandler } from "./middleware";
import { createServiceContext } from "./types";
import { sessionAuthMiddleware } from "./auth";

// IDOR helpers
const sameOrg = (orgId: number | null | undefined, req: Request) => {
  const userOrgId = (req.user as any)?.organizationId;
  // Reject if either side is null/undefined -- no accidental cross-org access
  if (orgId == null || userOrgId == null) return false;
  return orgId === userOrgId;
};

const readOwnerIdFromAuditValue = (value: unknown): number | null => {
  if (!value) return null;
  const parsed =
    typeof value === "string"
      ? (() => {
          try {
            return JSON.parse(value);
          } catch {
            return null;
          }
        })()
      : value;
  const ownerUserId = (parsed as any)?.ownerUserId;
  const normalized = Number(ownerUserId);
  return Number.isFinite(normalized) && normalized > 0 ? normalized : null;
};

const getProjectOwnerId = async (projectId: number): Promise<number | null> => {
  const logs = await storage.getAuditLogs("Project", String(projectId));
  const ownershipLog = logs.find((log: any) => log.action === "PROJECT_OWNER_ASSIGN");
  if (ownershipLog) {
    const ownerId = readOwnerIdFromAuditValue((ownershipLog as any).newValue);
    return ownerId;
  }
  const creationLog = logs.find((log: any) => log.action === "PROJECT_CREATE");
  if (creationLog && (creationLog as any).userId) {
    const ownerFromCreate = Number((creationLog as any).userId);
    const ownerId = Number.isFinite(ownerFromCreate) && ownerFromCreate > 0
      ? ownerFromCreate
      : null;
    return ownerId;
  }
  return null;
};

const canManageProject = async (projectId: number, req: Request): Promise<boolean> => {
  const requesterId = Number((req.user as any)?.id ?? 0);
  if (!Number.isFinite(requesterId) || requesterId <= 0) return false;
  const project = await storage.getProject(projectId);
  if (!project) return false;
  if (!sameOrg((project as any).organizationId, req)) return false;
  const ownerId = await getProjectOwnerId(projectId);
  if (ownerId === null) {
    return true;
  }
  return ownerId !== null && ownerId === requesterId;
};

const requireProjectManageAccess = async (
  projectId: number,
  req: Request,
  res: Response,
): Promise<boolean> => {
  const allowed = await canManageProject(projectId, req);
  if (!allowed) {
    res.status(403).json({
      message: "Forbidden",
      detail: "Project ownership is required",
    });
    return false;
  }
  return true;
};

const requireTaskManageAccess = async (
  taskId: number,
  req: Request,
  res: Response,
): Promise<boolean> => {
  const task = await storage.getTask(taskId);
  if (!task) {
    res.status(404).json({ message: "Task not found" });
    return false;
  }
  const project = await storage.getProject((task as any).projectId);
  if (!project) {
    res.status(404).json({ message: "Project not found" });
    return false;
  }
  if (!sameOrg((project as any).organizationId, req)) {
    res.status(403).json({ message: "Forbidden" });
    return false;
  }
  return requireProjectManageAccess((project as any).id, req, res);
};

const getServiceContext = (req: Request) => {
  const user = getCurrentUser(req);
  const organizationId = (user as any).organizationId ?? null;

  return {
    user,
    context: createServiceContext({
      id: user.id,
      name: user.name,
      role: user.role,
      organizationId,
    }),
  };
};

const handleRouteError = (res: Response, error: unknown, message: string) => {
  if (process.env.NODE_ENV !== "production") {
    console.error(`❌ ROUTE ERROR: ${message}`, error);
  }
  if (error instanceof ClientError) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  return res.status(500).json({ message });
};

const EXPORT_BASE_URL =
  process.env.EXPORT_BASE_URL ||
  process.env.PUBLIC_BASE_URL ||
  `http://127.0.0.1:${process.env.PORT ?? 5000}`;

const AUDIT_ENTITY_TYPES: ReadonlySet<AuditEntityType> = new Set([
  "Project",
  "Task",
  "User",
  "Role",
  "ChangeOrder",
]);
const ALLOWED_PREFERENCE_KEYS = new Set([
  "language",
  "dateFormat",
  "currency",
  "theme",
  "compactMode",
  "showTutorials",
  "autoSave",
  "emailDigest",
  "defaultView",
  "twoFactorEnabled",
  "emailNotifications",
  "loginAlerts",
  "sessionTimeout",
  "emailProjectUpdates",
  "emailTaskDeadlines",
  "emailBudgetAlerts",
  "emailSystemUpdates",
  "emailWeeklyReports",
  "emailMonthlyReports",
  "emailTeamInvites",
  "emailSecurityAlerts",
  "pushProjectUpdates",
  "pushTaskDeadlines",
  "pushBudgetAlerts",
  "pushSystemUpdates",
  "pushTeamInvites",
  "pushSecurityAlerts",
  "notificationFrequency",
  "reportFrequency",
]);

const normalizeQueryParam = (value: unknown): string | undefined => {
  if (Array.isArray(value)) {
    return typeof value[0] === "string" ? value[0] : undefined;
  }
  return typeof value === "string" ? value : undefined;
};

const isValidAuditEntityType = (value: string): value is AuditEntityType =>
  AUDIT_ENTITY_TYPES.has(value as AuditEntityType);


export async function registerRoutes(app: Express): Promise<Server> {
  app.use("/api", sessionAuthMiddleware);
  // SSE: project stream
  app.get("/api/projects/:id/stream", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) return res.status(400).end();
      const project = await storage.getProject(id);
      if (!project) return res.status(404).end();
      if (!sameOrg((project as any).organizationId, req)) {
        return res.sendStatus(403);
      }
      if (!(await requireProjectManageAccess(id, req, res))) {
        return;
      }
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      (res as any).flushHeaders?.();
      addSSEClient(id, res);
      res.write(`event: hello\n`);
      res.write(`data: ${JSON.stringify({ timestamp: Date.now() })}\n\n`);
      req.on("close", () => removeSSEClient(id, res));
    } catch {
      res.status(500).end();
    }
  });

  app.get("/api/sse/stats", (req, res) => {
    try {
      res.json(getSSEStats());
    } catch (error) {
      console.error("SSE stats error:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  if (app.get("env") !== "production") {
    app.get("/api/debug/errors", (req, res) => {
      try {
        res.json(getRecentErrors());
      } catch (error) {
        console.error("Debug errors endpoint error:", error);
        res.status(500).json({ error: "Internal Server Error" });
      }
    });
  }
  // Projects
  app.get(
    "/api/projects",
    requirePermission("read"),
    asyncHandler(async (req: Request, res: Response) => {
      const { context } = getServiceContext(req);
      const projects = await ProjectService.getPortfolioSummary(context);
      const requesterId = Number((req.user as any)?.id ?? 0);
      const filteredProjects = (
        await Promise.all(
          projects.map(async (project) => {
            const ownerId = await getProjectOwnerId((project as any).id);
            return ownerId === requesterId || ownerId === null ? project : null;
          }),
        )
      ).filter((project): project is NonNullable<typeof project> => project !== null);
      res.json(filteredProjects);
    }),
  );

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

  // DELETE project (with all associated data)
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

  // Tasks - GET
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

      const task = await TaskService.create(
        { ...req.body, projectId },
        context,
      );

      res.status(201).json(task);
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
      const updatedTask = await TaskService.update(taskId, req.body, context);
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

  // Change Orders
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

  // MVP Audit Trail API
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

      // Security: audit log access must be scoped to a single owned entity.
      if (!entityTypeParam || !entityIdParam) {
        return res.status(403).json({ message: "Forbidden" });
      }

      // Enforce resource ownership for the requested entity
      if (entityTypeParam === "Project") {
        const id = safeParseInt(entityIdParam);
        if (id <= 0) return res.status(400).json({ message: "Invalid entityId" });
        const project = await storage.getProject(id);
        if (!project) return res.sendStatus(404);
        if (!sameOrg((project as any).organizationId, req)) return res.sendStatus(403);
      } else if (entityTypeParam === "Task") {
        const id = safeParseInt(entityIdParam);
        if (id <= 0) return res.status(400).json({ message: "Invalid entityId" });
        const task = await storage.getTask(id);
        if (!task) return res.sendStatus(404);
        const project = await storage.getProject((task as any).projectId);
        if (!project) return res.sendStatus(404);
        if (!sameOrg((project as any).organizationId, req)) return res.sendStatus(403);
      } else if (entityTypeParam === "ChangeOrder") {
        const id = safeParseInt(entityIdParam);
        if (id <= 0) return res.status(400).json({ message: "Invalid entityId" });
        const changeOrder = await storage.getChangeOrder(id);
        if (!changeOrder) return res.sendStatus(404);
        const project = await storage.getProject((changeOrder as any).projectId);
        if (!project) return res.sendStatus(404);
        if (!sameOrg((project as any).organizationId, req)) return res.sendStatus(403);
      } else if (entityTypeParam === "User") {
        const id = safeParseInt(entityIdParam);
        if (id <= 0) return res.status(400).json({ message: "Invalid entityId" });
        const targetUser = await storage.getUser(id);
        if (!targetUser) return res.sendStatus(404);
        const sameUser = (req.user as any)?.id === (targetUser as any).id;
        const sameOrgUser = sameOrg((targetUser as any).organizationId, req);
        if (!sameUser && !sameOrgUser) return res.sendStatus(403);
      } else {
        // Role audit entries are global; not accessible in tenant-only mode.
        return res.status(403).json({ message: "Forbidden" });
      }

      const logs = await AuditService.getAuditLogs(
        entityTypeParam,
        entityIdParam,
      );
      res.json(logs);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch audit logs" });
    }
  });

  // ========================================================================
  // SERVICE LAYER: Progress Update Route (Phase 3.1 Refactor)
  // ========================================================================
  // Now uses TaskService - Iron Dome sanitization lives inside the service.
  // asyncHandler wraps the route to automatically catch errors.
  app.post(
    "/api/tasks/:taskId/progress",
    asyncHandler(async (req: Request, res: Response) => {
      // 1. Extract and validate Task ID
      const taskId = validateRequiredId(req.params.taskId, "Task ID");
      if (!(await requireTaskManageAccess(taskId, req, res))) {
        return;
      }

      // 2. Build ServiceContext from request user
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: (user as any).organizationId ?? 1,
      });

      // 3. Extract progress data from request body
      const { progressPercent, actualCost, notes } = req.body;

      // 4. Delegate to TaskService (handles sanitization, audit, SSE, etc.)
      const updatedTask = await TaskService.updateProgress(
        taskId,
        progressPercent,
        actualCost,
        context,
        notes,
      );

      // 5. Send response
      res.json(updatedTask);
    }),
  );

  // Removed duplicate route - using audit-enabled version above
  // ========================================================================
  // COMPATIBILITY LAYER: Progress Update (PATCH)
  // ========================================================================
  // Redirects PATCH requests to the same robust Service method as POST.
  app.patch(
    "/api/tasks/:taskId/progress",
    asyncHandler(async (req: Request, res: Response) => {
      // 1. Validation
      const taskId = validateRequiredId(req.params.taskId, "Task ID");
      if (!(await requireTaskManageAccess(taskId, req, res))) {
        return;
      }

      // 2. Context
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: (user as any).organizationId ?? 1,
      });

      // 3. Extract data
      const { progressPercent, actualCost, notes } = req.body;

      // 4. Delegate to Service (Reuse the logic!)
      const updatedTask = await TaskService.updateProgress(
        taskId,
        progressPercent,
        actualCost,
        context,
        notes,
      );

      // 5. Response
      res.json(updatedTask);
    }),
  );

  // ========================================================================
  // SERVICE LAYER: Cost Update Route (Phase 3.2 Refactor)
  // ========================================================================
  // Now uses TaskService.updateCost - thin controller pattern.
  // All sanitization, authorization, audit, and SSE live in the service.
  app.patch(
    "/api/tasks/:taskId/cost",
    asyncHandler(async (req: Request, res: Response) => {
      // 1. Validation: Parse taskId
      const taskId = validateRequiredId(req.params.taskId, "Task ID");
      if (!(await requireTaskManageAccess(taskId, req, res))) {
        return;
      }

      // 2. Context: Build ServiceContext from request user
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: (user as any).organizationId ?? 1,
      });

      // 3. Extract cost data from request body
      const { actualCost, estimatedCost } = req.body;

      // 4. Service Call: Delegate to TaskService (handles sanitization, auth, audit, SSE)
      const updatedTask = await TaskService.updateCost(
        taskId,
        { actualCost, estimatedCost },
        context,
      );

      // 5. Response
      res.json(updatedTask);
    }),
  );

  // Project Dashboard Data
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

      const tasks = await storage.getTasksByProject(id);
      const changeOrders = await storage.getChangeOrdersByProject(id);

      // Calculate earned value metrics for portfolio health
      const { calculateEarnedValueMetrics } = await import(
        "./lib/earned-value-calculations"
      );
      const earnedValueMetrics = calculateEarnedValueMetrics(tasks);
      const metricsUpdatedAt = new Date().toISOString();
      const enrichedProject = {
        ...project,
        plannedValue: earnedValueMetrics.plannedValue,
        earnedValue: earnedValueMetrics.earnedValue,
        actualCost: earnedValueMetrics.actualCost,
        stats: {
          scheduleVariance: earnedValueMetrics.scheduleVariance,
          costVariance: earnedValueMetrics.costVariance,
          schedulePerformanceIndex: earnedValueMetrics.schedulePerformanceIndex,
          costPerformanceIndex: earnedValueMetrics.costPerformanceIndex,
          budgetAtCompletion: earnedValueMetrics.budgetAtCompletion,
          estimateAtCompletion: earnedValueMetrics.estimateAtCompletion,
          varianceAtCompletion: earnedValueMetrics.varianceAtCompletion,
          toCompletePerformanceIndex:
            earnedValueMetrics.toCompletePerformanceIndex,
          cashFlowVariance: earnedValueMetrics.cashFlowVariance,
          constructionProgress: earnedValueMetrics.constructionProgress,
          metricsUpdatedAt,
        },
      };

      res.json({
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
        },
      });
    } catch (error) {
      return handleRouteError(res, error, "Failed to fetch dashboard data");
    }
  });

  // Aggregated monthly cash flow for reports
  app.get(
    "/api/projects/:id/aggregates/cash-flow-monthly",
    async (req, res) => {
      try {
        const id = validateRequiredId(req.params.id, "Project ID");
        const project = await storage.getProject(id);
        if (!project)
          return res.status(404).json({ message: "Project not found" });
        if (!sameOrg((project as any).organizationId, req)) {
          return res.sendStatus(403);
        }
        if (!(await requireProjectManageAccess(id, req, res))) {
          return;
        }
        const tasks = await storage.getTasksByProject(id);
        const startDate = new Date(project.startDate);
        const endDate = new Date(project.endDate);

        const buckets: Array<{ key: string; monthEnd: Date }> = [];
        let cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
        while (cursor <= endDate) {
          const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
          const monthEnd = new Date(
            cursor.getFullYear(),
            cursor.getMonth() + 1,
            0,
          );
          buckets.push({ key, monthEnd });
          cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
        }

        const { calculateEarnedValueMetrics } = await import(
          "./lib/earned-value-calculations"
        );
        const evm = calculateEarnedValueMetrics(tasks as any);

        const data = buckets.map(({ key, monthEnd }) => {
          let planned = 0;
          let actual = 0;
          for (const t of tasks) {
            const ts = new Date((t as any).startDate);
            const te = new Date((t as any).endDate);
            const est = parseFloat((t as any).estimatedCost || "0");
            const ac = parseFloat((t as any).actualCost || "0");
            if (ts <= monthEnd) {
              if (te <= monthEnd) planned += est;
              else {
                const total = Math.max(1, te.getTime() - ts.getTime());
                const elapsed = monthEnd.getTime() - ts.getTime();
                const frac = Math.max(0, Math.min(1, elapsed / total));
                planned += est * frac;
              }
            }
            if (ts <= monthEnd) actual += ac;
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
    },
  );

  // Baseline trend series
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

  // Baseline Snapshots API endpoints
  app.post("/api/baselines/create", requirePermission("write"), async (req, res) => {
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

      // Get current project data to create baseline
      const projectData = await storage.getProjectDashboard(
        parsedProjectId,
      );
      if (!projectData) {
        return res.status(404).json({ error: "Project not found" });
      }
      if (!sameOrg((projectData.project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }

      // Calculate current EVM metrics for baseline
      const { calculateEarnedValueMetrics } = await import(
        "./lib/earned-value-calculations"
      );
      const earnedValueMetrics = calculateEarnedValueMetrics(projectData.tasks);

      // Create baseline snapshot
      const baseline = {
        id: `baseline_${parsedProjectId}_${Date.now()}`,
        name,
        projectId: parsedProjectId,
        createdAt: new Date(),
        scheduleVariance: earnedValueMetrics.sv || 0, // Use actual schedule variance in dollars
        costVariance: earnedValueMetrics.cv || 0,
        spi: earnedValueMetrics.spi,
        cpi: earnedValueMetrics.cpi,
        progressPercent: Math.round(earnedValueMetrics.progress || 0),
        totalBudget: parseFloat((projectData.project as any).totalBudget || "0"),
        isActive: true, // New baselines are active
        snapshot: {
          project: projectData.project,
          tasks: projectData.tasks,
          earnedValueMetrics,
        },
      };

      // Store baseline snapshot (DB-backed when DATABASE_URL is set)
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
      console.error("❌ Baseline creation error details:", {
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
      const project = await storage.getProject(parseInt(projectId));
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

      // If no baselines exist, create a default one
      if (projectBaselines.length === 0) {
        try {
          const projectData = await storage.getProjectDashboard(
            parseInt(projectId),
          );
          if (projectData) {
            const { calculateEarnedValueMetrics } = await import(
              "./lib/earned-value-calculations"
            );
            const earnedValueMetrics = calculateEarnedValueMetrics(
              projectData.tasks,
            );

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
              totalBudget: String((projectData.project as any).totalBudget ?? "0"),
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

  // Activate a baseline (deactivates others for the project)
  app.post(
    "/api/baselines/:baselineId/activate",
    requirePermission("write"),
    async (req, res) => {
    try {
      const { baselineId } = req.params;
      const target = await storage.getBaselineSnapshot(baselineId);
      if (!target) return res.status(404).json({ error: "Baseline not found" });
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
    } catch (e) {
      res.status(500).json({ error: "Failed to activate baseline" });
    }
    },
  );

  // Server-side PDF export -- restricted to Admin (SSRF mitigation for beta)
  app.post("/api/exports/pdf", requireRole("Admin"), async (req, res) => {
    try {
      const { html } = req.body || {};
      if (!html) {
        console.error("❌ Missing HTML in request");
        return res.status(400).json({ error: "Missing html" });
      }
      const { buffer, engine } = await renderPdfFromHtml(html);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Length", String(buffer.length));
      res.setHeader("X-Pdf-Engine", engine);
      res.send(buffer);
    } catch (e: any) {
      console.error("❌ PDF generation error:", e);
      res
        .status(500)
        .json({ error: "PDF export failed", message: e?.message || "unknown" });
    }
  });

  app.post("/api/exports/pdf/from-url", requireRole("Admin"), async (req, res) => {
    try {
      const { projectId, reportType, charts, filename } = req.body || {};
      if (!projectId) {
        return res.status(400).json({ error: "Missing projectId" });
      }

      const params = new URLSearchParams();
      params.set("project", String(projectId));
      if (Array.isArray(charts) && charts.length > 0) {
        params.set("charts", charts.join(","));
      }
      if (typeof reportType === "string" && reportType.length > 0) {
        params.set("reportType", reportType);
      }

      const base = EXPORT_BASE_URL.replace(/\/$/, "");
      const exportUrl = `${base}/reports/export?${params.toString()}`;

      const { buffer, engine } = await renderPdfFromUrl(exportUrl, {
        waitUntilReady: "window.__EXPORT_READY === true",
        timeoutMs: 45000,
        format: "A4",
        printBackground: true,
        viewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
      });

      if (!buffer || buffer.length < 1024) {
        console.error(
          "❌ Export route produced unexpectedly small PDF buffer",
          {
            length: buffer?.length ?? 0,
            engine,
            exportUrl,
          },
        );
        return res.status(502).json({
          error: "Export rendering failed",
          message: "PDF buffer was empty",
        });
      }

      const outputName = filename || `report_${Date.now()}.pdf`;
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Length", String(buffer.length));
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${outputName}"`,
      );
      res.setHeader("X-Pdf-Engine", engine);
      res.send(buffer);
    } catch (error) {
      console.error("❌ URL-based PDF export failed:", error);
      res.status(500).json({
        error: "URL PDF export failed",
        message: (error as Error)?.message || "unknown",
      });
    }
  });

  // PDF Export Job Queue -- restricted to Admin (SSRF mitigation for beta)
  app.post("/api/exports/pdf/jobs", requireRole("Admin"), async (req, res) => {
    try {
      const user = getCurrentUser(req);
      const { html, filename } = req.body || {};
      if (!html) {
        console.warn("❌ PDF job rejected: missing html payload");
        return res.status(400).json({ error: "Missing html" });
      }

      if (typeof html !== "string") {
        console.warn("❌ PDF job rejected: html payload must be string");
        return res.status(400).json({ error: "Invalid html payload" });
      }

      const htmlLength = html.length;
      const id = enqueuePDF(
        html,
        filename || `report_${Date.now()}.pdf`,
        user.id,
      );
      res.json({ jobId: id });
    } catch (e: any) {
      console.error("❌ Failed to enqueue PDF job:", e);
      res
        .status(500)
        .json({ error: e?.message || "Failed to enqueue PDF job" });
    }
  });

  app.get("/api/exports/pdf/jobs/:id", (req, res) => {
    try {
      const user = getCurrentUser(req);
      const st = getJobStatus(req.params.id, user.id);
      if (!st)
        return res
          .status(404)
          .json({ error: "Job not found or access denied" });
      res.json(st);
    } catch (error) {
      console.error("PDF job status error:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  app.get("/api/exports/pdf/jobs/:id/download", (req, res) => {
    try {
      const user = getCurrentUser(req);
      const result = getJobResult(req.params.id, user.id);
      if (!result)
        return res.status(404).json({ error: "Not ready or access denied" });
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${result.filename}"`,
      );
      res.send(result.pdf);
    } catch (error) {
      console.error("PDF job download error:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });


  // Data Integrity Testing Route (admin only)
  app.get("/api/data-integrity/test/:projectId?", requireRole("Admin"), async (req, res) => {
    try {
      const projectId = req.params.projectId
        ? parseInt(req.params.projectId)
        : 1;

      // Import and run tests
      const { dataIntegrityTester } = await import(
        "./lib/data-integrity-testing"
      );
      const testReport = await dataIntegrityTester.runAllTests(projectId);

      res.json({
        success: true,
        report: testReport,
        summary: {
          status: testReport.status,
          totalTests: testReport.totalTests,
          passedTests: testReport.passedTests,
          failedTests: testReport.failedTests,
          successRate: testReport.successRate.toFixed(1) + "%",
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
  });

  // ============================================================================
  // STEP 4: SCENARIO BUILDER (WHAT-IF ANALYSIS) API ENDPOINTS
  // ============================================================================



  // Advanced multi-variable simulation endpoint
  app.post("/api/simulate/advanced", requirePermission("read"), async (req, res) => {
    try {
      const { taskId, projectId, variables, simulationType } = req.body;

      // Get project and task data
      const project = await storage.getProject(projectId);
      const tasks = await storage.getTasksByProject(projectId);
      const task = tasks.find((t: any) => t.id === taskId);

      if (!project || !task) {
        return res.status(404).json({ message: "Project or task not found" });
      }
      // Org isolation check
      if (!sameOrg((project as any).organizationId, req)) {
        return res.sendStatus(403);
      }

      // Calculate baseline metrics
      const baselineMetrics = calculateEarnedValueMetrics(tasks);

      // Apply simulation variables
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
        billable: true, // Mark as billable for $0.10 advanced simulation fee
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

  // Setup advanced baseline routes
  setupAdvancedBaselineRoutes(app);

  // =========================================================================
  // NEW: DYNAMIC USER MANAGEMENT API ENDPOINTS
  // =========================================================================

  // Get all users with their roles
  app.get(
    "/api/users",
    asyncHandler(async (_req: Request, res: Response) => {
      res.status(403).json({
        message: "Global user administration is disabled in tenant-owner mode",
      });
    }),
  );

  // Create new user
  app.post(
    "/api/users",
    asyncHandler(async (_req: Request, res: Response) => {
      res.status(403).json({
        message: "Global user administration is disabled in tenant-owner mode",
      });
    }),
  );

  // Update user
  app.patch(
    "/api/users/:id",
    asyncHandler(async (req: Request, res: Response) => {
      const userId = validateRequiredId(req.params.id, "User ID");
      const { context } = getServiceContext(req);
      const existing = await UserService.getById(userId);
      if (!existing) {
        res.sendStatus(404);
        return;
      }
      const sameUser = (req.user as any)?.id === (existing as any).id;
      if (!sameUser) {
        res.sendStatus(403);
        return;
      }

      // Never allow role/status changes through profile update paths.
      const sanitizedBody = { ...req.body };
      delete sanitizedBody.role;
      delete sanitizedBody.status;

      const user = await UserService.update(userId, sanitizedBody, context);
      res.json(user);
    }),
  );

  // Delete user
  app.delete(
    "/api/users/:id",
    asyncHandler(async (_req: Request, res: Response) => {
      res.status(403).json({
        message: "Global user administration is disabled in tenant-owner mode",
      });
    }),
  );

  // Get all roles
  app.get("/api/roles", async (_req, res) => {
    res.status(403).json({
      message: "Global role management is disabled in tenant-owner mode",
    });
  });

  // Create new role
  app.post("/api/roles", async (_req, res) => {
    res.status(403).json({
      message: "Global role management is disabled in tenant-owner mode",
    });
  });

  // Update role
  app.patch("/api/roles/:id", async (_req, res) => {
    res.status(403).json({
      message: "Global role management is disabled in tenant-owner mode",
    });
  });

  // =========================================================================
  // User Account Management Routes
  // =========================================================================

  // Get current user profile
  app.get(
    "/api/profile",
    asyncHandler(async (req: Request, res: Response) => {
      const currentUser = getCurrentUser(req);
      if (!currentUser?.id) {
        res.status(401).json({ message: "Unauthorized" });
        return;
      }
      const profile = await UserService.getById(currentUser.id);
      res.json(profile);
    }),
  );

  // Update current user profile
  app.patch(
    "/api/profile",
    asyncHandler(async (req: Request, res: Response) => {
      const currentUser = getCurrentUser(req);
      if (!currentUser?.id) {
        res.status(401).json({ message: "Unauthorized" });
        return;
      }
      const { context } = getServiceContext(req);
      const updatedProfile = await UserService.updateProfile(
        currentUser.id,
        req.body,
        context,
      );
      res.json(updatedProfile);
    }),
  );

  // Get user preferences
  app.get("/api/preferences", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const preferences = await storage.getUserPreferences(userId);

      if (!preferences) {
        // Create default preferences if none exist
        const defaultPrefs = await storage.updateUserPreferences(userId, {});
        return res.json(defaultPrefs);
      }

      res.json(preferences);
    } catch (error) {
      console.error("Failed to fetch preferences:", error);
      res.status(500).json({ error: "Failed to fetch preferences" });
    }
  });

  // Update user preferences
  app.patch("/api/preferences", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const sanitizedPreferences = Object.fromEntries(
        Object.entries(req.body ?? {}).filter(([key]) =>
          ALLOWED_PREFERENCE_KEYS.has(key),
        ),
      );
      const normalizedPreferences = { ...sanitizedPreferences } as Record<
        string,
        unknown
      >;
      if ("language" in normalizedPreferences) {
        const language = normalizedPreferences.language;
        normalizedPreferences.language =
          language === "en" || language === "es" ? language : "en";
      }
      const updatedPreferences = await storage.updateUserPreferences(
        userId,
        normalizedPreferences as any,
      );
      res.json(updatedPreferences);
    } catch (error) {
      console.error("Failed to update preferences:", error);
      res.status(500).json({ error: "Failed to update preferences" });
    }
  });

  // Password change route
  app.post("/api/change-password", async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const currentUser = getCurrentUser(req);

      // Basic validation
      if (!currentPassword || !newPassword) {
        return res
          .status(400)
          .json({ message: "Current password and new password are required" });
      }

      if (newPassword.length < 8) {
        return res
          .status(400)
          .json({ message: "Password must be at least 8 characters long" });
      }

      // Enforce minimum complexity server-side.
      if (
        !/[a-z]/.test(newPassword) ||
        !/[A-Z]/.test(newPassword) ||
        !/\d/.test(newPassword) ||
        !/[^A-Za-z0-9]/.test(newPassword)
      ) {
        return res.status(400).json({
          message:
            "Password must include uppercase, lowercase, number, and symbol",
        });
      }

      if (currentPassword === newPassword) {
        return res
          .status(400)
          .json({ message: "New password must be different from current password" });
      }

      const userRecord = await db.query.users.findFirst({
        where: eq(users.id, currentUser.id),
      });

      if (!userRecord) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      if (!userRecord.passwordHash) {
        return res.status(400).json({
          message:
            "Password changes are unavailable for this account. Contact support.",
        });
      }

      const passwordMatches = await bcrypt.compare(
        currentPassword,
        userRecord.passwordHash,
      );

      if (!passwordMatches) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      await db
        .update(users)
        .set({ passwordHash, lastActive: new Date() })
        .where(eq(users.id, currentUser.id));

      res.json({ message: "Password changed successfully" });
    } catch (error) {
      console.error("Error changing password:", error);
      res.status(500).json({ message: "Failed to change password" });
    }
  });

  // User sessions routes
  app.get("/api/sessions", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const sessions = await storage.getUserSessions(userId);
      const currentSessionId = Number((req.session as any)?.userSessionId);
      const sessionsWithCurrentFlag = sessions.map((session) => ({
        ...session,
        isCurrent:
          Number.isFinite(currentSessionId) && session.id === currentSessionId,
      }));
      res.json(sessionsWithCurrentFlag);
    } catch (error) {
      console.error("Error fetching sessions:", error);
      res.status(500).json({ message: "Failed to fetch sessions" });
    }
  });

  app.post("/api/sessions/:id/terminate", async (req, res) => {
    try {
      const sessionId = parseInt(req.params.id);
      if (isNaN(sessionId)) return res.status(400).json({ message: "Invalid session ID" });
      // Ownership check: only allow terminating your own sessions.
      const userId = getCurrentUser(req).id;
      const userSessions = await storage.getUserSessions(userId);
      const ownsSession = userSessions.some(s => s.id === sessionId);
      if (!ownsSession) {
        return res.status(403).json({ message: "Not authorized to terminate this session" });
      }
      await storage.terminateUserSession(sessionId);
      res.json({ message: "Session terminated successfully" });
    } catch (error) {
      console.error("Error terminating session:", error);
      res.status(500).json({ message: "Failed to terminate session" });
    }
  });

  app.post("/api/sessions/terminate-others", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const requestedCurrentSessionId = Number(req.body?.currentSessionId);
      const fallbackCurrentSessionId = Number((req.session as any)?.userSessionId);
      const currentSessionId =
        Number.isFinite(requestedCurrentSessionId) && requestedCurrentSessionId > 0
          ? requestedCurrentSessionId
          : fallbackCurrentSessionId;
      if (!Number.isFinite(currentSessionId) || currentSessionId <= 0) {
        return res.status(400).json({
          message:
            "currentSessionId is required and must be a positive integer",
        });
      }
      const userSessions = await storage.getUserSessions(userId);
      const ownsCurrentSession = userSessions.some((s) => s.id === currentSessionId);
      if (!ownsCurrentSession) {
        return res.status(403).json({
          message: "Not authorized to terminate sessions for this account",
        });
      }
      await storage.terminateAllUserSessionsExcept(userId, currentSessionId);
      res.json({ message: "All other sessions terminated successfully" });
    } catch (error) {
      console.error("Error terminating sessions:", error);
      res.status(500).json({ message: "Failed to terminate other sessions" });
    }
  });

  // Notification history routes
  app.get("/api/notifications", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const notifications = await storage.getNotificationHistory(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.patch("/api/notifications/:id/read", async (req, res) => {
    try {
      const notificationId = parseInt(req.params.id);
      if (isNaN(notificationId)) return res.status(400).json({ message: "Invalid notification ID" });
      // Ownership check: fetch all user notifications and verify ownership
      const userId = getCurrentUser(req).id;
      const userNotifications = await storage.getNotificationHistory(userId);
      const ownsNotification = userNotifications.some(n => n.id === notificationId);
      if (!ownsNotification) {
        return res.status(403).json({ message: "Not authorized" });
      }
      const updatedNotification =
        await storage.markNotificationAsRead(notificationId);
      if (!updatedNotification) {
        return res.status(404).json({ message: "Notification not found" });
      }
      res.json(updatedNotification);
    } catch (error) {
      console.error("Error marking notification as read:", error);
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  app.post("/api/notifications/mark-all-read", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      await storage.markAllNotificationsAsRead(userId);
      res.json({ message: "All notifications marked as read" });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      res
        .status(500)
        .json({ message: "Failed to mark all notifications as read" });
    }
  });

  // Get support tickets for current user
  app.get("/api/support-tickets", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const tickets = await storage.getSupportTicketsByUser(userId);
      res.json(tickets);
    } catch (error) {
      console.error("Failed to fetch support tickets:", error);
      res.status(500).json({ error: "Failed to fetch support tickets" });
    }
  });

  // Create support ticket
  app.post("/api/support-tickets", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const ticketData = {
        ...req.body,
        userId: userId,
      };
      const ticket = await storage.createSupportTicket(ticketData);
      res.status(201).json(ticket);
    } catch (error) {
      console.error("Failed to create support ticket:", error);
      res.status(500).json({ error: "Failed to create support ticket" });
    }
  });

  // =========================================================================
  // CONTACT SUPPORT (floating widget) — saves ticket + sends email
  // =========================================================================
  app.post("/api/contact-support", async (req, res) => {
    try {
      const { name, email, message, category, priority, subject } = req.body;

      if (!message || !message.trim()) {
        return res.status(400).json({ error: "Message is required" });
      }

      // Try to get the logged-in user id (may be unauthenticated on public pages)
      let userId: number | undefined;
      try {
        userId = getCurrentUser(req).id;
      } catch {
        // not authenticated — that's fine for the contact form
      }

      const allowedCategories = [
        "technical",
        "billing",
        "feature",
        "account",
        "general",
      ];
      const allowedPriorities = ["low", "normal", "high", "urgent"];
      const normalizedCategory =
        typeof category === "string" && allowedCategories.includes(category)
          ? category
          : "general";
      const normalizedPriority =
        typeof priority === "string" && allowedPriorities.includes(priority)
          ? priority
          : "normal";
      const normalizedSubject =
        typeof subject === "string" && subject.trim()
          ? subject.trim().slice(0, 255)
          : `Contact form: ${(name || "Anonymous").slice(0, 80)}`;

      // 1. Save as a support ticket in the database
      const ticket = await storage.createSupportTicket({
        userId: userId ?? null,
        category: normalizedCategory,
        subject: normalizedSubject,
        message: message.trim(),
        priority: normalizedPriority,
        status: "open",
      } as any);

      // 2. Send email notification if SMTP is configured
      const supportEmail = process.env.SUPPORT_EMAIL;
      const smtpHost = process.env.SMTP_HOST;
      const smtpUser = process.env.SMTP_USER;
      const smtpPass = process.env.SMTP_PASS;

      if (supportEmail && smtpHost && smtpUser && smtpPass) {
        try {
          const nodemailer = await import("nodemailer");
          const transporter = nodemailer.default.createTransport({
            host: smtpHost,
            port: Number(process.env.SMTP_PORT) || 587,
            secure: (process.env.SMTP_PORT || "587") === "465",
            auth: { user: smtpUser, pass: smtpPass },
          });

          await transporter.sendMail({
            from: `"Nivel Support" <${smtpUser}>`,
            to: supportEmail,
            replyTo: email || undefined,
            subject: `[Nivel Contact] ${(name || "Anonymous")} — new message`,
            text: [
              `Name: ${name || "Not provided"}`,
              `Email: ${email || "Not provided"}`,
              `User ID: ${userId ?? "Guest"}`,
              `Category: ${normalizedCategory}`,
              `Priority: ${normalizedPriority}`,
              `Subject: ${normalizedSubject}`,
              "",
              "Message:",
              message.trim(),
            ].join("\n"),
          });
        } catch (emailError) {
          // Log but don't fail the request — the ticket is already saved
          console.error("Failed to send contact email:", emailError);
        }
      } else {
        console.log(
          "[Contact Support] Email not sent — SMTP env vars not configured. Ticket saved to DB.",
        );
      }

      res.status(201).json({ success: true, ticketId: ticket.id });
    } catch (error) {
      console.error("Failed to process contact form:", error);
      res.status(500).json({ error: "Failed to submit message" });
    }
  });

  // =========================================================================
  // NEW: DYNAMIC CHAT MESSAGE PERSISTENCE API
  // =========================================================================

  // Get chat messages for a project
  app.get("/api/projects/:projectId/chat", async (req, res) => {
    try {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (!(await requireProjectManageAccess(projectId, req, res))) {
        return;
      }
      const messages = await storage.getChatMessages(projectId);
      res.json(messages);
    } catch (error) {
      console.error("Failed to fetch chat messages:", error);
      return handleRouteError(res, error, "Failed to fetch chat messages");
    }
  });

  // Save new chat message
  app.post("/api/projects/:projectId/chat", async (req, res) => {
    try {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (!(await requireProjectManageAccess(projectId, req, res))) {
        return;
      }

      // SECURITY: Validate input with Zod schema
      const messageData = { ...req.body, projectId };
      const validationResult = insertChatMessageSchema.safeParse(messageData);

      if (!validationResult.success) {
        console.warn(
          "⚠️ SECURITY: Invalid chat message data submitted:",
          validationResult.error.issues,
        );
        return res.status(400).json({
          error: "Invalid chat message data",
          issues: validationResult.error.issues,
        });
      }

      const validatedMessageData = validationResult.data;
      const message = await storage.saveChatMessage(validatedMessageData);
      res.status(201).json(message);
    } catch (error) {
      console.error("Failed to save chat message:", error);
      return handleRouteError(res, error, "Failed to save chat message");
    }
  });

  // Clear chat history for a project (admin/manager only)
  app.delete("/api/projects/:projectId/chat", async (req, res) => {
    try {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (!(await requireProjectManageAccess(projectId, req, res))) {
        return;
      }
      await storage.clearChatMessages(projectId);
      res.status(204).send();
    } catch (error) {
      console.error("Failed to clear chat messages:", error);
      return handleRouteError(res, error, "Failed to clear chat messages");
    }
  });

  // =========================================================================
  // NEW: DYNAMIC SCENARIO ANALYSIS PERSISTENCE API
  // =========================================================================

  // Get scenarios for a task
  app.get("/api/tasks/:taskId/scenarios", async (req, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const task = await storage.getTask(taskId);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }
      const project = await storage.getProject((task as any).projectId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (!(await requireTaskManageAccess(taskId, req, res))) {
        return;
      }
      const scenarios = await storage.getScenarios(taskId);
      res.json(scenarios);
    } catch (error) {
      console.error("Failed to fetch scenarios:", error);
      res.status(500).json({ error: "Failed to fetch scenarios" });
    }
  });

  // Save new scenario analysis
  app.post("/api/tasks/:taskId/scenarios", async (req, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const task = await storage.getTask(taskId);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }
      const project = await storage.getProject((task as any).projectId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (!(await requireTaskManageAccess(taskId, req, res))) {
        return;
      }
      const scenarioData = { ...req.body, taskId };
      const scenario = await storage.saveScenario(scenarioData);
      res.status(201).json(scenario);
    } catch (error) {
      console.error("Failed to save scenario:", error);
      res.status(500).json({ error: "Failed to save scenario" });
    }
  });

  // Delete scenario
  app.delete("/api/scenarios/:id", async (req, res) => {
    try {
      const scenarioId = parseInt(req.params.id);
      const scenario = await storage.getScenario(scenarioId);
      if (!scenario) {
        return res.status(404).json({ error: "Scenario not found" });
      }
      const task = await storage.getTask((scenario as any).taskId);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }
      const project = await storage.getProject((task as any).projectId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (!(await requireProjectManageAccess((project as any).id, req, res))) {
        return;
      }
      await storage.deleteScenario(scenarioId);
      res.status(204).send();
    } catch (error) {
      console.error("Failed to delete scenario:", error);
      res.status(500).json({ error: "Failed to delete scenario" });
    }
  });


  // =========================================================================
  // ENHANCED REPORTING ROUTES - Recommendation #8
  // =========================================================================

  // Generate comprehensive report data
  app.get("/api/reports/:projectId/data", async (req, res) => {
    try {
      const { projectId } = req.params;
      const { reportType = "executive", format = "json" } = req.query;

      // Get project data
      const project = await storage.getProject(parseInt(projectId));
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      if (!sameOrg((project as any).organizationId, req)) {
        return res.status(403).json({ message: "Forbidden" });
      }

      // Get tasks data
      const tasks = await storage.getTasksByProject(parseInt(projectId));

      // Calculate enhanced metrics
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
          totalBudget: parseFloat(project.totalBudget || "0"),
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
          estimatedCost: parseFloat(task.estimatedCost || "0"),
          actualCost: parseFloat(task.actualCost || "0"),
          budgetVariance: {
            amount:
              parseFloat(task.actualCost || "0") -
              parseFloat(task.estimatedCost || "0"),
            percentage:
              parseFloat(task.estimatedCost || "0") > 0
                ? ((parseFloat(task.actualCost || "0") -
                    parseFloat(task.estimatedCost || "0")) /
                    parseFloat(task.estimatedCost || "0")) *
                  100
                : 0,
          },
        })),

        summary: {
          totalTasks: tasks.length,
          completedTasks: tasks.filter((t) => t.status === "complete").length,
          activeTasks: tasks.filter((t) => t.status === "active").length,
          atRiskTasks: tasks.filter((t) => t.status === "at-risk").length,
          scheduledTasks: tasks.filter((t) => t.status === "scheduled").length,

          budget: {
            total: parseFloat(project.totalBudget || "0"),
            estimated: tasks.reduce(
              (sum, task) => sum + parseFloat(task.estimatedCost || "0"),
              0,
            ),
            actual: tasks.reduce(
              (sum, task) => sum + parseFloat(task.actualCost || "0"),
              0,
            ),
            variance: tasks.reduce((sum, task) => {
              const estimated = parseFloat(task.estimatedCost || "0");
              const actual = parseFloat(task.actualCost || "0");
              return sum + (actual - estimated);
            }, 0),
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
                  (sum, task) => sum + parseFloat(task.estimatedCost || "0"),
                  0,
                );
                if (totalEstimated <= 0) return 0;
                const earned = tasks.reduce((sum, task) => {
                  const cost = parseFloat(task.estimatedCost || "0");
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

  // Get available report templates
  app.get("/api/reports/templates", async (req, res) => {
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

  // ========================================================================
  // IRON DOME: MISSION-CRITICAL BUDGET UPDATE
  // ========================================================================
  app.post(
    "/api/tasks/:taskId/budget-update",
    async (req, res) => {
      try {
        // 1. IRON DOME: Parse & Validate Task ID
        const taskId = parseInt(req.params.taskId);
        if (isNaN(taskId) || taskId <= 0) {
          return res.status(400).json({ message: "Invalid Task ID" });
        }
        if (!(await requireTaskManageAccess(taskId, req, res))) {
          return;
        }

        // 2. Get authenticated user
        const user = getCurrentUser(req);
        const userId = user.id;

        // SECURITY CHECK (Velvet Rope)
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

        // 3. IRON DOME: Sanitize Amount (Prevent NaN)
        const rawAmount = req.body.newAmount;
        const parsedAmount = parseFloat(String(rawAmount)) || 0;
        const safeAmount = Math.max(0, parsedAmount).toString();

        const safeReason = String(req.body.reason || "Manual update");

        // Validate amount is positive
        if (parsedAmount <= 0) {
          return res
            .status(400)
            .json({
              message: "Valid new amount is required (must be positive)",
            });
        }

        // 4. Get current task state
        const task = await storage.getTask(taskId);
        if (!task) {
          return res.status(404).json({ message: "Task not found" });
        }

        const previousAmount = task.estimatedCost;

        // 5. Execute Storage
        const { task: updatedTask, log: budgetLog } =
          await storage.updateTaskBudget(
            taskId,
            safeAmount,
            safeReason,
            userId,
            userId,
          );

        // 6. Audit Logging (with fallback)
        try {
          await AuditService.logAction({
            userId: userId,
            action: "BUDGET_UPDATE",
            entityType: "Task",
            entityId: taskId.toString(),
            oldValue: { estimatedCost: previousAmount },
            newValue: { estimatedCost: safeAmount, reason: safeReason },
          });
        } catch (auditError) {
          console.warn("[Iron Dome] Audit log failed (non-fatal):", auditError);
        }

        // 7. SSE Broadcast (with fallback)
        try {
          if (updatedTask.projectId) {
            broadcastProjectEvent(updatedTask.projectId, "task:update", {
              id: taskId,
            });
          }
        } catch (sseError) {
          console.warn(
            "[Iron Dome] SSE broadcast failed (non-fatal):",
            sseError,
          );
        }

        res.json({ task: updatedTask, log: budgetLog });
      } catch (err) {
        console.error("[Iron Dome FAILURE] Budget Update:", err);
        res.status(500).json({
          message: "Failed to update task budget",
          error:
            process.env.NODE_ENV === "development" ? String(err) : undefined,
        });
      }
    },
  );

  // NEW: Get Budget Logs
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

  // NEW: Get Progress Updates History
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

  // Add error handler middleware at the end
  app.use(errorHandler);

  const httpServer = createServer(app);
  return httpServer;
}

