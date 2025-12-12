import { storage } from "../storage";
import { InsertAuditLog } from "@shared/schema";

export type AuditEntityType = 'Task' | 'Project' | 'User' | 'Role' | 'ChangeOrder';
type AuditLogTargetType = 'task' | 'project' | 'user' | 'system' | 'change-order';

interface AuditEntry {
  userId: number;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  oldValue?: any;
  newValue?: any;
}

export class AuditService {
  private static safeJsonParse(value: unknown): any {
    if (value === null || value === undefined) return null;
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      // Many audit log entries store plain strings (e.g. "approved") rather than JSON.
      // Treat those as already-parsed values.
      return value;
    }
  }
  
  private static async transformForFrontend(logs: any[]): Promise<any[]> {
    // Look up user names for all unique userIds
    const userIds = [
      ...new Set(
        logs
          .map((log) => log.userId)
          .filter((id: unknown): id is number => id !== null && id !== undefined),
      ),
    ];
    const users = await Promise.all(userIds.map((id) => storage.getUser(id)));
    const userMap = new Map<number, { name: string; role?: string }>();
    users
      .filter(Boolean)
      .forEach((user) => {
        if (user) {
          // Prefer firstName + lastName over generic "name" field
          const userAny = user as any;
          const fullName =
            userAny.firstName && userAny.lastName
              ? `${userAny.firstName.trim()} ${userAny.lastName.trim()}`
              : user.name;
          userMap.set(user.id, { name: fullName, role: userAny.role || "Admin" });
        }
      });

    // Transform for frontend compatibility
    return logs.map((log) => {
      const user = log.userId ? userMap.get(log.userId) : null;
      const userName =
        user?.name || (log.userId ? `User ${log.userId}` : "System");
      const userInitials =
        userName
          .split(" ")
          .map((n) => n[0])
          .join("")
          .toUpperCase() || "SYS";

      return {
        id: log.id.toString(),
        date: log.timestamp.toISOString().split("T")[0],
        timestamp: log.timestamp.toISOString(),
        userId: log.userId,
        userName,
        userInitials,
        userRole: user?.role || "Admin",
        action: log.action.toLowerCase().replace("_", " "),
        change: this.formatChangeDescription(log),
        targetType: this.mapTargetType(log.entityType),
        targetId: log.entityId,
        targetName: this.getEntityName(log.entityType, log.entityId),
        isAnomaly: false, // Basic MVP - can enhance later
      };
    });
  }

  static async logAction(entry: AuditEntry): Promise<void> {
    try {
      const auditLog: InsertAuditLog = {
        userId: entry.userId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        oldValue: entry.oldValue ? JSON.stringify(entry.oldValue) : undefined,
        newValue: entry.newValue ? JSON.stringify(entry.newValue) : undefined,
      };

      await storage.createAuditLog(auditLog);
      
      // Audit logging - debug output removed for production
    } catch (error) {
      console.error('Failed to create audit log:', error);
      // Don't throw - audit logging shouldn't break the main operation
    }
  }

  // Convenience methods for common operations
  static async logTaskUpdate(userId: number, taskId: string, oldTask: any, newTask: any) {
    await this.logAction({
      userId,
      action: 'TASK_UPDATE',
      entityType: 'Task',
      entityId: taskId,
      oldValue: { status: oldTask.status, progress: oldTask.progressPercent },
      newValue: { status: newTask.status, progress: newTask.progressPercent }
    });
  }

  static async logTaskCreate(userId: number, taskId: string, task: any) {
    await this.logAction({
      userId,
      action: 'TASK_CREATE',
      entityType: 'Task',
      entityId: taskId,
      newValue: { name: task.name, status: task.status }
    });
  }

  static async logTaskDelete(userId: number, taskId: string, task: any) {
    await this.logAction({
      userId,
      action: 'TASK_DELETE',
      entityType: 'Task',
      entityId: taskId,
      oldValue: { name: task.name, status: task.status }
    });
  }

  static async logProjectUpdate(userId: number, projectId: string, oldProject: any, newProject: any) {
    await this.logAction({
      userId,
      action: 'PROJECT_UPDATE',
      entityType: 'Project',
      entityId: projectId,
      oldValue: { name: oldProject.name, budget: oldProject.totalBudget },
      newValue: { name: newProject.name, budget: newProject.totalBudget }
    });
  }

  static async logUserRoleChange(userId: number, targetUserId: string, oldRole: string, newRole: string) {
    await this.logAction({
      userId,
      action: 'USER_ROLE_UPDATE',
      entityType: 'User',
      entityId: targetUserId,
      oldValue: { role: oldRole },
      newValue: { role: newRole }
    });
  }

  // Get audit logs for frontend display
  static async getAuditLogs(entityType?: string, entityId?: string): Promise<any[]> {
    try {
      const logs = await storage.getAuditLogs(entityType, entityId);

      return await this.transformForFrontend(logs);
    } catch (error) {
      console.error('Failed to get audit logs:', error);
      return [];
    }
  }

  /**
   * Fetch audit logs scoped to the requesting user's organization.
   * This is critical in production to prevent cross-tenant leakage (IDOR).
   */
  static async getAuditLogsForUser(
    user: { id: number; role?: string; organizationId?: number | null },
    entityType?: string,
    entityId?: string,
  ): Promise<any[]> {
    try {
      const logs = await storage.getAuditLogs(entityType, entityId);
      const role = (user as any)?.role?.toString().toLowerCase();
      const isPrivileged = user.id === 0 || user.id === 1 || role === "admin";
      if (isPrivileged) {
        return await this.transformForFrontend(logs);
      }

      const orgId = (user as any)?.organizationId ?? null;
      if (!orgId) return [];

      const projectCache = new Map<number, any | null>();
      const taskCache = new Map<number, any | null>();
      const coCache = new Map<number, any | null>();
      const userCache = new Map<number, any | null>();

      const getProject = async (id: number) => {
        if (projectCache.has(id)) return projectCache.get(id) ?? null;
        const project = await storage.getProject(id);
        projectCache.set(id, project ?? null);
        return project ?? null;
      };
      const getTask = async (id: number) => {
        if (taskCache.has(id)) return taskCache.get(id) ?? null;
        const task = await storage.getTask(id);
        taskCache.set(id, task ?? null);
        return task ?? null;
      };
      const getChangeOrder = async (id: number) => {
        if (coCache.has(id)) return coCache.get(id) ?? null;
        const co = await storage.getChangeOrder(id);
        coCache.set(id, co ?? null);
        return co ?? null;
      };
      const getUser = async (id: number) => {
        if (userCache.has(id)) return userCache.get(id) ?? null;
        const u = await storage.getUser(id);
        userCache.set(id, u ?? null);
        return u ?? null;
      };

      const scoped: any[] = [];
      for (const log of logs) {
        const entType = log.entityType;
        const entId = Number(log.entityId);
        if (!Number.isFinite(entId) || entId <= 0) continue;

        if (entType === "Project") {
          const project = await getProject(entId);
          if (project && (project as any).organizationId === orgId) scoped.push(log);
          continue;
        }
        if (entType === "Task") {
          const task = await getTask(entId);
          if (!task) continue;
          const project = await getProject((task as any).projectId);
          if (project && (project as any).organizationId === orgId) scoped.push(log);
          continue;
        }
        if (entType === "ChangeOrder") {
          const co = await getChangeOrder(entId);
          if (!co) continue;
          const project = await getProject((co as any).projectId);
          if (project && (project as any).organizationId === orgId) scoped.push(log);
          continue;
        }
        if (entType === "User") {
          const targetUser = await getUser(entId);
          if (targetUser && (targetUser as any).organizationId === orgId) scoped.push(log);
          continue;
        }

        // Roles and unknown entity types are not exposed cross-tenant in MVP
      }

      return await this.transformForFrontend(scoped);
    } catch (error) {
      console.error("Failed to get scoped audit logs:", error);
      return [];
    }
  }

  private static formatChangeDescription(log: any): string {
    const action = log.action;
    const entityType = log.entityType.toLowerCase();
    
    if (action === 'TASK_UPDATE') {
      const oldVal = this.safeJsonParse(log.oldValue) ?? {};
      const newVal = this.safeJsonParse(log.newValue) ?? {};
      
      if (oldVal.status !== newVal.status) {
        return `Changed ${entityType} status from "${oldVal.status}" to "${newVal.status}"`;
      }
      if (oldVal.progress !== newVal.progress) {
        return `Updated ${entityType} progress from ${oldVal.progress}% to ${newVal.progress}%`;
      }
    }
    
    if (action === 'TASK_CREATE') {
      return `Created new ${entityType}`;
    }
    
    if (action === 'USER_ROLE_UPDATE') {
      const oldVal = this.safeJsonParse(log.oldValue) ?? {};
      const newVal = this.safeJsonParse(log.newValue) ?? {};
      return `Changed user role from "${oldVal.role}" to "${newVal.role}"`;
    }

    if (action === 'CHANGE_ORDER_CREATE') {
      const newVal = this.safeJsonParse(log.newValue) ?? {};
      return `Created change order "${newVal.title}" for $${Number(newVal.amount || 0).toLocaleString()}`;
    }

    if (action === 'CHANGE_ORDER_ADDED') {
      const newVal = this.safeJsonParse(log.newValue) ?? {};
      return `Added change order "${newVal.title}" ($${Number(newVal.amount || 0).toLocaleString()})`;
    }

    if (action === 'CHANGE_ORDER_STATUS') {
      const oldVal = this.safeJsonParse(log.oldValue);
      const newVal = this.safeJsonParse(log.newValue);
      return `Change order status updated: ${oldVal ?? ""} → ${newVal ?? ""}`.trim();
    }

    if (action === 'CHANGE_ORDER_AMOUNT') {
      const oldVal = this.safeJsonParse(log.oldValue);
      const newVal = this.safeJsonParse(log.newValue);
      return `Change order amount updated: $${Number(oldVal || 0).toLocaleString()} → $${Number(newVal || 0).toLocaleString()}`;
    }
    
    return `${action.toLowerCase().replace(/_/g, ' ')} on ${entityType}`;
  }

  private static mapTargetType(entityType: string): AuditLogTargetType {
    switch (entityType) {
      case 'Task':
        return 'task';
      case 'Project':
        return 'project';
      case 'User':
      case 'Role':
        return 'user';
      case 'ChangeOrder':
        return 'change-order';
      default:
        return 'system';
    }
  }

  private static getEntityName(entityType: string, entityId: string): string {
    // In production, this would query the database for the actual entity name
    return `${entityType} ${entityId}`;
  }
}
