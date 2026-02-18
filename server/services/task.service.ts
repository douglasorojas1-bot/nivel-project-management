/**
 * Task Service
 * Encapsulates all business logic for task operations.
 * Routes call this service - the service does the work.
 */

import type { Task, InsertTask, User } from "@shared/schema";
import { insertTaskSchema } from "@shared/schema";
import { storage } from "../storage";
import { Gatekeeper } from "./gatekeeper";
import { NotFoundError, ValidationError, PermissionError, ConflictError } from "../errors";
import { AuditService } from "../lib/audit-service";
import { broadcastProjectEvent } from "../lib/sse";
import type { ServiceContext } from "../types";

/**
 * Task Status Enum for type safety
 */
export const TASK_STATUS = {
  SCHEDULED: "scheduled",
  ACTIVE: "active",
  COMPLETE: "complete",
  AT_RISK: "at-risk",
} as const;

export type TaskStatus = (typeof TASK_STATUS)[keyof typeof TASK_STATUS];

/**
 * Task Phase Enum
 */
export const TASK_PHASE = {
  PLANNING: "Planning",
  DEMOLITION: "Demolition",
  STRUCTURAL: "Structural",
  MEP: "MEP",
  FINISHES: "Finishes",
  OTHER: "Other",
} as const;

export type TaskPhase = (typeof TASK_PHASE)[keyof typeof TASK_PHASE];

/**
 * Input for creating a new task
 */
export interface CreateTaskInput {
  projectId: number;
  name: string;
  description?: string;
  startDate: Date | string;
  endDate: Date | string;
  estimatedCost?: string | number;
  actualCost?: string | number;
  progressPercent?: number;
  status?: TaskStatus;
  phase?: TaskPhase;
  contractor?: string;
  subcontractor?: string;
  dependencies?: string;
  statusOverride?: TaskStatus | null;
  assigneeId?: number | null;
}

/**
 * Input for updating a task
 */
export interface UpdateTaskInput {
  name?: string;
  description?: string;
  startDate?: Date | string;
  endDate?: Date | string;
  baselineStartDate?: Date | string | null;
  baselineEndDate?: Date | string | null;
  estimatedCost?: string | number;
  actualCost?: string | number;
  progressPercent?: number;
  status?: TaskStatus;
  phase?: TaskPhase;
  contractor?: string | null;
  subcontractor?: string | null;
  dependencies?: string | null;
  statusOverride?: TaskStatus | null;
  assigneeId?: number | null;
  expectedLastModifiedAt?: Date | string;
}

/**
 * Context for cost changes (for audit trails)
 */
export interface CostUpdateContext {
  estimatedCostReason?: string;
  actualCostReason?: string;
}

export class TaskService {
  /**
   * Get a single task by ID
   * 
   * @throws NotFoundError if task doesn't exist
   */
  static async getById(taskId: number): Promise<Task> {
    this.validateId(taskId, "Task ID");

    const task = await storage.getTask(taskId);
    if (!task) {
      throw new NotFoundError("Task", taskId);
    }

    return task;
  }

  /**
   * Get all tasks for a project
   */
  static async getByProject(projectId: number): Promise<Task[]> {
    this.validateId(projectId, "Project ID");
    return storage.getTasksByProject(projectId);
  }

  /**
   * Create a new task
   * The "Iron Dome" - bulletproof task creation
   */
  static async create(
    input: CreateTaskInput,
    context: ServiceContext
  ): Promise<Task> {
    // 1. Validate project ID
    this.validateId(input.projectId, "Project ID");

    // 2. Fetch parent project for timeline validation
    const project = await storage.getProject(input.projectId);
    if (!project) {
      throw new NotFoundError("Project", input.projectId);
    }
    const projectStatus = (project as any).status || "active";
    if (projectStatus !== "active") {
      throw new ValidationError("Cannot add tasks to a non-active project");
    }

    // 3. Sanitize and prepare task data
    const taskData = this.sanitizeCreateInput(input);

    // 4. Create the task
    const task = await storage.createTask(taskData);

    // 5. Audit logging (non-fatal)
    this.logAuditSafe(
      "TASK_CREATE",
      task.id.toString(),
      context.userId,
      undefined,
      task
    );

    // 6. SSE broadcast (non-fatal)
    this.broadcastSafe(input.projectId, "task:create", { id: task.id });

    return task;
  }

