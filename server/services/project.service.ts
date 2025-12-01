/**
 * Project Service
 * Encapsulates all business logic for project operations.
 */

import type { Project, InsertProject, Task, ChangeOrder } from "@shared/schema";
import { insertProjectSchema } from "@shared/schema";
import { storage } from "../storage";
import { Gatekeeper } from "./gatekeeper";
import { NotFoundError, ValidationError, PermissionError, BusinessError } from "../errors";
import { AuditService } from "../lib/audit-service";
import type { ServiceContext } from "../types";

/**
 * Dashboard data structure
 */
export interface ProjectDashboard {
  project: Project;
  tasks: Task[];
  changeOrders: ChangeOrder[];
}

/**
 * Input for creating a new project
 */
export interface CreateProjectInput {
  name: string;
  description: string;
  location: string;
  startDate: Date | string;
  endDate: Date | string;
  totalBudget: string | number;
}

/**
 * Input for updating a project
 */
export interface UpdateProjectInput {
  name?: string;
  description?: string;
  location?: string;
  startDate?: Date | string;
  endDate?: Date | string;
  totalBudget?: string | number;
}

export class ProjectService {
  /**
   * Get a single project by ID
   * 
   * When context is provided, validates organization access (IDOR protection).
   * 
   * @param projectId - The project ID to fetch
   * @param context - Optional service context for authorization checks
   * @throws NotFoundError if project doesn't exist
   * @throws PermissionError if user doesn't have access to the project's organization
   */
  static async getById(projectId: number, context?: ServiceContext): Promise<Project> {
    this.validateId(projectId, "Project ID");

    const project = await storage.getProject(projectId);
    if (!project) {
      throw new NotFoundError("Project", projectId);
    }

    // Security: Validate organization access if context is provided
    if (context) {
      this.validateOrganizationAccess(context, project.organizationId);
    }

    return project;
  }

  /**
   * Get all projects
   */
  static async getAll(): Promise<Project[]> {
    return storage.getAllProjects();
  }

  /**
   * Get project dashboard with all associated data
   * 
   * @throws NotFoundError if project doesn't exist
   */
  static async getDashboard(projectId: number): Promise<ProjectDashboard> {
    this.validateId(projectId, "Project ID");

    const dashboard = await storage.getProjectDashboard(projectId);
    if (!dashboard) {
      throw new NotFoundError("Project", projectId);
    }

    return dashboard;
  }

  /**
   * Create a new project
   */
  static async create(
    input: CreateProjectInput,
    context: ServiceContext
  ): Promise<Project> {
    // 1. Validate input
    const projectData = this.sanitizeCreateInput(input);

    // 2. Validate date range
    this.validateDateRange(projectData.startDate, projectData.endDate);

    // 3. Create the project
    const project = await storage.createProject(
      projectData,
      context.organizationId
    );

    // 4. Audit logging
    this.logAuditSafe("PROJECT_CREATE", project.id.toString(), context.userId, {
      name: project.name,
      budget: project.totalBudget,
    });

    return project;
  }

  /**
   * Update an existing project
   * 
   * @throws NotFoundError if project doesn't exist
   * @throws PermissionError if user doesn't have access
   */
  static async update(
    projectId: number,
    input: UpdateProjectInput,
    context: ServiceContext
  ): Promise<Project> {
    // 1. Get existing project WITH authorization check
    const existingProject = await this.getById(projectId, context);

    // 2. Prepare update data
    const updateData = this.sanitizeUpdateInput(input);

    // 3. Validate date range if dates are being updated
    const newStartDate = updateData.startDate || existingProject.startDate;
    const newEndDate = updateData.endDate || existingProject.endDate;
    this.validateDateRange(newStartDate, newEndDate);

    // 4. Execute update (pass userId for audit trail)
    const updatedProject = await storage.updateProject(
      projectId,
      updateData,
      context.userId ?? undefined
    );
    if (!updatedProject) {
      throw new NotFoundError("Project", projectId);
    }

    // 5. Audit logging
    AuditService.logProjectUpdate(
      context.userId || 0,
      projectId.toString(),
      existingProject,
      updatedProject
    );

    return updatedProject;
  }

  /**
   * Delete a project and all associated data
   * 
   * @throws NotFoundError if project doesn't exist
   * @throws PermissionError if user doesn't have access
   */
  static async delete(projectId: number, context: ServiceContext): Promise<void> {
    // 1. Get project for audit WITH authorization check
    const project = await this.getById(projectId, context);

    // 2. Execute deletion (cascades to tasks, change orders, etc.)
    const success = await storage.deleteProject(projectId);
    if (!success) {
      throw new BusinessError(
        "Failed to delete project. Please try again.",
        "DELETE_FAILED"
      );
    }

    // 3. Audit logging
    this.logAuditSafe("PROJECT_DELETE", projectId.toString(), context.userId, {
      name: project.name,
      budget: project.totalBudget,
    });
  }

