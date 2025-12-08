/**
 * Change Order Service
 * Encapsulates all business logic for change order operations.
 */

import type { ChangeOrder, InsertChangeOrder } from "@shared/schema";
import { storage } from "../storage";
import { Gatekeeper } from "./gatekeeper";
import { NotFoundError, ValidationError, PermissionError, BusinessError } from "../errors";
import { AuditService } from "../lib/audit-service";
import { broadcastProjectEvent } from "../lib/sse";
import type { ServiceContext } from "../types";

/**
 * Change Order Status Enum
 */
export const CO_STATUS = {
  DRAFT: "draft",
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
} as const;

export type ChangeOrderStatus = (typeof CO_STATUS)[keyof typeof CO_STATUS];

/**
 * Change Order Type Enum
 */
export const CO_TYPE = {
  SCOPE: "scope",
  ALLOWANCE: "allowance",
  CREDIT: "credit",
  CONTINGENCY: "contingency",
} as const;

export type ChangeOrderType = (typeof CO_TYPE)[keyof typeof CO_TYPE];

/**
 * Risk Level Enum
 */
export const RISK_LEVEL = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
} as const;

export type RiskLevel = (typeof RISK_LEVEL)[keyof typeof RISK_LEVEL];

/**
 * Input for creating a change order
 */
export interface CreateChangeOrderInput {
  projectId: number;
  taskId?: number;
  title: string;
  reference?: string;
  status?: ChangeOrderStatus;
  type?: ChangeOrderType;
  amount: string | number;
  submittedDate?: Date | string;
  decisionDate?: Date | string;
  requestedBy?: string;
  riskLevel?: RiskLevel;
  scheduleImpactDays?: number;
  description?: string;
}

/**
 * Input for updating a change order
 */
export interface UpdateChangeOrderInput {
  taskId?: number | null;
  title?: string;
  reference?: string | null;
  status?: ChangeOrderStatus;
  type?: ChangeOrderType;
  amount?: string | number;
  submittedDate?: Date | string;
  decisionDate?: Date | string | null;
  requestedBy?: string | null;
  riskLevel?: RiskLevel;
  scheduleImpactDays?: number;
  description?: string | null;
}

export class ChangeOrderService {
  /**
   * Get a single change order by ID
   * 
   * @throws NotFoundError if change order doesn't exist
   */
  static async getById(changeOrderId: number): Promise<ChangeOrder> {
    this.validateId(changeOrderId, "Change Order ID");

    const changeOrder = await storage.getChangeOrder(changeOrderId);
    if (!changeOrder) {
      throw new NotFoundError("Change Order", changeOrderId);
    }

    return changeOrder;
  }

  /**
   * Get all change orders for a project
   */
  static async getByProject(projectId: number): Promise<ChangeOrder[]> {
    this.validateId(projectId, "Project ID");
    const project = await storage.getProject(projectId);
    if (!project) {
      throw new NotFoundError("Project", projectId);
    }
    return storage.getChangeOrdersByProject(projectId);
  }

  /**
   * Create a new change order
   */
  static async create(
    input: CreateChangeOrderInput,
    context: ServiceContext
  ): Promise<ChangeOrder> {
    // 1. Validate project ID
    this.validateId(input.projectId, "Project ID");

    const project = await storage.getProject(input.projectId);
    if (!project) {
      throw new NotFoundError("Project", input.projectId);
    }

    // 2. Sanitize input
    const changeOrderData = this.sanitizeCreateInput(input);

    // 3. Create the change order
    const changeOrder = await storage.createChangeOrder(
      changeOrderData,
      context.userId ?? undefined
    );

    // 4. Audit logging
    this.logAuditSafe(
      "CHANGE_ORDER_CREATE",
      changeOrder.id.toString(),
      context.userId,
      undefined,
      {
        title: changeOrder.title,
        amount: changeOrder.amount,
        status: changeOrder.status,
      }
    );

    // 5. SSE broadcast
    this.broadcastSafe(input.projectId, "changeOrder:create", {
      id: changeOrder.id,
    });

    return changeOrder;
  }