  /**
   * Create multiple tasks atomically.
   * All tasks are validated first; if any validation fails, nothing is written.
   * The database inserts are wrapped in a single transaction so a mid-batch
   * failure cannot leave partial data behind.
   */
  static async createBatch(
    inputs: CreateTaskInput[],
    context: ServiceContext,
  ): Promise<Task[]> {
    if (inputs.length === 0) return [];

    // All tasks in a batch must target the same project.
    const projectId = inputs[0].projectId;
    this.validateId(projectId, "Project ID");

    const project = await storage.getProject(projectId);
    if (!project) {
      throw new NotFoundError("Project", projectId);
    }
    const projectStatus = (project as any).status || "active";
    if (projectStatus !== "active") {
      throw new ValidationError("Cannot add tasks to a non-active project");
    }

    // Validate and sanitize every input before touching the database.
    const sanitizedTasks = inputs.map((input) => {
      this.validateId(input.projectId, "Project ID");
      if (input.projectId !== projectId) {
        throw new ValidationError(
          "All tasks in a batch must belong to the same project",
        );
      }
      return this.sanitizeCreateInput(input);
    });

    // Single atomic insert — if any row fails the whole batch rolls back.
    const createdTasks = await storage.createTasksBatch(sanitizedTasks);

    for (const task of createdTasks) {
      this.logAuditSafe("TASK_CREATE", task.id.toString(), context.userId, undefined, task);
      this.broadcastSafe(projectId, "task:create", { id: task.id });
    }

    return createdTasks;
  }

