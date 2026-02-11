import type { Express, Request, Response } from "express";
import { insertChatMessageSchema } from "@shared/schema";
import { storage } from "../storage";
import { validateRequiredId } from "../lib/safe-parsing";

interface ChatRouteDependencies {
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
  requireProjectManageAccess: (
    projectId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
  handleRouteError: (res: Response, error: unknown, message: string) => Response;
}

export function setupChatRoutes(app: Express, deps: ChatRouteDependencies): void {
  const { sameOrg, requireProjectManageAccess, handleRouteError } = deps;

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

      const messageData = { ...req.body, projectId };
      const validationResult = insertChatMessageSchema.safeParse(messageData);

      if (!validationResult.success) {
        console.warn(
          "Invalid chat message data submitted:",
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
}