  /**
   * Update a change order
   */
  static async update(
    changeOrderId: number,
    input: UpdateChangeOrderInput,
    context: ServiceContext
  ): Promise<ChangeOrder> {
    // 1. Get existing change order
    const existingCO = await this.getById(changeOrderId);

    // 2. Check permissions
    this.checkUpdatePermission(existingCO, context);

    // 3. Sanitize update data
    const updateData = this.sanitizeUpdateInput(input);

    // 4. Handle approval flow
    if (input.status === "approved" && existingCO.status !== "approved") {
      (updateData as any).approvedById = context.userId;
      (updateData as any).approvalDate = new Date();
    }

    // 5. Date sanity: ensure decisionDate is not before submittedDate
    const effectiveSubmitted = updateData.submittedDate
      ? new Date(updateData.submittedDate)
      : existingCO.submittedDate
        ? new Date(existingCO.submittedDate)
        : undefined;
    const effectiveDecision = updateData.decisionDate
      ? updateData.decisionDate === null
        ? null
        : new Date(updateData.decisionDate)
      : existingCO.decisionDate
        ? new Date(existingCO.decisionDate)
        : null;

    if (effectiveSubmitted && isNaN(effectiveSubmitted.getTime())) {
      throw new ValidationError("Invalid submitted date format");
    }
    if (effectiveDecision && isNaN(effectiveDecision.getTime())) {
      throw new ValidationError("Invalid decision date format");
    }
    if (effectiveSubmitted && effectiveDecision && effectiveDecision < effectiveSubmitted) {
      throw new ValidationError("Decision date cannot be before submitted date");
    }

    // 6. Execute update
    const updatedCO = await storage.updateChangeOrder(
      changeOrderId,
      updateData,
      context.userId ?? undefined
    );

    if (!updatedCO) {
      throw new NotFoundError("Change Order", changeOrderId);
    }

    // 7. Audit logging
    this.logAuditSafe(
      "CHANGE_ORDER_UPDATE",
      changeOrderId.toString(),
      context.userId,
      existingCO,
      updatedCO
    );

    // 8. SSE broadcast
    this.broadcastSafe(existingCO.projectId, "changeOrder:update", {
      id: changeOrderId,
      status: updatedCO.status,
    });

    return updatedCO;
  }

  /**
   * Approve a change order
   */
  static async approve(
    changeOrderId: number,
    context: ServiceContext
  ): Promise<ChangeOrder> {
    const changeOrder = await this.getById(changeOrderId);

    if (changeOrder.status === "approved") {
      throw new BusinessError(
        "Change order is already approved",
        "ALREADY_APPROVED"
      );
    }

    return this.update(
      changeOrderId,
      {
        status: "approved",
        decisionDate: new Date(),
      },
      context
    );
  }

  /**
   * Reject a change order
   */
  static async reject(
    changeOrderId: number,
    context: ServiceContext
  ): Promise<ChangeOrder> {
    const changeOrder = await this.getById(changeOrderId);

    if (changeOrder.status === "rejected") {
      throw new BusinessError(
        "Change order is already rejected",
        "ALREADY_REJECTED"
      );
    }

    return this.update(
      changeOrderId,
      {
        status: "rejected",
        decisionDate: new Date(),
      },
      context
    );
  }

  /**
   * Update status helper (Approve/Reject only)
   */
  static async updateStatus(
    changeOrderId: number,
    status: ChangeOrderStatus,
    context: ServiceContext
  ): Promise<ChangeOrder> {
    const normalizedStatus = status?.toLowerCase() as ChangeOrderStatus;
    if (normalizedStatus === CO_STATUS.APPROVED) {
      return this.approve(changeOrderId, context);
    }
    if (normalizedStatus === CO_STATUS.REJECTED) {
      return this.reject(changeOrderId, context);
    }
    throw new ValidationError(
      "Status updates are limited to approved or rejected via this endpoint."
    );
  }

  /**
   * Delete a change order
   */
  static async delete(
    changeOrderId: number,
    context: ServiceContext
  ): Promise<void> {
    // 1. Get change order for audit
    const changeOrder = await this.getById(changeOrderId);

    // 2. Execute deletion
    const success = await storage.deleteChangeOrder(changeOrderId);
    if (!success) {
      throw new BusinessError(
        "Failed to delete change order",
        "DELETE_FAILED"
      );
    }

    // 3. Audit logging
    this.logAuditSafe(
      "CHANGE_ORDER_DELETE",
      changeOrderId.toString(),
      context.userId,
      {
        title: changeOrder.title,
        amount: changeOrder.amount,
      }
    );

    // 4. SSE broadcast
    this.broadcastSafe(changeOrder.projectId, "changeOrder:delete", {
      id: changeOrderId,
    });
  }