  /**
   * Update an existing task
   * The "Omni-Catcher" - handles all update scenarios
   */
  static async update(
    taskId: number,
    input: UpdateTaskInput,
    context: ServiceContext,
    costContext?: CostUpdateContext
  ): Promise<Task> {
    // 1. Validate task exists
    const existingTask = await this.getById(taskId);

    // 2. Authorization check
    this.checkUpdatePermission(existingTask, context);

    // 2.5 Optimistic concurrency check (if client provides expected timestamp)
    const expectedLastModifiedAt = this.parseExpectedLastModifiedAt(
      input.expectedLastModifiedAt
    );
    if (expectedLastModifiedAt) {
      const currentLastModifiedAt = existingTask.lastModifiedAt
        ? new Date(existingTask.lastModifiedAt)
        : null;
      if (
        !currentLastModifiedAt ||
        currentLastModifiedAt.getTime() !== expectedLastModifiedAt.getTime()
      ) {
        throw new ConflictError(
          "Task was modified by another user. Refresh and retry your change.",
          "STALE_TASK_VERSION",
          {
            taskId: existingTask.id,
            expectedLastModifiedAt: expectedLastModifiedAt.toISOString(),
            currentLastModifiedAt: currentLastModifiedAt?.toISOString() ?? null,
            currentTask: {
              id: existingTask.id,
              name: existingTask.name,
              status: existingTask.status,
              progressPercent: existingTask.progressPercent,
              estimatedCost: existingTask.estimatedCost,
              actualCost: existingTask.actualCost,
              startDate: existingTask.startDate,
              endDate: existingTask.endDate,
              lastModifiedAt: currentLastModifiedAt?.toISOString() ?? null,
              lastModifiedById: existingTask.lastModifiedById ?? null,
            },
          },
        );
      }
    }

    // 3. Sanitize update data
    const updateData = this.sanitizeUpdateInput(input, context);

    // 4. Apply business rules (auto-status based on progress)
    this.applyBusinessRules(updateData, existingTask);

    const existingProgress = Number(existingTask.progressPercent ?? 0);
    const nextProgress =
      updateData.progressPercent !== undefined
        ? Number(updateData.progressPercent)
        : existingProgress;
    const progressChanged =
      updateData.progressPercent !== undefined &&
      Math.abs(nextProgress - existingProgress) > 0.0001;

    const existingActualCost = parseFloat(String(existingTask.actualCost ?? "0"));
    const nextActualCost =
      input.actualCost !== undefined
        ? parseFloat(String(input.actualCost || "0"))
        : existingActualCost;
    const actualCostProvided = input.actualCost !== undefined;
    // Enforce "No Free Work" with practical UX:
    // - If progress changes and AC is provided, AC must be a valid non-negative number.
    // - If AC is not provided, task must already have recorded spend (> 0).
    if (progressChanged && actualCostProvided && (!Number.isFinite(nextActualCost) || nextActualCost < 0)) {
      throw new ValidationError(
        "Progress cannot change with an invalid Actual Cost value.",
      );
    }

    if (progressChanged && !actualCostProvided && existingActualCost <= 0) {
      throw new ValidationError(
        "Progress cannot change without recorded Actual Cost. Update Actual Cost first.",
      );
    }

    // 5. Validate date logic and project bounds (only when dates are being changed)
    const touchingDates = input.startDate !== undefined || input.endDate !== undefined;
    const effectiveStart = updateData.startDate
      ? new Date(updateData.startDate)
      : new Date(existingTask.startDate);
    const effectiveEnd = updateData.endDate
      ? new Date(updateData.endDate)
      : new Date(existingTask.endDate);

    if (touchingDates) {
      if (isNaN(effectiveStart.getTime()) || isNaN(effectiveEnd.getTime())) {
        throw new ValidationError("Invalid date format");
      }
      if (effectiveEnd < effectiveStart) {
        throw new ValidationError("End date cannot be before start date");
      }
    }

    // Baseline date ordering (merge with existing)
    const effectiveBaselineStart =
      updateData.baselineStartDate !== undefined
        ? updateData.baselineStartDate === null
          ? null
          : new Date(updateData.baselineStartDate)
        : existingTask.baselineStartDate
          ? new Date(existingTask.baselineStartDate)
          : null;

    const effectiveBaselineEnd =
      updateData.baselineEndDate !== undefined
        ? updateData.baselineEndDate === null
          ? null
          : new Date(updateData.baselineEndDate)
        : existingTask.baselineEndDate
          ? new Date(existingTask.baselineEndDate)
          : null;

    const touchingBaseline =
      input.baselineStartDate !== undefined || input.baselineEndDate !== undefined;

    if (touchingBaseline) {
      if (effectiveBaselineStart && isNaN(effectiveBaselineStart.getTime())) {
        throw new ValidationError("Invalid baseline start date format");
      }
      if (effectiveBaselineEnd && isNaN(effectiveBaselineEnd.getTime())) {
        throw new ValidationError("Invalid baseline end date format");
      }
      if (
        effectiveBaselineStart &&
        effectiveBaselineEnd &&
        effectiveBaselineEnd < effectiveBaselineStart
      ) {
        throw new ValidationError("Baseline end date cannot be before baseline start date");
      }
    }

    // Ensure project remains active when task dates are changed.
    // Date bounds are intentionally not constrained to project start/end so teams can
    // model negative float and out-of-window recovery plans.
    if (touchingDates) {
      const project = await storage.getProject(existingTask.projectId);
      if (!project) {
        throw new NotFoundError("Project", existingTask.projectId);
      }
      const projectStatus = (project as any).status || "active";
      if (projectStatus !== "active") {
        throw new ValidationError("Cannot modify tasks on a non-active project");
      }
    }

    // Baseline date ordering is validated above; baseline dates are intentionally
    // allowed outside project bounds to support deadline pressure and negative-float modeling.

    // 6. Execute update
    const updatedTask = await storage.updateTask(
      taskId,
      updateData,
      context.userName,
      context.userId ?? undefined,
      costContext
    );

    if (!updatedTask) {
      throw new NotFoundError("Task", taskId);
    }

    // 7. Audit logging (non-fatal)
    this.logAuditSafe(
      "TASK_UPDATE",
      taskId.toString(),
      context.userId,
      existingTask,
      updatedTask
    );

    // 8. SSE broadcast (non-fatal)
    this.broadcastSafe(existingTask.projectId, "task:update", {
      id: taskId,
      changes: Object.keys(input),
    });

    return updatedTask;
  }

