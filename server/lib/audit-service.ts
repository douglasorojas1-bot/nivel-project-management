import { storage } from "../storage";
import { InsertAuditLog, AuditLog } from "@shared/schema";
import { computeAuditEntryHash } from "./audit-chain";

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

type AuditIntegrityScope = "full" | "partial" | "none";

export interface AuditChainVerificationResult {
  ok: boolean;
  checkedEntries: number;
  preChainEntries: number;
  errors: string[];
  totalErrors: number;
  errorsTruncated: boolean;
  integrityScope: AuditIntegrityScope;
  notes: string[];
}

export interface AuditGlobalVerificationResult
  extends AuditChainVerificationResult {
  entitiesChecked: number;
  entitiesWithErrors: number;
  entitiesWithLegacyOnly: number;
}

export class AuditService {
  private static readonly DEFAULT_MAX_VERIFICATION_ERRORS = 200;
  private static readonly MAX_VERIFICATION_ERRORS = 5000;

  private static readonly VALID_ENTITY_TYPES: ReadonlySet<AuditEntityType> =
    new Set(["Task", "Project", "User", "Role", "ChangeOrder"]);

  private static readonly VALID_ACTION_PATTERN = /^[A-Z0-9_]{2,100}$/;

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

  private static normalizeEntityId(entityId: string): string {
    return String(entityId).trim();
  }

  private static normalizeAction(action: string): string {
    return String(action).trim().toUpperCase();
  }

  private static validateAuditEntry(entry: AuditEntry): {
    userId: number | null;
    action: string;
    entityType: AuditEntityType;
    entityId: string;
  } {
    const action = this.normalizeAction(entry.action);
    const entityId = this.normalizeEntityId(entry.entityId);

    if (!this.VALID_ENTITY_TYPES.has(entry.entityType)) {
      throw new Error(`Invalid audit entity type: ${entry.entityType}`);
    }
    if (!entityId) {
      throw new Error("Audit entityId is required");
    }
    if (!this.VALID_ACTION_PATTERN.test(action)) {
      throw new Error(`Invalid audit action: ${entry.action}`);
    }

    const numericUserId = Number(entry.userId);
    const userId =
      Number.isInteger(numericUserId) && numericUserId > 0
        ? numericUserId
        : null;

    return {
      userId,
      action,
      entityType: entry.entityType,
      entityId,
    };
  }
  