  /**
   * Get project summary statistics
   */
  static async getStatistics(projectId: number): Promise<{
    taskCount: number;
    completedTasks: number;
    activeTasks: number;
    atRiskTasks: number;
    totalEstimatedCost: number;
    totalActualCost: number;
    overallProgress: number;
    budgetVariance: number;
  }> {
    const tasks = await storage.getTasksByProject(projectId);

    const taskCount = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === "complete").length;
    const activeTasks = tasks.filter((t) => t.status === "active").length;
    const atRiskTasks = tasks.filter((t) => t.status === "at-risk").length;

    const totalEstimatedCost = tasks.reduce(
      (sum, t) => sum + parseFloat(t.estimatedCost || "0"),
      0
    );
    const totalActualCost = tasks.reduce(
      (sum, t) => sum + parseFloat(t.actualCost || "0"),
      0
    );

    const overallProgress =
      taskCount > 0
        ? tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / taskCount
        : 0;

    const budgetVariance = totalEstimatedCost - totalActualCost;

    return {
      taskCount,
      completedTasks,
      activeTasks,
      atRiskTasks,
      totalEstimatedCost,
      totalActualCost,
      overallProgress: Math.round(overallProgress),
      budgetVariance,
    };
  }

  // =========================================================================
  // Private Helper Methods
  // =========================================================================

  /**
   * Validate ID is a positive integer
   */
  private static validateId(id: number, fieldName: string): void {
    if (isNaN(id) || id <= 0) {
      throw new ValidationError(`Invalid ${fieldName}`);
    }
  }

  /**
   * Validate organization access (IDOR protection)
   * 
   * The "Velvet Rope" - ensures user can only access projects
   * in their own organization (unless System/Admin).
   * 
   * @throws PermissionError if user doesn't have access
   */
  private static validateOrganizationAccess(
    context: ServiceContext,
    projectOrganizationId: number
  ): void {
    const userId = context.userId ?? 0;

    // System user (0) and Admin user (1) bypass all checks
    if (userId === 0 || userId === 1) return;

    // Check if user's organization matches the project's organization
    if (context.organizationId !== projectOrganizationId) {
      throw new PermissionError(
        "You do not have access to this project.",
        { requiredPermission: "organization_access" }
      );
    }
  }

  /**
   * Validate date range
   */
  private static validateDateRange(
    startDate: Date | string,
    endDate: Date | string
  ): void {
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new ValidationError("Invalid date format");
    }

    if (end <= start) {
      throw new ValidationError("End date must be after start date");
    }
  }

  /**
   * Sanitize create input
   */
  private static sanitizeCreateInput(input: CreateProjectInput): InsertProject {
    return {
      name: String(input.name || "").trim(),
      description: String(input.description || "").trim(),
      location: String(input.location || "").trim(),
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      totalBudget: String(input.totalBudget || "0"),
    };
  }

  /**
   * Sanitize update input
   */
  private static sanitizeUpdateInput(
    input: UpdateProjectInput
  ): Partial<InsertProject> {
    const updateData: Partial<InsertProject> = {};

    if (input.name !== undefined) {
      updateData.name = String(input.name).trim();
    }
    if (input.description !== undefined) {
      updateData.description = String(input.description).trim();
    }
    if (input.location !== undefined) {
      updateData.location = String(input.location).trim();
    }
    if (input.startDate !== undefined) {
      updateData.startDate = new Date(input.startDate);
    }
    if (input.endDate !== undefined) {
      updateData.endDate = new Date(input.endDate);
    }
    if (input.totalBudget !== undefined) {
      updateData.totalBudget = String(input.totalBudget);
    }

    return updateData;
  }

  /**
   * Safe audit logging (non-fatal)
   */
  private static logAuditSafe(
    action: string,
    entityId: string,
    userId: number | null,
    data?: unknown
  ): void {
    try {
      AuditService.logAction({
        userId: userId || 0,
        action,
        entityType: "Project",
        entityId,
        ...(action.includes("DELETE")
          ? { oldValue: data }
          : { newValue: data }),
      });
    } catch (error) {
      console.warn("[ProjectService] Audit log failed (non-fatal):", error);
    }
  }
}

// Export singleton instance
export const projectService = ProjectService;

