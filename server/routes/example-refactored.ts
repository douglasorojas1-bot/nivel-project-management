/**
 * EXAMPLE: Refactored Thin Routes Using Service Layer
 * 
 * This file demonstrates how to refactor "fat routes" into "thin routes"
 * using the new Service Layer Architecture.
 * 
 * BEFORE (Fat Route):
 * - Validation logic inline
 * - Business logic inline
 * - Audit logging inline
 * - SSE broadcasting inline
 * - Error handling scattered
 * 
 * AFTER (Thin Route):
 * - HTTP handling only
 * - Delegates to services
 * - Uses async wrapper
 * - Centralized error handling
 */

import type { Router, Request, Response } from "express";
import { TaskService, ProjectService, ChangeOrderService } from "../services";
import { asyncHandler } from "../middleware";
import { createServiceContext } from "../types";
import { validateRequiredId } from "../lib/safe-parsing";
import { requirePermission, getCurrentUser } from "../lib/permission-middleware";
import { createValidationMiddleware } from "../lib/validation-middleware";
import { insertTaskSchema, insertProjectSchema } from "@shared/schema";

/**
 * Example of how to set up task routes with the service layer
 */
export function setupTaskRoutesExample(router: Router): void {
  
  // ===================================================================
  // GET /api/projects/:projectId/tasks
  // THIN: Just extracts params and delegates to service
  // ===================================================================
  router.get(
    "/api/projects/:projectId/tasks",
    asyncHandler(async (req: Request, res: Response) => {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const tasks = await TaskService.getByProject(projectId);
      res.json(tasks);
    })
  );

  // ===================================================================
  // POST /api/projects/:projectId/tasks
  // THIN: Validates, extracts, and delegates
  // ===================================================================
  router.post(
    "/api/projects/:projectId/tasks",
    asyncHandler(async (req: Request, res: Response) => {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: 1, // From user context in production
      });

      // Service handles all business logic, validation, audit, SSE
      const task = await TaskService.create(
        { ...req.body, projectId },
        context
      );

      res.status(201).json(task);
    })
  );

  // ===================================================================
  // PATCH /api/tasks/:taskId
  // THIN: The "Iron Dome" is now inside TaskService
  // ===================================================================
  router.patch(
    "/api/tasks/:taskId",
    asyncHandler(async (req: Request, res: Response) => {
      const taskId = validateRequiredId(req.params.taskId, "Task ID");
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: 1,
      });

      // Service handles all business logic, including:
      // - Iron Dome sanitization
      // - Auto-status updates based on progress
      // - Audit logging
      // - SSE broadcasting
      const task = await TaskService.update(taskId, req.body, context);

      res.json(task);
    })
  );

  // ===================================================================
  // DELETE /api/tasks/:taskId
  // ===================================================================
  router.delete(
    "/api/tasks/:taskId",
    requirePermission("delete"),
    asyncHandler(async (req: Request, res: Response) => {
      const taskId = validateRequiredId(req.params.taskId, "Task ID");
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: 1,
      });

      await TaskService.delete(taskId, context);

      res.json({ success: true, message: "Task deleted" });
    })
  );

  // ===================================================================
  // PATCH /api/tasks/:taskId/progress
  // Convenience endpoint for progress updates
  // ===================================================================
  router.patch(
    "/api/tasks/:taskId/progress",
    asyncHandler(async (req: Request, res: Response) => {
      const taskId = validateRequiredId(req.params.taskId, "Task ID");
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: 1,
      });

      const { progressPercent, actualCost, notes } = req.body;

      const task = await TaskService.updateProgress(
        taskId,
        progressPercent,
        actualCost,
        context,
        notes
      );

      res.json(task);
    })
  );
}

/**
 * Example of how to set up project routes with the service layer
 */
export function setupProjectRoutesExample(router: Router): void {
  
  // ===================================================================
  // GET /api/projects
  // ===================================================================
  router.get(
    "/api/projects",
    asyncHandler(async (_req: Request, res: Response) => {
      const projects = await ProjectService.getAll();
      res.json(projects);
    })
  );

  // ===================================================================
  // GET /api/projects/:id
  // ===================================================================
  router.get(
    "/api/projects/:id",
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Project ID");
      const project = await ProjectService.getById(id);
      res.json(project);
    })
  );

  // ===================================================================
  // GET /api/projects/:id/dashboard
  // ===================================================================
  router.get(
    "/api/projects/:id/dashboard",
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Project ID");
      const dashboard = await ProjectService.getDashboard(id);
      res.json(dashboard);
    })
  );

  // ===================================================================
  // POST /api/projects
  // ===================================================================
  router.post(
    "/api/projects",
    requirePermission("write"),
    createValidationMiddleware(insertProjectSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: 1,
      });

      const project = await ProjectService.create(req.body, context);

      res.status(201).json(project);
    })
  );

  // ===================================================================
  // PATCH /api/projects/:id
  // ===================================================================
  router.patch(
    "/api/projects/:id",
    requirePermission("write"),
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Project ID");
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: 1,
      });

      const project = await ProjectService.update(id, req.body, context);

      res.json(project);
    })
  );

  // ===================================================================
  // DELETE /api/projects/:id
  // ===================================================================
  router.delete(
    "/api/projects/:id",
    requirePermission("write"),
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Project ID");
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: 1,
      });

      await ProjectService.delete(id, context);

      res.json({ success: true, message: "Project deleted", projectId: id });
    })
  );
}

/**
 * Example of how to set up change order routes with the service layer
 */
export function setupChangeOrderRoutesExample(router: Router): void {
  
  // ===================================================================
  // GET /api/projects/:projectId/change-orders
  // ===================================================================
  router.get(
    "/api/projects/:projectId/change-orders",
    asyncHandler(async (req: Request, res: Response) => {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const changeOrders = await ChangeOrderService.getByProject(projectId);
      res.json(changeOrders);
    })
  );

  // ===================================================================
  // POST /api/projects/:projectId/change-orders
  // ===================================================================
  router.post(
    "/api/projects/:projectId/change-orders",
    requirePermission("write"),
    asyncHandler(async (req: Request, res: Response) => {
      const projectId = validateRequiredId(req.params.projectId, "Project ID");
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: 1,
      });

      const changeOrder = await ChangeOrderService.create(
        { ...req.body, projectId },
        context
      );

      res.status(201).json(changeOrder);
    })
  );

  // ===================================================================
  // POST /api/change-orders/:id/approve
  // ===================================================================
  router.post(
    "/api/change-orders/:id/approve",
    requirePermission("write"),
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Change Order ID");
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: 1,
      });

      const changeOrder = await ChangeOrderService.approve(id, context);

      res.json(changeOrder);
    })
  );

  // ===================================================================
  // POST /api/change-orders/:id/reject
  // ===================================================================
  router.post(
    "/api/change-orders/:id/reject",
    requirePermission("write"),
    asyncHandler(async (req: Request, res: Response) => {
      const id = validateRequiredId(req.params.id, "Change Order ID");
      const user = getCurrentUser(req);
      const context = createServiceContext({
        id: user.id,
        name: user.name,
        role: user.role,
        organizationId: 1,
      });

      const changeOrder = await ChangeOrderService.reject(id, context);

      res.json(changeOrder);
    })
  );
}