  static async logAction(entry: AuditEntry): Promise<void> {
    try {
      const normalized = this.validateAuditEntry(entry);
      const auditLog: InsertAuditLog = {
        userId: normalized.userId ?? undefined,
        action: normalized.action,
        entityType: normalized.entityType,
        entityId: normalized.entityId,
        oldValue:
          entry.oldValue === undefined ? undefined : JSON.stringify(entry.oldValue),
        newValue:
          entry.newValue === undefined ? undefined : JSON.stringify(entry.newValue),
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
      
      // Look up user names for all unique userIds
      const userIds = [...new Set(logs.map(log => log.userId).filter((id): id is number => id !== null && id !== undefined))];
      const users = await Promise.all(
        userIds.map(id => storage.getUser(id))
      );
      const userMap = new Map<number, { name: string; role?: string }>();
      users.filter(Boolean).forEach(user => {
        if (user) {
          // Prefer firstName + lastName over generic "name" field
          const userAny = user as any;
          const fullName = (userAny.firstName && userAny.lastName)
            ? `${userAny.firstName.trim()} ${userAny.lastName.trim()}`
            : user.name;
          userMap.set(user.id, { name: fullName, role: userAny.role || 'Admin' });
        }
      });
      
      // Transform for frontend compatibility
      return logs.map(log => {
        const user = log.userId ? userMap.get(log.userId) : null;
        const userName = user?.name || (log.userId ? `User ${log.userId}` : 'System');
        const userInitials = userName.split(' ').map(n => n[0]).join('').toUpperCase() || 'SYS';
        
        return {
          id: log.id.toString(),
          date: log.timestamp.toISOString().split('T')[0],
          timestamp: log.timestamp.toISOString(),
          userId: log.userId,
          userName,
          userInitials,
          userRole: user?.role || 'Admin',
          action: log.action.toLowerCase().replace('_', ' '),
          change: this.formatChangeDescription(log),
          targetType: this.mapTargetType(log.entityType),
          targetId: log.entityId,
          targetName: this.getEntityName(log.entityType, log.entityId),
          isAnomaly: false, // Basic MVP - can enhance later
        };
      });
    } catch (error) {
      console.error('Failed to get audit logs:', error);
      return [];
    }
  }

  private static sortAuditLogsAscending(logs: AuditLog[]): AuditLog[] {
    return logs.slice().sort((a, b) => {
      const timeDelta = a.timestamp.getTime() - b.timestamp.getTime();
      return timeDelta !== 0 ? timeDelta : a.id - b.id;
    });
  }

  private static deriveIntegrityScope(
    checkedEntries: number,
    preChainEntries: number,
  ): AuditIntegrityScope {
    if (checkedEntries > 0 && preChainEntries === 0) return "full";
    if (checkedEntries > 0 && preChainEntries > 0) return "partial";
    return "none";
  }

  private static buildCoverageNotes(
    checkedEntries: number,
    preChainEntries: number,
  ): string[] {
    const notes: string[] = [];
    if (preChainEntries > 0) {
      notes.push(
        "Pre-chain entries are legacy records without entry hashes and are excluded from cryptographic continuity checks until the first hashed entry.",
      );
      if (checkedEntries === 0) {
        notes.push(
          "No hashed entries exist in the requested scope, so cryptographic integrity cannot be confirmed for this legacy-only range.",
        );
      }
    }
    return notes;
  }

  private static normalizeMaxErrors(maxErrors?: number): number {
    if (!Number.isInteger(maxErrors) || (maxErrors ?? 0) <= 0) {
      return this.DEFAULT_MAX_VERIFICATION_ERRORS;
    }
    return Math.min(maxErrors as number, this.MAX_VERIFICATION_ERRORS);
  }

  private static appendErrorWithCap(
    errors: string[],
    totalErrors: number,
    maxErrors: number,
    message: string,
  ): number {
    const nextTotal = totalErrors + 1;
    if (errors.length < maxErrors) errors.push(message);
    return nextTotal;
  }

  private static verifyOrderedEntries(
    ordered: AuditLog[],
    range?: { startId?: number; endId?: number },
    options?: { maxErrors?: number },
  ): AuditChainVerificationResult {
    const maxErrors = this.normalizeMaxErrors(options?.maxErrors);
    const normalizedStartId =
      range?.startId && Number.isInteger(range.startId) && range.startId > 0
        ? range.startId
        : undefined;
    const normalizedEndId =
      range?.endId && Number.isInteger(range.endId) && range.endId > 0
        ? range.endId
        : undefined;

    if (
      normalizedStartId !== undefined &&
      normalizedEndId !== undefined &&
      normalizedStartId > normalizedEndId
    ) {
      return {
        ok: false,
        checkedEntries: 0,
        preChainEntries: 0,
        errors: ["startId must be less than or equal to endId"],
        totalErrors: 1,
        errorsTruncated: false,
        integrityScope: "none",
        notes: [],
      };
    }

    const inRangeEntries = ordered.filter((entry) => {
      if (normalizedStartId !== undefined && entry.id < normalizedStartId) {
        return false;
      }
      if (normalizedEndId !== undefined && entry.id > normalizedEndId) {
        return false;
      }
      return true;
    });

    if (inRangeEntries.length === 0) {
      return {
        ok: true,
        checkedEntries: 0,
        preChainEntries: 0,
        errors: [],
        totalErrors: 0,
        errorsTruncated: false,
        integrityScope: "none",
        notes: [],
      };
    }

    const firstInRangeId = inRangeEntries[0].id;
    const beforeRange = ordered.filter((entry) => entry.id < firstInRangeId);

    let previousHash: string | null = null;
    for (const prior of beforeRange) {
      if (prior.entryHash) previousHash = prior.entryHash;
    }

    let checkedEntries = 0;
    let preChainEntries = 0;
    let chainStarted = false;
    const errors: string[] = [];
    let totalErrors = 0;

    for (const entry of inRangeEntries) {
      if (
        !(entry.timestamp instanceof Date) ||
        Number.isNaN(entry.timestamp.getTime())
      ) {
        totalErrors = this.appendErrorWithCap(
          errors,
          totalErrors,
          maxErrors,
          `Entry ${entry.id} has invalid timestamp`,
        );
      }

      if (!entry.entryHash) {
        if (chainStarted) {
          totalErrors = this.appendErrorWithCap(
            errors,
            totalErrors,
            maxErrors,
            `Entry ${entry.id} missing entryHash after chain start`,
          );
        } else {
          preChainEntries += 1;
        }
        continue;
      }

      chainStarted = true;
      checkedEntries += 1;
      const entryPrevHash = entry.prevHash ?? null;

      if (entryPrevHash !== previousHash) {
        totalErrors = this.appendErrorWithCap(
          errors,
          totalErrors,
          maxErrors,
          `Entry ${entry.id} prevHash mismatch (expected ${previousHash ?? "null"}, got ${entryPrevHash ?? "null"})`,
        );
      }

      const chainVersion =
        Number.isInteger(entry.chainVersion) && (entry.chainVersion ?? 0) > 0
          ? (entry.chainVersion as number)
          : 1;
      const expectedHash = computeAuditEntryHash({
        userId: entry.userId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        oldValue: entry.oldValue ?? null,
        newValue: entry.newValue ?? null,
        prevHash: entryPrevHash,
        chainVersion,
      });

      if (expectedHash !== entry.entryHash) {
        totalErrors = this.appendErrorWithCap(
          errors,
          totalErrors,
          maxErrors,
          `Entry ${entry.id} entryHash mismatch`,
        );
      }

      previousHash = entry.entryHash;
    }

    const notes = this.buildCoverageNotes(checkedEntries, preChainEntries);
    if (totalErrors > errors.length) {
      notes.push(
        `Error output truncated: returning ${errors.length} of ${totalErrors} detected issues.`,
      );
    }

    return {
      ok: totalErrors === 0,
      checkedEntries,
      preChainEntries,
      errors,
      totalErrors,
      errorsTruncated: totalErrors > errors.length,
      integrityScope: this.deriveIntegrityScope(checkedEntries, preChainEntries),
      notes,
    };
  }

  static async verifyAuditChain(
    entityType: AuditEntityType,
    entityId: string,
    range?: { startId?: number; endId?: number },
    options?: { maxErrors?: number },
  ): Promise<AuditChainVerificationResult> {
    const normalizedEntityId = this.normalizeEntityId(entityId);
    if (!normalizedEntityId) {
      return {
        ok: false,
        checkedEntries: 0,
        preChainEntries: 0,
        errors: ["entityId is required"],
        totalErrors: 1,
        errorsTruncated: false,
        integrityScope: "none",
        notes: [],
      };
    }

    const logs = await storage.getAuditLogs(entityType, normalizedEntityId);
    const ordered = this.sortAuditLogsAscending(logs);
    return this.verifyOrderedEntries(ordered, range, options);
  }

  static async verifyAuditChainGlobal(range?: {
    startId?: number;
    endId?: number;
  }, options?: {
    maxErrors?: number;
  }): Promise<AuditGlobalVerificationResult> {
    const maxErrors = this.normalizeMaxErrors(options?.maxErrors);
    const allLogs = await storage.getAuditLogs();
    const grouped = new Map<string, AuditLog[]>();

    for (const entry of allLogs) {
      const key = `${entry.entityType}::${entry.entityId}`;
      const existing = grouped.get(key);
      if (existing) existing.push(entry);
      else grouped.set(key, [entry]);
    }

    let checkedEntries = 0;
    let preChainEntries = 0;
    let entitiesWithErrors = 0;
    let entitiesWithLegacyOnly = 0;
    let totalErrors = 0;
    const errors: string[] = [];

    for (const [key, entityLogs] of grouped.entries()) {
      const [entityType, entityId] = key.split("::");
      const ordered = this.sortAuditLogsAscending(entityLogs);
      const result = this.verifyOrderedEntries(ordered, range);

      checkedEntries += result.checkedEntries;
      preChainEntries += result.preChainEntries;
      totalErrors += result.totalErrors;
      if (result.totalErrors > 0) entitiesWithErrors += 1;
      if (result.checkedEntries === 0 && result.preChainEntries > 0) {
        entitiesWithLegacyOnly += 1;
      }
      if (result.errors.length > 0) {
        for (const message of result.errors) {
          if (errors.length >= maxErrors) break;
          errors.push(`[${entityType}:${entityId}] ${message}`);
        }
      }
    }

    const notes = this.buildCoverageNotes(checkedEntries, preChainEntries);
    if (totalErrors > errors.length) {
      notes.push(
        `Error output truncated: returning ${errors.length} of ${totalErrors} detected issues.`,
      );
    }

    return {
      ok: totalErrors === 0,
      checkedEntries,
      preChainEntries,
      errors,
      totalErrors,
      errorsTruncated: totalErrors > errors.length,
      integrityScope: this.deriveIntegrityScope(checkedEntries, preChainEntries),
      notes,
      entitiesChecked: grouped.size,
      entitiesWithErrors,
      entitiesWithLegacyOnly,
    };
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
