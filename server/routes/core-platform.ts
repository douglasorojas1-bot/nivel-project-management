import type { Express, Request, Response } from "express";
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
  getProjectOwnerId: (projectId: number) => Promise<number | null>;
}

export function setupCorePlatformRoutes(
  app: Express,
  deps: CorePlatformRouteDependencies,
): void {
  const {
    sameOrg,
    requireProjectManageAccess,
    getServiceContext,
    getProjectOwnerId,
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
      ).filter(
        (project): project is NonNullable<typeof project> => project !== null,
      );
      res.json(filteredProjects);
    }),
  );
}