  /**
   * Get summary statistics for change orders on a project
   */
  static async getProjectSummary(projectId: number): Promise<{
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    totalApprovedAmount: number;
    totalPendingAmount: number;
  }> {
    const changeOrders = await this.getByProject(projectId);

    const pending = changeOrders.filter((co) => co.status === "pending");
    const approved = changeOrders.filter((co) => co.status === "approved");
    const rejected = changeOrders.filter((co) => co.status === "rejected");

    const totalApprovedAmount = approved.reduce(
      (sum, co) => sum + parseFloat(co.amount || "0"),
      0
    );
    const totalPendingAmount = pending.reduce(
      (sum, co) => sum + parseFloat(co.amount || "0"),
      0
    );

    return {
      total: changeOrders.length,
      pending: pending.length,
      approved: approved.length,
      rejected: rejected.length,
      totalApprovedAmount,
      totalPendingAmount,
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
   * Check if user can update this change order
   */
  private static checkUpdatePermission(
    changeOrder: ChangeOrder,
    context: ServiceContext
  ): void {
    const userId = context.userId ?? 0;
    const userRole = context.userRole;

    // System user and Admin bypass
    if (userId === 0 || userId === 1) return;

    // Admin and Manager can update any change order
    if (userRole === "Admin" || userRole === "Manager" || userRole === "admin") {
      return;
    }

    // Check ownership
    if (changeOrder.ownerId && changeOrder.ownerId !== userId) {
      throw new PermissionError(
        "You do not have permission to edit this change order."
      );
    }
  }

  /**
   * Sanitize create input
   */
  private static sanitizeCreateInput(
    input: CreateChangeOrderInput
  ): InsertChangeOrder {
    return {
      projectId: input.projectId,
      taskId: input.taskId,
      title: String(input.title || "").trim(),
      reference: input.reference?.trim(),
      status: this.isValidStatus(input.status) ? input.status : "pending",
      type: this.isValidType(input.type) ? input.type : "scope",
      amount: String(input.amount || "0"),
      submittedDate: input.submittedDate
        ? new Date(input.submittedDate)
        : new Date(),
      decisionDate: input.decisionDate
        ? new Date(input.decisionDate)
        : undefined,
      requestedBy: input.requestedBy?.trim(),
      riskLevel: this.isValidRisk(input.riskLevel)
        ? input.riskLevel
        : "medium",
      scheduleImpactDays: Math.max(
        -60,
        Math.min(120, parseInt(String(input.scheduleImpactDays)) || 0)
      ),
      description: input.description?.trim(),
    };
  }

  /**
   * Sanitize update input
   */
  private static sanitizeUpdateInput(
    input: UpdateChangeOrderInput
  ): Partial<InsertChangeOrder> {
    const updateData: Partial<InsertChangeOrder> = {};

    if (input.taskId !== undefined) {
      updateData.taskId = input.taskId ?? undefined;
    }
    if (input.title !== undefined) {
      updateData.title = String(input.title).trim();
    }
    if (input.reference !== undefined) {
      updateData.reference = input.reference?.trim();
    }
    if (input.status !== undefined && this.isValidStatus(input.status)) {
      updateData.status = input.status;
    }
    if (input.type !== undefined && this.isValidType(input.type)) {
      updateData.type = input.type;
    }
    if (input.amount !== undefined) {
      updateData.amount = String(input.amount || "0");
    }
    if (input.submittedDate !== undefined) {
      updateData.submittedDate = new Date(input.submittedDate);
    }
    if (input.decisionDate !== undefined) {
      updateData.decisionDate = input.decisionDate
        ? new Date(input.decisionDate)
        : undefined;
    }
    if (input.requestedBy !== undefined) {
      updateData.requestedBy = input.requestedBy?.trim();
    }
    if (input.riskLevel !== undefined && this.isValidRisk(input.riskLevel)) {
      updateData.riskLevel = input.riskLevel;
    }
    if (input.scheduleImpactDays !== undefined) {
      updateData.scheduleImpactDays = Math.max(
        -60,
        Math.min(120, parseInt(String(input.scheduleImpactDays)) || 0)
      );
    }
    if (input.description !== undefined) {
      updateData.description = input.description?.trim();
    }

    return updateData;
  }

  /**
   * Validate status enum
   */
  private static isValidStatus(status: unknown): status is ChangeOrderStatus {
    return (
      typeof status === "string" &&
      Object.values(CO_STATUS).includes(status as ChangeOrderStatus)
    );
  }

  /**
   * Validate type enum
   */
  private static isValidType(type: unknown): type is ChangeOrderType {
    return (
      typeof type === "string" &&
      Object.values(CO_TYPE).includes(type as ChangeOrderType)
    );
  }

  /**
   * Validate risk level enum
   */
  private static isValidRisk(risk: unknown): risk is RiskLevel {
    return (
      typeof risk === "string" &&
      Object.values(RISK_LEVEL).includes(risk as RiskLevel)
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
      AuditService.logAction({
        userId: userId || 0,
        action,
        entityType: "ChangeOrder",
        entityId,
        oldValue: oldValue ? JSON.stringify(oldValue) : undefined,
        newValue: newValue ? JSON.stringify(newValue) : undefined,
      });
    } catch (error) {
      console.warn("[ChangeOrderService] Audit log failed (non-fatal):", error);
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
      console.warn("[ChangeOrderService] SSE broadcast failed (non-fatal):", error);
    }
  }
}

// Export singleton instance
export const changeOrderService = ChangeOrderService;

