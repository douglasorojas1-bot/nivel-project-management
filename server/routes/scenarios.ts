import type { Express, Request, Response } from "express";
import { storage } from "../storage";

interface ScenarioRouteDependencies {
  sameOrg: (orgId: number | null | undefined, req: Request) => boolean;
  requireTaskManageAccess: (
    taskId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
  requireProjectManageAccess: (
    projectId: number,
    req: Request,
    res: Response,
  ) => Promise<boolean>;
}

export function setupScenarioRoutes(
  app: Express,
  deps: ScenarioRouteDependencies,
): void {
  const { sameOrg, requireTaskManageAccess, requireProjectManageAccess } = deps;

  app.get("/api/tasks/:taskId/scenarios", async (req, res) => {
    try {
      const taskId = parseInt(req.params.taskId, 10);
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

  app.post("/api/tasks/:taskId/scenarios", async (req, res) => {
    try {
      const taskId = parseInt(req.params.taskId, 10);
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

  app.delete("/api/scenarios/:id", async (req, res) => {
    try {
      const scenarioId = parseInt(req.params.id, 10);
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
}
