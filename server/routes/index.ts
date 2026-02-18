import type { Express, Response, Request } from "express";
import { createServer, type Server } from "http";
import { storage } from "../storage";
import { errorHandler } from "../lib/validation-middleware";
import { setupAdvancedBaselineRoutes } from "../routes-baseline-advanced";
import { setupChangeOrderRoutes } from "./change-orders";
import { setupProjectRoutes } from "./projects";
import { setupProjectInsightsRoutes } from "./project-insights";
import { setupPdfExportRoutes } from "./pdf-exports";
import { setupReportRoutes } from "./reports";
import { setupScenarioRoutes } from "./scenarios";
import { setupSimulationRoutes } from "./simulation";
import { setupTaskFinanceRoutes } from "./task-finance";
import { setupTaskRoutes } from "./tasks";
import { setupTaskUpdateRoutes } from "./task-updates";
import { setupAuditRoutes } from "./audit";
import { setupChatRoutes } from "./chat";
import { setupCorePlatformRoutes } from "./core-platform";
import { setupUserAccountRoutes } from "./user-account";
import { getCurrentUser } from "../lib/permission-middleware";
import { ClientError } from "../lib/safe-parsing";

import { createServiceContext } from "../types";
import { sessionAuthMiddleware } from "../auth";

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

const PROJECT_OWNER_CACHE_TTL_MS = 5_000;
type ProjectOwnerCacheEntry = {
  expiresAt: number;
  ownerId: number | null;
};
const projectOwnerCache = new Map<number, ProjectOwnerCacheEntry>();

const getProjectOwnerId = async (projectId: number): Promise<number | null> => {
  const cached = projectOwnerCache.get(projectId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.ownerId;
  }

  const logs = await storage.getAuditLogs("Project", String(projectId));
  const ownershipLog = logs.find((log: any) => log.action === "PROJECT_OWNER_ASSIGN");
  let resolvedOwnerId: number | null = null;

  if (ownershipLog) {
    resolvedOwnerId = readOwnerIdFromAuditValue((ownershipLog as any).newValue);
  } else {
    const creationLog = logs.find((log: any) => log.action === "PROJECT_CREATE");
    if (creationLog && (creationLog as any).userId) {
      const ownerFromCreate = Number((creationLog as any).userId);
      resolvedOwnerId =
        Number.isFinite(ownerFromCreate) && ownerFromCreate > 0
          ? ownerFromCreate
          : null;
    }
  }

  projectOwnerCache.set(projectId, {
    expiresAt: Date.now() + PROJECT_OWNER_CACHE_TTL_MS,
    ownerId: resolvedOwnerId,
  });

  return resolvedOwnerId;
};

const canManageProject = async (projectId: number, req: Request): Promise<boolean> => {
  const requesterId = Number((req.user as any)?.id ?? 0);
  if (!Number.isFinite(requesterId) || requesterId <= 0) return false;
  const project = await storage.getProject(projectId);
  if (!project) return false;
  if (!sameOrg((project as any).organizationId, req)) return false;
  const ownerId = await getProjectOwnerId(projectId);
  if (ownerId === null) {
    return false;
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

export async function registerRoutes(app: Express): Promise<Server> {
  app.use("/api", sessionAuthMiddleware);
  setupCorePlatformRoutes(app, {
    sameOrg,
    requireProjectManageAccess,
    getServiceContext,
  });

  setupProjectRoutes(app, {
    getServiceContext,
    sameOrg,
    requireProjectManageAccess,
    getProjectOwnerId,
    canManageProject,
  });

  setupTaskRoutes(app, {
    getServiceContext,
    sameOrg,
    requireProjectManageAccess,
    requireTaskManageAccess,
  });

  setupChangeOrderRoutes(app, {
    getServiceContext,
    sameOrg,
    requireProjectManageAccess,
  });

  setupAuditRoutes(app, { sameOrg });

  setupTaskUpdateRoutes(app, {
    requireTaskManageAccess,
  });

  setupProjectInsightsRoutes(app, {
    sameOrg,
    requireProjectManageAccess,
    handleRouteError,
  });

  setupPdfExportRoutes(app);

  setupSimulationRoutes(app, {
    sameOrg,
  });

  // Setup advanced baseline routes
  setupAdvancedBaselineRoutes(app);

  setupUserAccountRoutes(app, {
    getServiceContext,
  });

  setupChatRoutes(app, {
    sameOrg,
    requireProjectManageAccess,
    handleRouteError,
  });

  setupScenarioRoutes(app, {
    sameOrg,
    requireTaskManageAccess,
    requireProjectManageAccess,
  });

  setupReportRoutes(app, { sameOrg });

  setupTaskFinanceRoutes(app, {
    sameOrg,
    requireTaskManageAccess,
    handleRouteError,
  });

  // Add error handler middleware at the end
  app.use(errorHandler);

  const httpServer = createServer(app);
  return httpServer;
}
