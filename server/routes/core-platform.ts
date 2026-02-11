import type { Express, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import {
  addSSEClient,
  removeSSEClient,
  getSSEStats,
} from "../lib/sse";
import { storage } from "../storage";
import { requirePermission } from "../lib/permission-middleware";
import { getRecentErrors } from "../lib/error-monitor";
import { ProjectService } from "../services";
import { asyncHandler } from "../middleware";

interface CorePlatformRouteDependencies {
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
  requireProjectManageAccess: (
    projectId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
  getServiceContext: (req: Request) => { context: any };
}

type ProjectListCacheEntry = {
  expiresAt: number;
  payload: unknown;
};

const PROJECT_LIST_CACHE_TTL_MS = Number(
  process.env.PROJECT_LIST_CACHE_TTL_MS || 15_000,
);
const PROJECT_LIST_CACHE_MAX_ENTRIES = Number(
  process.env.PROJECT_LIST_CACHE_MAX_ENTRIES || 200,
);
const PROJECT_LIST_RATE_LIMIT_WINDOW_MS = Number(
  process.env.PROJECT_LIST_RATE_LIMIT_WINDOW_MS || 60_000,
);
const PROJECT_LIST_RATE_LIMIT_MAX = Number(
  process.env.PROJECT_LIST_RATE_LIMIT_MAX || 120,
);
const MAX_SSE_CLIENTS_TOTAL = Number(process.env.MAX_SSE_CLIENTS_TOTAL || 400);
const MAX_SSE_CLIENTS_PER_PROJECT = Number(
  process.env.MAX_SSE_CLIENTS_PER_PROJECT || 100,
);

const projectListCache = new Map<string, ProjectListCacheEntry>();

const projectListLimiter = rateLimit({
  windowMs: PROJECT_LIST_RATE_LIMIT_WINDOW_MS,
  max: PROJECT_LIST_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many portfolio requests. Please retry shortly." },
});

const pruneProjectListCache = (now = Date.now()) => {
  for (const [key, entry] of projectListCache.entries()) {
    if (entry.expiresAt <= now) projectListCache.delete(key);
  }
  if (projectListCache.size <= PROJECT_LIST_CACHE_MAX_ENTRIES) return;
  const overflow = projectListCache.size - PROJECT_LIST_CACHE_MAX_ENTRIES;
  const keys = projectListCache.keys();
  for (let i = 0; i < overflow; i += 1) {
    const next = keys.next();
    if (next.done) break;
    projectListCache.delete(next.value);
  }
};

const normalizeBoundedIntParam = (
  value: unknown,
  min: number,
  max: number,
): number | undefined => {
  if (Array.isArray(value)) value = value[0];
  if (typeof value !== "string" || !value.trim()) return undefined;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return undefined;
  return parsed;
};

export function setupCorePlatformRoutes(
  app: Express,
  deps: CorePlatformRouteDependencies,
): void {
  const {
    sameOrg,
    requireProjectManageAccess,
    getServiceContext,
  } = deps;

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
      const sseStats = getSSEStats();
      const projectConnections = sseStats.detail[String(id)] || 0;
      if (sseStats.total >= MAX_SSE_CLIENTS_TOTAL) {
        return res.status(503).json({ message: "SSE capacity reached" });
      }
      if (projectConnections >= MAX_SSE_CLIENTS_PER_PROJECT) {
        return res
          .status(503)
          .json({ message: "SSE capacity reached for this project" });
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      (res as any).flushHeaders?.();

      addSSEClient(id, res);
      res.write("event: hello\n");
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

  app.get(
    "/api/projects",
    requirePermission("read"),
    projectListLimiter,
    asyncHandler(async (req: Request, res: Response) => {
      const limit = normalizeBoundedIntParam(req.query.limit, 1, 200) ?? 50;
      const offset = normalizeBoundedIntParam(req.query.offset, 0, 100000) ?? 0;
      const { context } = getServiceContext(req);
      const requesterId = Number((req.user as any)?.id ?? 0);
      const organizationId = Number((context as any)?.organizationId ?? 0);
      const cacheKey = `${organizationId}:${requesterId}:${limit}:${offset}`;
      const now = Date.now();

      pruneProjectListCache(now);
      const cached = projectListCache.get(cacheKey);
      if (cached && cached.expiresAt > now) {
        res.setHeader("X-Cache", "HIT");
        res.setHeader("X-Pagination-Limit", String(limit));
        res.setHeader("X-Pagination-Offset", String(offset));
        res.json(cached.payload);
        return;
      }

      const projects = await ProjectService.getPortfolioSummary(context, {
        limit,
        offset,
      });
      const ownerIds = await storage.getProjectOwnerIds(
        projects.map((project) => project.id),
      );
      const filteredProjects = projects.filter((project) => {
        const ownerId = ownerIds.get(project.id) ?? null;
        return ownerId === requesterId || ownerId === null;
      });
      projectListCache.set(cacheKey, {
        expiresAt: now + PROJECT_LIST_CACHE_TTL_MS,
        payload: filteredProjects,
      });
      pruneProjectListCache(now);
      res.setHeader("X-Cache", "MISS");
      res.setHeader("X-Pagination-Limit", String(limit));
      res.setHeader("X-Pagination-Offset", String(offset));
      res.json(filteredProjects);
    }),
  );
}
