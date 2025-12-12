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

export interface ChangeOrderInsights {
  pendingTotal: number;
  pendingCount: number;
  approvedTotal: number;
  approvedCount: number;
  rejectedCount: number;
}

export interface ProjectFinancialSummary extends Project {
  currentApprovedBudget: number;
  changeOrderInsights: ChangeOrderInsights;
  plannedValue: number;
  earnedValue: number;
  actualCost: number;
  stats: ProjectPerformanceStats;
}

export interface ProjectPerformanceStats {
  scheduleVariance: number;
  costVariance: number;
  schedulePerformanceIndex: number;
  costPerformanceIndex: number;
  businessDayProgress: number;
  cashFlowVariance: number;
  metricsUpdatedAt: string;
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
   status?: string;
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
   * Get projects with financial insights for portfolio views
   */
  static async getPortfolioSummary(
    context?: ServiceContext,
  ): Promise<ProjectFinancialSummary[]> {
    // Batch fetch: Get all projects and all change orders in 2 queries
    const [projects, allChangeOrders] = await Promise.all([
      storage.getAllProjects(),
      storage.getAllChangeOrders(),
    ]);

    // Security: org-scope portfolio summaries unless Admin/System.
    const role = (context?.userRole ?? "").toString().toLowerCase();
    const privileged =
      !context || context.userId === 0 || context.userId === 1 || role === "admin";
    const scopedProjects = privileged
      ? projects
      : projects.filter((p) => (p as any).organizationId === context.organizationId);

    const scopedProjectIds = new Set(scopedProjects.map((p) => p.id));
    const scopedChangeOrders = privileged
      ? allChangeOrders
      : allChangeOrders.filter((co) => scopedProjectIds.has((co as any).projectId));

    const tasksByProject = await this.buildTasksIndex(scopedProjects);

    // Create a Map to group change orders by projectId for O(1) lookup
    const changeOrdersByProject = new Map<number, ChangeOrder[]>();
    for (const order of scopedChangeOrders) {
      const projectId = order.projectId;
      if (!changeOrdersByProject.has(projectId)) {
        changeOrdersByProject.set(projectId, []);
      }
      changeOrdersByProject.get(projectId)!.push(order);
    }

    // Iterate through projects and look up their change orders from the map
    return scopedProjects.map((project) => {
      const changeOrders = changeOrdersByProject.get(project.id) || [];
      const changeOrderInsights =
        this.buildChangeOrderInsights(changeOrders);
      const currentApprovedBudget =
        this.resolveProjectBudgetValue(project) +
        changeOrderInsights.approvedTotal;
      const metrics = this.calculateBusinessDayMetrics(
        tasksByProject.get(project.id) || []
      );

      return {
        ...project,
        currentApprovedBudget,
        changeOrderInsights,
        plannedValue: metrics.plannedValue,
        earnedValue: metrics.earnedValue,
        actualCost: metrics.actualCost,
        stats: {
          scheduleVariance: metrics.scheduleVariance,
          costVariance: metrics.costVariance,
          schedulePerformanceIndex: metrics.schedulePerformanceIndex,
          costPerformanceIndex: metrics.costPerformanceIndex,
          businessDayProgress: metrics.businessDayProgress,
          cashFlowVariance: metrics.cashFlowVariance,
          metricsUpdatedAt: metrics.metricsUpdatedAt,
        },
      };
    });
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
    const effectiveStart = updateData.startDate
      ? new Date(updateData.startDate)
      : new Date(existingProject.startDate);
    const effectiveEnd = updateData.endDate
      ? new Date(updateData.endDate)
      : new Date(existingProject.endDate);

    if (isNaN(effectiveStart.getTime()) || isNaN(effectiveEnd.getTime())) {
      throw new ValidationError("Invalid date format");
    }
    if (effectiveEnd < effectiveStart) {
      throw new ValidationError("End date cannot be before start date");
    }

    this.validateDateRange(effectiveStart, effectiveEnd);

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
      status: "active",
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

    if (input.status !== undefined) {
      const normalized = String(input.status).toLowerCase();
      if (["active", "completed", "archived"].includes(normalized)) {
        updateData.status = normalized as any;
      }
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

  /**
   * Resolve base project budget before change orders
   */
  private static resolveProjectBudgetValue(project: Project): number {
    if (!project) return 0;
    if (project.totalBudget !== undefined && project.totalBudget !== null) {
      return this.parseMoneyToNumber(project.totalBudget);
    }
    if ((project as any).budget !== undefined && (project as any).budget !== null) {
      return this.parseMoneyToNumber((project as any).budget);
    }
    return 0;
  }

  /**
   * Build task lookup for portfolio summaries
   */
  private static async buildTasksIndex(
    projects: Project[]
  ): Promise<Map<number, Task[]>> {
    const entries = await Promise.all(
      projects.map(async (project) => {
        const projectTasks = await storage.getTasksByProject(project.id);
        return [project.id, projectTasks] as const;
      })
    );
    return new Map(entries);
  }

  /**
   * Calculate financial metrics using Standard 5-Day (business day) logic
   */
  private static calculateBusinessDayMetrics(tasks: Task[]) {
    if (!tasks || tasks.length === 0) {
      const metricsUpdatedAt = new Date().toISOString();
      return {
        plannedValue: 0,
        earnedValue: 0,
        actualCost: 0,
        scheduleVariance: 0,
        costVariance: 0,
        schedulePerformanceIndex: 1,
        costPerformanceIndex: 1,
        businessDayProgress: 0,
        cashFlowVariance: 0,
        metricsUpdatedAt,
      };
    }

    const now = new Date();
    let plannedValue = 0;
    let earnedValue = 0;
    let actualCost = 0;
    let earliestStart: Date | null = null;
    let latestEnd: Date | null = null;

    const roundCurrency = (value: number) =>
      Math.round(value * 100) / 100;

    for (const task of tasks) {
      const estimatedCost = this.parseMoneyToNumber(task.estimatedCost);
      const actualCostValue = this.parseMoneyToNumber(task.actualCost);
      const progress =
        typeof task.progressPercent === "number"
          ? task.progressPercent / 100
          : 0;

      const startDate = this.toDate(task.startDate);
      const endDate = this.toDate(task.endDate);

      if (startDate && (!earliestStart || startDate < earliestStart)) {
        earliestStart = startDate;
      }
      if (endDate && (!latestEnd || endDate > latestEnd)) {
        latestEnd = endDate;
      }

      if (startDate && endDate && endDate > startDate) {
        const timeProgress = this.calculateBusinessDayProgress(
          startDate,
          endDate,
          now
        );
        plannedValue += estimatedCost * timeProgress;
      } else if (endDate && now >= endDate) {
        plannedValue += estimatedCost;
      }

      earnedValue += estimatedCost * progress;
      actualCost += actualCostValue;
    }

    plannedValue = roundCurrency(Math.max(plannedValue, 0));
    earnedValue = roundCurrency(Math.max(earnedValue, 0));
    actualCost = roundCurrency(Math.max(actualCost, 0));

    const scheduleVariance = Math.round(earnedValue - plannedValue);
    const costVariance = Math.round(earnedValue - actualCost);
    const schedulePerformanceIndex =
      plannedValue > 0 ? earnedValue / plannedValue : 1;
    const costPerformanceIndex =
      actualCost > 0 ? earnedValue / actualCost : 1;
    const businessDayProgress =
      earliestStart && latestEnd
        ? Math.round(
            this.calculateBusinessDayProgress(
              earliestStart,
              latestEnd,
              now
            ) *
              1000
          ) / 10
        : 0;
    const metricsUpdatedAt = now.toISOString();

    return {
      plannedValue,
      earnedValue,
      actualCost,
      scheduleVariance,
      costVariance,
      schedulePerformanceIndex:
        Math.round(schedulePerformanceIndex * 1000) / 1000,
      costPerformanceIndex:
        Math.round(costPerformanceIndex * 1000) / 1000,
      businessDayProgress,
      cashFlowVariance: Math.round(earnedValue - actualCost),
      metricsUpdatedAt,
    };
  }

  private static toDate(
    value: Date | string | null | undefined
  ): Date | null {
    if (!value) return null;
    if (value instanceof Date) return value;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  private static calculateBusinessDayProgress(
    startDate: Date,
    endDate: Date,
    referenceDate: Date
  ): number {
    const normalizedStart = this.normalizeToUtcDay(startDate);
    const normalizedEnd = this.normalizeToUtcDay(endDate);

    if (normalizedEnd <= normalizedStart) {
      return referenceDate >= normalizedEnd ? 1 : 0;
    }

    const totalBusinessDays = this.countBusinessDays(
      normalizedStart,
      normalizedEnd
    );
    if (totalBusinessDays === 0) {
      return referenceDate >= normalizedEnd ? 1 : 0;
    }

    const normalizedReference = this.normalizeToUtcDay(referenceDate);
    if (normalizedReference <= normalizedStart) return 0;
    if (normalizedReference >= normalizedEnd) return 1;

    const elapsedBusinessDays = this.countBusinessDays(
      normalizedStart,
      this.addUtcDays(normalizedReference, -1)
    );

    return Math.min(
      1,
      Math.max(0, elapsedBusinessDays / totalBusinessDays)
    );
  }

  private static normalizeToUtcDay(date: Date): Date {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
    );
  }

  private static addUtcDays(date: Date, days: number): Date {
    const clone = new Date(date.getTime());
    clone.setUTCDate(clone.getUTCDate() + days);
    return clone;
  }

  private static countBusinessDays(start: Date, end: Date): number {
    if (end < start) return 0;
    let count = 0;
    const current = new Date(start.getTime());
    while (current <= end) {
      if (this.isBusinessDay(current)) {
        count += 1;
      }
      current.setUTCDate(current.getUTCDate() + 1);
    }
    return count;
  }

  private static isBusinessDay(date: Date): boolean {
    const day = date.getUTCDay();
    return day !== 0 && day !== 6;
  }

  /**
   * Convert money string/number to numeric value
   */
  private static parseMoneyToNumber(value: unknown): number {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string") {
      const normalized = value.replace(/[$,]/g, "").trim();
      if (normalized === "") return 0;
      const parsed = Number(normalized);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  }

  /**
   * Build change order insight summary
   */
  private static buildChangeOrderInsights(
    orders: ChangeOrder[]
  ): ChangeOrderInsights {
    if (!orders || orders.length === 0) {
      return {
        pendingTotal: 0,
        pendingCount: 0,
        approvedTotal: 0,
        approvedCount: 0,
        rejectedCount: 0,
      };
    }

    return orders.reduce<ChangeOrderInsights>(
      (acc, order) => {
        const amount = this.parseMoneyToNumber(order.amount);
        const normalizedStatus = (order.status ?? "pending")
          .toString()
          .toLowerCase();
        const normalizedType = (order.type ?? "scope")
          .toString()
          .toLowerCase();
        const netAmount = normalizedType === "credit" ? -amount : amount;

        if (normalizedStatus === "approved") {
          acc.approvedTotal += netAmount;
          acc.approvedCount += 1;
        } else if (normalizedStatus === "rejected") {
          acc.rejectedCount += 1;
        } else {
          acc.pendingTotal += netAmount;
          acc.pendingCount += 1;
        }

        return acc;
      },
      {
        pendingTotal: 0,
        pendingCount: 0,
        approvedTotal: 0,
        approvedCount: 0,
        rejectedCount: 0,
      }
    );
  }
}

// Export singleton instance
export const projectService = ProjectService;