  /**
   * Delete a task
   */
  static async delete(taskId: number, context: ServiceContext): Promise<void> {
    // 1. Validate task exists
    const task = await this.getById(taskId);

    // 2. Authorization check: admin bypass or same org as task's project
    const project = await storage.getProject(task.projectId);
    if (!project) {
      throw new NotFoundError("Project", task.projectId);
    }
    const isAdmin = context.role?.toString().toLowerCase() === "admin";
    const sameOrg = (project as any).organizationId === context.organizationId;
    if (!isAdmin && !sameOrg) {
      throw new Error("Insufficient permissions");
    }

    // 3. Execute deletion
    const success = await storage.deleteTask(taskId);
    if (!success) {
      throw new NotFoundError("Task", taskId);
    }

    // 4. Audit logging (non-fatal)
    this.logAuditSafe(
      "TASK_DELETE",
      taskId.toString(),
      context.userId,
      task,
      undefined
    );

    // 5. SSE broadcast (non-fatal)
    this.broadcastSafe(task.projectId, "task:delete", { id: taskId });
  }

  /**
   * Update task progress (convenience method)
   */
  static async updateProgress(
    taskId: number,
    progressPercent: number,
    actualCost: string | number | undefined,
    context: ServiceContext,
    notes?: string
  ): Promise<Task> {
    // Clamp progress to valid range
    const safeProgress = Math.max(0, Math.min(100, progressPercent));

    if (actualCost === undefined) {
      throw new ValidationError(
        "Actual Cost is required when updating progress.",
      );
    }

    // Create progress update record
    await storage.createProgressUpdate(
      {
        taskId,
        progressPercent: safeProgress,
        actualCost: String(actualCost || "0"),
        notes,
      },
      context.userId ?? undefined
    );

    // Update the task
    return this.update(
      taskId,
      {
        progressPercent: safeProgress,
        ...(actualCost !== undefined && { actualCost }),
      },
      context
    );
  }

  /**
   * Update task budget
   */
  static async updateBudget(
    taskId: number,
    newBudget: string,
    reason: string,
    context: ServiceContext
  ): Promise<{ task: Task; log: any }> {
    // Validate task exists
    await this.getById(taskId);

    // Update budget via storage (includes logging)
    return storage.updateTaskBudget(
      taskId,
      newBudget,
      reason,
      context.userId ?? undefined,
      context.userId ?? undefined
    );
  }

