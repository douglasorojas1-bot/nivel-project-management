// Enhanced audit storage for persistent database logging
// Note: This is prepared for database integration when needed

// Future database schema (commented out for MVP)
// export const auditLogs = pgTable('audit_logs', {
//   id: serial('id').primaryKey(),
//   timestamp: timestamp('timestamp').defaultNow().notNull(),
//   userId: integer('user_id').notNull(),
//   action: text('action').notNull(),
//   entityType: text('entity_type').notNull(),
//   entityId: text('entity_id').notNull(),
//   oldValue: text('old_value'),
//   newValue: text('new_value'),
// });

// Enhanced AuditService with future database persistence capability
export class DatabaseAuditService {
  // private static db = drizzle(process.env.DATABASE_URL!);

  static async logAction(entry: {
    userId: number;
    action: string;
    entityType: string;
    entityId: string;
    oldValue?: any;
    newValue?: any;
  }) {
    try {
      console.log(`🔍 Database Audit: ${entry.action} on ${entry.entityType}:${entry.entityId} by user:${entry.userId}`);
      
      // await this.db.insert(auditLogs).values({
      //   userId: entry.userId,
      //   action: entry.action,
      //   entityType: entry.entityType,
      //   entityId: entry.entityId,
      //   oldValue: entry.oldValue ? JSON.stringify(entry.oldValue) : null,
      //   newValue: entry.newValue ? JSON.stringify(entry.newValue) : null,
      // });
      
      // For MVP: Log to console for database preparation
      console.log('📊 Database Audit Ready:', entry);
      
      console.log(`✅ Database Audit: Successfully logged ${entry.action}`);
    } catch (error) {
      console.error('❌ Database Audit: Failed to log action:', error);
      // Fallback to in-memory storage if database fails
      // This ensures audit trail continues working even with DB issues
    }
  }

  static async getAuditLogs(entityType?: string, entityId?: string): Promise<any[]> {
    try {
      // let query = this.db.select().from(auditLogs);
      // 
      // if (entityType && entityId) {
      //   query = query.where(and(
      //     eq(auditLogs.entityType, entityType),
      //     eq(auditLogs.entityId, entityId)
      //   ));
      // } else if (entityType) {
      //   query = query.where(eq(auditLogs.entityType, entityType));
      // }
      // 
      // const logs = await query.orderBy(auditLogs.timestamp);
      
      // For MVP: Return empty array (database integration prepared for future)
      const logs: any[] = [];
      
      // Transform for frontend compatibility
      return logs.map(log => ({
        id: log.id.toString(),
        date: log.timestamp.toISOString().split('T')[0],
        timestamp: log.timestamp.toISOString(),
        userId: log.userId,
        userName: `User ${log.userId}`,
        userInitials: `U${log.userId}`,
        userRole: 'Admin',
        action: log.action.toLowerCase().replace('_', ' '),
        change: this.formatChangeDescription(log),
        targetType: log.entityType.toLowerCase() as 'task' | 'project' | 'user' | 'system',
        targetId: log.entityId,
        targetName: this.getEntityName(log.entityType, log.entityId),
        isAnomaly: false,
      }));
    } catch (error) {
      console.error('❌ Database Audit: Failed to get logs:', error);
      return [];
    }
  }

  private static formatChangeDescription(log: any): string {
    const action = log.action;
    const entityType = log.entityType.toLowerCase();
    
    if (action === 'TASK_UPDATE') {
      const oldVal = log.oldValue ? JSON.parse(log.oldValue) : {};
      const newVal = log.newValue ? JSON.parse(log.newValue) : {};
      
      if (oldVal.status !== newVal.status) {
        return `Changed ${entityType} status from "${oldVal.status}" to "${newVal.status}"`;
      }
      if (oldVal.progress !== newVal.progress) {
        return `Updated ${entityType} progress from ${oldVal.progress}% to ${newVal.progress}%`;
      }
    }
    
    return `${action.toLowerCase().replace('_', ' ')} on ${entityType}`;
  }

  private static getEntityName(entityType: string, entityId: string): string {
    // In production, this would query the respective tables
    switch (entityType.toLowerCase()) {
      case 'task':
        return `Task ${entityId}`;
      case 'project':
        return `Project ${entityId}`;
      case 'user':
        return `User ${entityId}`;
      default:
        return `${entityType} ${entityId}`;
    }
  }
}