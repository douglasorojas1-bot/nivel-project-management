/**
 * Task Service
 * Encapsulates all business logic for task operations.
 * Routes call this service - the service does the work.
 */

import type { Task, InsertTask, User } from "@shared/schema";
import { insertTaskSchema } from "@shared/schema";
import { storage } from "../storage";
import { Gatekeeper } from "./gatekeeper";
import { NotFoundError, ValidationError, PermissionError } from "../errors";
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

    // 2. Sanitize and prepare task data
    const taskData = this.sanitizeCreateInput(input);

    // 3. Create the task
    const task = await storage.createTask(taskData);

    // 4. Audit logging (non-fatal)
    this.logAuditSafe(
      "TASK_CREATE",
      task.id.toString(),
      context.userId,
      undefined,
      task
    );

    // 5. SSE broadcast (non-fatal)
    this.broadcastSafe(input.projectId, "task:create", { id: task.id });

    return task;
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

    // 3. Sanitize update data
    const updateData = this.sanitizeUpdateInput(input, context);

    // 4. Apply business rules (auto-status based on progress)
    this.applyBusinessRules(updateData, existingTask);

    // 5. Execute update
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

    // 6. Audit logging (non-fatal)
    this.logAuditSafe(
      "TASK_UPDATE",
      taskId.toString(),
      context.userId,
      existingTask,
      updatedTask
    );

    // 7. SSE broadcast (non-fatal)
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

    // 2. Authorization check (need write permission)
    if (!Gatekeeper.canPerformAction(context as any, "delete")) {
      throw new PermissionError("Insufficient permissions to delete task");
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
    actualCost: string | undefined,
    context: ServiceContext,
    notes?: string
  ): Promise<Task> {
    // Clamp progress to valid range
    const safeProgress = Math.max(0, Math.min(100, progressPercent));

    // Create progress update record
    await storage.createProgressUpdate(
      {
        taskId,
        progressPercent: safeProgress,
        actualCost: actualCost || "0",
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
    const userRole = context.userRole;

    // System user and Admin bypass
    if (userId === 0 || userId === 1) return;

    // Check if user is admin or manager
    if (userRole === "Admin" || userRole === "Manager" || userRole === "admin") {
      return;
    }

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