  /**
   * Update task costs (actualCost and/or estimatedCost)
   * The "Cost Controller" - dedicated method for cost updates
   * 
   * @throws NotFoundError if task doesn't exist
   * @throws PermissionError if user lacks access
   */
  static async updateCost(
    taskId: number,
    data: { actualCost?: string | number; estimatedCost?: string | number },
    context: ServiceContext
  ): Promise<Task> {
    // 1. Validate task ID
    this.validateId(taskId, "Task ID");

    // 2. Get existing task (throws NotFoundError if not found)
    const existingTask = await this.getById(taskId);

    // 3. Authorization check via Gatekeeper pattern
    this.checkUpdatePermission(existingTask, context);

    // 4. Sanitize cost inputs - Defense in Depth
    const updateData: Partial<InsertTask> = {};

    // Track modification
    if (context.userId) {
      (updateData as any).lastModifiedById = context.userId;
      (updateData as any).lastModifiedAt = new Date();
    }

    // Sanitize actualCost: handle NaN, null, undefined, empty string
    if (data.actualCost !== undefined) {
      const costValue = data.actualCost;
      const numericCost = typeof costValue === "number" ? costValue : parseFloat(String(costValue));
      // If NaN or invalid, default to "0"
      updateData.actualCost = isNaN(numericCost) ? "0" : String(costValue || "0");
    }

    // Sanitize estimatedCost: handle NaN, null, undefined, empty string
    if (data.estimatedCost !== undefined) {
      const costValue = data.estimatedCost;
      const numericCost = typeof costValue === "number" ? costValue : parseFloat(String(costValue));
      // If NaN or invalid, default to "0"
      updateData.estimatedCost = isNaN(numericCost) ? "0" : String(costValue || "0");
    }

    // 5. Execute update via storage
    const updatedTask = await storage.updateTask(
      taskId,
      updateData,
      context.userName,
      context.userId ?? undefined
    );

    if (!updatedTask) {
      throw new NotFoundError("Task", taskId);
    }

    // 6. Audit logging (non-fatal)
    this.logAuditSafe(
      "TASK_UPDATE",
      taskId.toString(),
      context.userId,
      existingTask,
      updatedTask
    );

    // 7. SSE broadcast (non-fatal)
    this.broadcastSafe(existingTask.projectId, "task:cost", {
      id: taskId,
      changes: Object.keys(data),
    });

    return updatedTask;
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
   * Sanitize create input - the "Iron Dome" safety layer
   */
  private static sanitizeCreateInput(input: CreateTaskInput): InsertTask {
    const parsedAssigneeId =
      input.assigneeId !== undefined && input.assigneeId !== null
        ? Number(input.assigneeId)
        : null;
    const normalizedAssigneeId =
      parsedAssigneeId !== null && Number.isFinite(parsedAssigneeId) && parsedAssigneeId > 0
        ? parsedAssigneeId
        : undefined;

    return {
      projectId: input.projectId,
      name: String(input.name || "Untitled Task"),
      description: String(input.description || ""),

      // Dates
      startDate: input.startDate
        ? new Date(input.startDate)
        : new Date(),
      endDate: input.endDate
        ? new Date(input.endDate)
        : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),

      // Costs (force to string)
      estimatedCost: String(input.estimatedCost || "0"),
      actualCost: String(input.actualCost || "0"),

      // Progress (clamp to 0-100)
      progressPercent: Math.max(
        0,
        Math.min(100, parseInt(String(input.progressPercent)) || 0)
      ),

      // Enums with validation
      status: this.isValidStatus(input.status) ? input.status : "scheduled",
      phase: this.isValidPhase(input.phase) ? input.phase : "Other",

      // Optional fields
      statusOverride:
        input.statusOverride !== undefined && input.statusOverride !== null
          ? input.statusOverride
          : undefined,
      dependencies: input.dependencies || null,
      contractor: input.contractor || null,
      subcontractor: input.subcontractor || null,
      assigneeId: normalizedAssigneeId,
    };
  }

  /**
   * Sanitize update input
   */
  private static sanitizeUpdateInput(
    input: UpdateTaskInput,
    context: ServiceContext
  ): Partial<InsertTask> {
    const updateData: Partial<InsertTask> = {};

    // Track modification
    if (context.userId) {
      (updateData as any).lastModifiedById = context.userId;
      (updateData as any).lastModifiedAt = new Date();
    }

    // Text fields
    if (input.name !== undefined) updateData.name = String(input.name);
    if (input.description !== undefined)
      updateData.description = String(input.description);

    // Enums
    if (input.status !== undefined && this.isValidStatus(input.status)) {
      updateData.status = input.status;
    }
    if (input.phase !== undefined && this.isValidPhase(input.phase)) {
      updateData.phase = input.phase;
    }
    if (input.statusOverride !== undefined) {
      updateData.statusOverride =
        input.statusOverride === null ? undefined : input.statusOverride;
    }

    // Optional text fields
    if (input.contractor !== undefined) {
      updateData.contractor = input.contractor ? String(input.contractor) : null;
    }
    if (input.subcontractor !== undefined) {
      updateData.subcontractor = input.subcontractor
        ? String(input.subcontractor)
        : null;
    }
    if (input.dependencies !== undefined) {
      updateData.dependencies = input.dependencies
        ? String(input.dependencies)
        : null;
    }

    if (input.assigneeId !== undefined) {
      const parsedAssigneeId =
        input.assigneeId !== null && input.assigneeId !== undefined
          ? Number(input.assigneeId)
          : undefined;
      updateData.assigneeId =
        parsedAssigneeId !== undefined &&
        Number.isFinite(parsedAssigneeId) &&
        parsedAssigneeId > 0
          ? parsedAssigneeId
          : undefined;
    }

    // Progress (clamp to 0-100)
    if (input.progressPercent !== undefined) {
      updateData.progressPercent = Math.max(
        0,
        Math.min(100, parseInt(String(input.progressPercent)) || 0)
      );
    }

    // Dates
    if (input.startDate !== undefined) {
      updateData.startDate = input.startDate ? new Date(input.startDate) : undefined;
    }
    if (input.endDate !== undefined) {
      updateData.endDate = input.endDate ? new Date(input.endDate) : undefined;
    }
    if (input.baselineStartDate !== undefined) {
      (updateData as any).baselineStartDate = input.baselineStartDate
        ? new Date(input.baselineStartDate)
        : null;
    }
    if (input.baselineEndDate !== undefined) {
      (updateData as any).baselineEndDate = input.baselineEndDate
        ? new Date(input.baselineEndDate)
        : null;
    }

    // Costs (force to string)
    if (input.estimatedCost !== undefined) {
      updateData.estimatedCost = String(input.estimatedCost || "0");
    }
    if (input.actualCost !== undefined) {
      updateData.actualCost = String(input.actualCost || "0");
    }

    return updateData;
  }

  /**
   * Apply business rules to update data
   */
  private static applyBusinessRules(
    updateData: Partial<InsertTask>,
    existingTask: Task
  ): void {
    // Auto-update status based on progress
    if (updateData.progressPercent !== undefined) {
      if (updateData.progressPercent >= 100) {
        updateData.status = "complete";
      } else if (
        updateData.progressPercent > 0 &&
        existingTask.status === "scheduled"
      ) {
        updateData.status = "active";
      }
    }
  }

  /**
   * Check if user can update this task
   */
  private static checkUpdatePermission(
    task: Task,
    context: ServiceContext
  ): void {
    const userId = context.userId ?? 0;

    // Check ownership (if task has owner)
    const taskOwnerId = (task as any).ownerId;
    if (taskOwnerId && taskOwnerId !== userId) {
      throw new PermissionError(
        "You do not have permission to edit this task."
      );
    }
  }

  /**
   * Validate status enum
   */
  private static isValidStatus(status: unknown): status is TaskStatus {
    return (
      typeof status === "string" &&
      Object.values(TASK_STATUS).includes(status as TaskStatus)
    );
  }

  /**
   * Validate phase enum
   */
  private static isValidPhase(phase: unknown): phase is TaskPhase {
    return (
      typeof phase === "string" &&
      Object.values(TASK_PHASE).includes(phase as TaskPhase)
    );
  }

  /**
   * Parse optimistic concurrency token from client payload
   */
  private static parseExpectedLastModifiedAt(value: unknown): Date | undefined {
    if (value === undefined || value === null || value === "") {
      return undefined;
    }

    const parsed = value instanceof Date ? value : new Date(String(value));
    if (isNaN(parsed.getTime())) {
      throw new ValidationError("Invalid expectedLastModifiedAt timestamp");
    }
    return parsed;
  }

  /**
   * Safe audit logging (non-fatal)
   */
  private static logAuditSafe(
    action: string,
    entityId: string,
    userId: number | null,
    oldValue?: unknown,
    newValue?: unknown
  ): void {
    try {
      if (action === "TASK_CREATE" && newValue) {
        AuditService.logTaskCreate(userId || 0, entityId, newValue as Task);
      } else if (action === "TASK_UPDATE" && oldValue && newValue) {
        AuditService.logTaskUpdate(
          userId || 0,
          entityId,
          oldValue as Task,
          newValue as Task
        );
      } else if (action === "TASK_DELETE" && oldValue) {
        AuditService.logAction({
          userId: userId || 0,
          action: "TASK_DELETE",
          entityType: "Task",
          entityId,
          oldValue: { name: (oldValue as Task).name },
        });
      }
    } catch (error) {
      console.warn("[TaskService] Audit log failed (non-fatal):", error);
    }
  }

  /**
   * Safe SSE broadcast (non-fatal)
   */
  private static broadcastSafe(
    projectId: number,
    event: string,
    data: unknown
  ): void {
    try {
      broadcastProjectEvent(projectId, event, data);
    } catch (error) {
      console.warn("[TaskService] SSE broadcast failed (non-fatal):", error);
    }
  }
}

// Export singleton instance
export const taskService = TaskService;

