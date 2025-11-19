import fs from "node:fs";
import path from "node:path";
import { projects, tasks, progressUpdates, changeOrders, users, roles, chatMessages, scenarios, auditLog, userPreferences, supportTickets, userSessions, notificationHistory, budgetLogs, type Project, type Task, type ProgressUpdate, type ChangeOrder, type User, type Role, type ChatMessage, type Scenario, type AuditLog, type UserPreferences, type SupportTicket, type UserSession, type NotificationHistory, type BudgetLog, type InsertProject, type InsertTask, type InsertProgressUpdate, type InsertChangeOrder, type InsertUser, type InsertRole, type InsertChatMessage, type InsertScenario, type InsertAuditLog, type InsertUserPreferences, type InsertSupportTicket, type InsertUserSession, type InsertNotificationHistory, type InsertBudgetLog } from "@shared/schema";

export interface IStorage {
  // Projects
  getProject(id: number): Promise<Project | undefined>;
  getAllProjects(): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: number, project: Partial<InsertProject>): Promise<Project | undefined>;

  // Tasks
  getTask(id: number): Promise<Task | undefined>;
  getTasksByProject(projectId: number): Promise<Task[]>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: number, task: Partial<InsertTask>, modifiedBy?: string, userId?: number, context?: TaskUpdateContext): Promise<Task | undefined>;
  deleteTask(id: number): Promise<boolean>;

  // Progress Updates
  getProgressUpdate(id: number): Promise<ProgressUpdate | undefined>;
  getProgressUpdatesByTask(taskId: number): Promise<ProgressUpdate[]>;
  createProgressUpdate(update: InsertProgressUpdate, userId?: number): Promise<ProgressUpdate>;

  // Dashboard Data
  getProjectDashboard(projectId: number): Promise<{ project: Project; tasks: Task[]; changeOrders: ChangeOrder[] } | undefined>;

  // Change Orders
  getChangeOrder(id: number): Promise<ChangeOrder | undefined>;
  getChangeOrdersByProject(projectId: number): Promise<ChangeOrder[]>;
  createChangeOrder(changeOrder: InsertChangeOrder): Promise<ChangeOrder>;
  updateChangeOrder(id: number, changeOrder: Partial<InsertChangeOrder>, userId?: number): Promise<ChangeOrder | undefined>;
  deleteChangeOrder(id: number): Promise<boolean>;

  // NEW: Users Management
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<InsertUser>): Promise<User | undefined>;
  deleteUser(id: number): Promise<void>;
  getUserByEmail(email: string): Promise<User | undefined>;
  
  // User Preferences
  getUserPreferences(userId: number): Promise<UserPreferences | undefined>;
  updateUserPreferences(userId: number, preferences: Partial<InsertUserPreferences>): Promise<UserPreferences>;
  
  // Support Tickets
  getAllSupportTickets(): Promise<SupportTicket[]>;
  getSupportTicketsByUser(userId: number): Promise<SupportTicket[]>;
  createSupportTicket(ticket: InsertSupportTicket): Promise<SupportTicket>;
  updateSupportTicket(id: number, ticket: Partial<InsertSupportTicket>): Promise<SupportTicket | undefined>;
  
  // User Sessions
  getUserSessions(userId: number): Promise<UserSession[]>;
  createUserSession(session: InsertUserSession): Promise<UserSession>;
  updateUserSession(id: number, session: Partial<InsertUserSession>): Promise<UserSession | undefined>;
  terminateUserSession(id: number): Promise<void>;
  terminateAllUserSessionsExcept(userId: number, currentSessionId: number): Promise<void>;
  
  // Notification History
  getNotificationHistory(userId: number): Promise<NotificationHistory[]>;
  createNotification(notification: InsertNotificationHistory): Promise<NotificationHistory>;
  markNotificationAsRead(id: number): Promise<NotificationHistory | undefined>;
  markAllNotificationsAsRead(userId: number): Promise<void>;

  // NEW: Roles Management
  getAllRoles(): Promise<Role[]>;
  createRole(role: InsertRole): Promise<Role>;
  updateRole(id: number, role: Partial<InsertRole>): Promise<Role | undefined>;

  // NEW: Chat Messages
  getChatMessages(projectId: number): Promise<ChatMessage[]>;
  saveChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  clearChatMessages(projectId: number): Promise<void>;

  // NEW: Scenarios
  getScenarios(taskId: number): Promise<Scenario[]>;
  saveScenario(scenario: InsertScenario): Promise<Scenario>;
  deleteScenario(id: number): Promise<void>;

  // MVP: Audit Log
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(entityType?: string, entityId?: string): Promise<AuditLog[]>;

  // Budget Logs
  createBudgetLog(log: InsertBudgetLog): Promise<BudgetLog>;
  getBudgetLogs(taskId: number): Promise<BudgetLog[]>;
  updateTaskBudget(taskId: number, newAmount: string, reason: string, changedBy: string, userId?: number): Promise<{ task: Task; log: BudgetLog }>;
}

type TaskUpdateContext = {
  estimatedCostReason?: string;
  actualCostReason?: string;
};

export class MemStorage implements IStorage {
  private projects: Map<number, Project>;
  private tasks: Map<number, Task>;
  private progressUpdates: Map<number, ProgressUpdate>;
  private changeOrders: Map<number, ChangeOrder>;
  private users: Map<number, User>;
  private roles: Map<number, Role>;
  private chatMessages: Map<number, ChatMessage>;
  private scenarios: Map<number, Scenario>;
  private auditLogs: Map<number, AuditLog>;
  private userPreferences: Map<number, UserPreferences>;
  private supportTickets: Map<number, SupportTicket>;
  private userSessions: Map<number, UserSession>;
  private notificationHistory: Map<number, NotificationHistory>;
  private budgetLogs: Map<number, BudgetLog>;
  private currentProjectId: number;
  private currentTaskId: number;
  private currentProgressUpdateId: number;
  private currentChangeOrderId: number;
  private currentUserId: number;
  private currentRoleId: number;
  private currentChatMessageId: number;
  private currentScenarioId: number;
  private currentAuditLogId: number;
  private currentUserPreferencesId: number;
  private currentSupportTicketId: number;
  private currentUserSessionId: number;
  private currentNotificationHistoryId: number;
  private currentBudgetLogId: number;
  
  // Add locks to prevent race conditions in concurrent operations
  private operationLocks: Map<string, Promise<any>> = new Map();
  
  // Add baselines property for in-memory storage
  public baselines: any[] = [];
  private baselinesLoadedFromDisk = false;

  // Helper method to prevent race conditions using locks
  private async withLock<T>(lockKey: string, operation: () => Promise<T>): Promise<T> {
    // If there's already an operation with this key, wait for it
    while (this.operationLocks.has(lockKey)) {
      await this.operationLocks.get(lockKey);
    }
    
    // Create a new promise for this operation
    const operationPromise = operation();
    this.operationLocks.set(lockKey, operationPromise);
    
    try {
      const result = await operationPromise;
      return result;
    } finally {
      // Clean up the lock
      this.operationLocks.delete(lockKey);
    }
  }

  constructor() {
    this.projects = new Map();
    this.tasks = new Map();
    this.progressUpdates = new Map();
    this.changeOrders = new Map();
    this.users = new Map();
    this.roles = new Map();
    this.chatMessages = new Map();
    this.scenarios = new Map();
    this.auditLogs = new Map();
    this.userPreferences = new Map();
    this.supportTickets = new Map();
    this.userSessions = new Map();
    this.notificationHistory = new Map();
    this.budgetLogs = new Map();
    this.currentProjectId = 1;
    this.currentTaskId = 1;
    this.currentProgressUpdateId = 1;
    this.currentChangeOrderId = 1;
    this.currentUserId = 1;
    this.currentRoleId = 1;
    this.currentChatMessageId = 1;
    this.currentScenarioId = 1;
    this.currentAuditLogId = 1;
    this.currentUserPreferencesId = 1;
    this.currentSupportTicketId = 1;
    this.currentUserSessionId = 1;
    this.currentNotificationHistoryId = 1;
    this.currentBudgetLogId = 1;

    // Initialize with sample project
    this.initializeSampleData();
    this.initializeSampleUsersAndRoles();
    this.initializeSampleSessions();
    this.initializeSampleNotifications();
    this.initializeSamplePreferences();
    // Try to load persisted baselines if available
    try { this.loadBaselinesFromDisk(); } catch {}
  }

  private initializeSampleData() {
    const sampleProjects: Project[] = [
      {
        id: 1,
        name: "Brooklyn Heights Renovation",
        description: "Complete renovation of historic brownstone",
        location: "Brooklyn, NY",
        startDate: new Date('2025-01-15'),
        endDate: new Date('2025-11-30'),
        totalBudget: "875000",
        createdAt: new Date(),
      },
      {
        id: 2,
        name: "Manhattan Office Complex",
        description: "Commercial office building construction in Midtown Manhattan",
        location: "Midtown Manhattan, NYC",
        startDate: new Date('2025-03-01'),
        endDate: new Date('2025-12-15'),
        totalBudget: "2400000",
        createdAt: new Date(),
      },

    ];

    sampleProjects.forEach(project => {
      this.projects.set(project.id, project);
    });
    this.currentProjectId = 3;

    const sampleTasks: Task[] = [
      {
        id: 1,
        projectId: 1,
        name: "Permits & Planning",
        description: "Obtain all necessary permits and finalize plans",
        startDate: new Date('2025-01-15'),
        endDate: new Date('2025-02-15'),
        baselineStartDate: new Date('2025-01-15'),
        baselineEndDate: new Date('2025-02-10'),
        estimatedCost: "15000",
        actualCost: "15000",
        progressPercent: 100,
        status: "complete",
        statusOverride: null,
        phase: "Planning",
        contractor: "North River Builders",
        subcontractor: "City Permits LLC",
        dependencies: "",
        lastModifiedBy: "Development Admin",
        lastModifiedAt: new Date('2025-02-14T10:30:00'),
        createdAt: new Date(),
      },
      {
        id: 2,
        projectId: 1,
        name: "Demolition",
        description: "Selective demolition of interior spaces",
        startDate: new Date('2025-02-16'),
        endDate: new Date('2025-03-15'),
        baselineStartDate: new Date('2025-02-11'),
        baselineEndDate: new Date('2025-03-10'),
        estimatedCost: "45000",
        actualCost: "42000",
        progressPercent: 85,
        status: "active",
        statusOverride: null,
        phase: "Demolition",
        contractor: "North River Builders",
        subcontractor: "Metro Demo Inc",
        dependencies: "1",
        lastModifiedBy: "Development Admin",
        lastModifiedAt: new Date('2025-11-05T14:22:00'),
        createdAt: new Date(),
      },
      {
        id: 3,
        projectId: 1,
        name: "Structural Work",
        description: "Foundation and structural improvements",
        startDate: new Date('2025-03-16'),
        endDate: new Date('2025-05-15'),
        baselineStartDate: new Date('2025-03-11'),
        baselineEndDate: new Date('2025-05-01'),
        estimatedCost: "125000",
        actualCost: "95000",
        progressPercent: 35,
        status: "at-risk",
        statusOverride: null,
        phase: "Structural",
        contractor: "North River Builders",
        subcontractor: "Gotham Steel LLC",
        dependencies: "2",
        lastModifiedBy: "Development Admin",
        lastModifiedAt: new Date('2025-11-06T09:15:00'),
        createdAt: new Date(),
      },
      {
        id: 4,
        projectId: 1,
        name: "MEP Installation",
        description: "Mechanical, electrical, and plumbing systems",
        startDate: new Date('2025-05-16'),
        endDate: new Date('2025-07-15'),
        baselineStartDate: new Date('2025-05-02'),
        baselineEndDate: new Date('2025-07-01'),
        estimatedCost: "85000",
        actualCost: "25000",
        progressPercent: 20,
        status: "active",
        statusOverride: null,
        phase: "MEP",
        contractor: "North River Builders",
        subcontractor: "Brooklyn MEP Co",
        dependencies: "3",
        lastModifiedBy: "Development Admin",
        lastModifiedAt: new Date('2025-05-20T11:45:00'),
        createdAt: new Date(),
      },
      {
        id: 5,
        projectId: 1,
        name: "Interior Finishes",
        description: "Flooring, painting, fixtures, and final details",
        startDate: new Date('2025-07-16'),
        endDate: new Date('2025-08-30'),
        baselineStartDate: new Date('2025-07-02'),
        baselineEndDate: new Date('2025-08-15'),
        estimatedCost: "95000",
        actualCost: "0",
        progressPercent: 0,
        status: "scheduled",
        statusOverride: null,
        phase: "Finishes",
        contractor: "North River Builders",
        subcontractor: "Hudson Interiors",
        dependencies: "4",
        lastModifiedBy: "Development Admin",
        lastModifiedAt: new Date('2025-07-01T14:20:00'),
        createdAt: new Date(),
      },
    ];

    // Add sample tasks for additional projects
    const additionalTasks: Task[] = [
      // Project 2: Manhattan Office Complex
      {
        id: 6,
        projectId: 2,
        name: "Site Preparation",
        description: "Excavation and site preparation for foundation",
        startDate: new Date('2025-03-01'),
        endDate: new Date('2025-04-15'),
        baselineStartDate: new Date('2025-03-01'),
        baselineEndDate: new Date('2025-04-10'),
        estimatedCost: "180000",
        actualCost: "95000",
        progressPercent: 60,
        status: "active",
        statusOverride: null,
        phase: "Planning",
        contractor: "Hudson Bay Construction",
        subcontractor: "Empire Earthworks",
        dependencies: "",
        lastModifiedBy: "Development Admin",
        lastModifiedAt: new Date('2025-03-10T16:30:00'),
        createdAt: new Date(),
      },
      {
        id: 7,
        projectId: 2,
        name: "Foundation & Structure",
        description: "Concrete foundation and steel frame construction",
        startDate: new Date('2025-04-16'),
        endDate: new Date('2025-08-30'),
        baselineStartDate: new Date('2025-04-11'),
        baselineEndDate: new Date('2025-08-15'),
        estimatedCost: "850000",
        actualCost: "0",
        progressPercent: 0,
        status: "scheduled",
        statusOverride: null,
        phase: "Structural",
        contractor: "Hudson Bay Construction",
        subcontractor: "Metro Steel Partners",
        dependencies: "6",
        lastModifiedBy: "Development Admin",
        lastModifiedAt: new Date('2025-04-12T09:00:00'),
        createdAt: new Date(),
      },

    ];

    const allTasks = [...sampleTasks, ...additionalTasks];
    allTasks.forEach(task => {
      this.tasks.set(task.id, task);
    });
    this.currentTaskId = 8;

    const sampleChangeOrders: ChangeOrder[] = [];

    sampleChangeOrders.forEach(order => {
      this.changeOrders.set(order.id, order);
    });
    this.currentChangeOrderId = 1;
  }

  // ---------------- Baseline Persistence (file-based) ----------------
  loadBaselinesFromDisk() {
    if (this.baselinesLoadedFromDisk) return;
    try {
      const file = path.join(process.cwd(), 'server', 'data', 'baselines.json');
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file, 'utf-8');
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) this.baselines = arr;
      }
    } catch (error) {
      console.error('Failed to load baselines from disk:', error);
    }
    this.baselinesLoadedFromDisk = true;
  }

  async saveBaselinesToDisk() {
    try {
      const dir = path.join(process.cwd(), 'server', 'data');
      const file = path.join(dir, 'baselines.json');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(this.baselines, null, 2), 'utf-8');
    } catch (error) {
      console.error('Failed to save baselines to disk:', error);
    }
  }

  // Projects
  async getProject(id: number): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async getAllProjects(): Promise<Project[]> {
    return Array.from(this.projects.values());
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    return this.withLock('project-creation', async () => {
      const id = this.currentProjectId++;
      const project: Project = {
        ...insertProject,
        id,
        createdAt: new Date(),
      };
      this.projects.set(id, project);
      return project;
    });
  }

  async updateProject(id: number, updateData: Partial<InsertProject>): Promise<Project | undefined> {
    const project = this.projects.get(id);
    if (!project) return undefined;

    const updatedProject = { ...project, ...updateData };
    this.projects.set(id, updatedProject);
    return updatedProject;
  }

  // Tasks
  async getTask(id: number): Promise<Task | undefined> {
    return this.tasks.get(id);
  }

  async getTasksByProject(projectId: number): Promise<Task[]> {
    return Array.from(this.tasks.values()).filter(task => task.projectId === projectId);
  }

  async createTask(insertTask: InsertTask): Promise<Task> {
    return this.withLock('task-creation', async () => {
      const id = this.currentTaskId++;
      const task: Task = {
        ...insertTask,
        id,
        createdAt: new Date(),
        baselineStartDate: null,
        baselineEndDate: null,
        dependencies: insertTask.dependencies || null,
        statusOverride: insertTask.statusOverride || null,
        phase: insertTask.phase || "Other",
        contractor: insertTask.contractor ?? null,
        subcontractor: insertTask.subcontractor ?? null,
        lastModifiedBy: null,
        lastModifiedAt: null,
      };
      this.tasks.set(id, task);
      return task;
    });
  }

  async updateTask(
    id: number,
    updateData: Partial<InsertTask>,
    modifiedBy?: string,
    userId?: number,
    context?: TaskUpdateContext
  ): Promise<Task | undefined> {
    const task = this.tasks.get(id);
    if (!task) return undefined;

    const oldStatus = task.status;
    const oldProgress = task.progressPercent ?? 0;
    const oldEstimatedCost = task.estimatedCost;
    const oldActualCost = task.actualCost;
    
    console.log('🔧 UPDATE TASK:', {
      taskId: id,
      updateData,
      oldEstimatedCost,
      oldActualCost,
      newEstimatedCost: updateData.estimatedCost,
      newActualCost: updateData.actualCost
    });

    // Apply the updates
    const updatedTask = { ...task, ...updateData };
    
    // Business Logic: Auto-update status based on progress
    if (updateData.progressPercent !== undefined) {
      if (updateData.progressPercent >= 100) {
        // Task is complete - automatically set status to complete
        updatedTask.status = 'complete';
      } else if (updateData.progressPercent > 0 && task.status === 'scheduled') {
        // Task has started - automatically set status to active
        updatedTask.status = 'active';
      }
    }
    
    // Track who modified the task and when - only if modifiedBy is provided
    if (modifiedBy) {
      updatedTask.lastModifiedBy = modifiedBy;
      updatedTask.lastModifiedAt = new Date();
    }
    
    this.tasks.set(id, updatedTask);

    // Audit logging for status changes
    if (updatedTask.status !== oldStatus) {
      await this.createAuditLog({
        entityType: 'Task',
        entityId: id.toString(),
        action: 'STATUS_CHANGE',
        oldValue: oldStatus,
        newValue: updatedTask.status,
        userId: userId ?? null,
      });
    }

    // Audit logging for progress changes
    if (updateData.progressPercent !== undefined && updateData.progressPercent !== oldProgress) {
      await this.createAuditLog({
        entityType: 'Task',
        entityId: id.toString(),
        action: 'PROGRESS_UPDATE',
        oldValue: oldProgress.toString(),
        newValue: updateData.progressPercent.toString(),
        userId: userId ?? null,
      });
    }

    if (updateData.estimatedCost !== undefined && updateData.estimatedCost !== oldEstimatedCost) {
      const previousAmount = oldEstimatedCost ?? "0";
      const nextAmount = updateData.estimatedCost ?? "0";
      const changeAmount = (parseFloat(nextAmount) - parseFloat(previousAmount)).toString();

      console.log('💰 CREATING BUDGET LOG (estimatedCost):', {
        taskId: id,
        previousAmount,
        nextAmount,
        changeAmount,
        reason: "Manual update via task edit"
      });

      await this.createBudgetLog({
        taskId: id,
        previousAmount,
        newAmount: nextAmount,
        changeAmount,
        reason: context?.estimatedCostReason || "Manual update via task edit",
        changedBy: modifiedBy || "System",
      });

      await this.createAuditLog({
        entityType: 'Task',
        entityId: id.toString(),
        action: 'BUDGET_UPDATE',
        oldValue: previousAmount,
        newValue: nextAmount,
        userId: userId ?? null,
      });
    }

    if (updateData.actualCost !== undefined && updateData.actualCost !== oldActualCost) {
      // Create budget log for actual cost changes (expense tracking)
      const previousActual = oldActualCost ?? "0";
      const nextActual = updateData.actualCost?.toString() ?? "0";
      const changeAmount = (parseFloat(nextActual) - parseFloat(previousActual)).toString();
      
      console.log('💸 CREATING BUDGET LOG (actualCost):', {
        taskId: id,
        previousAmount: previousActual,
        newAmount: nextActual,
        changeAmount,
      });
      
      await this.createBudgetLog({
        taskId: id,
        previousAmount: previousActual,
        newAmount: nextActual,
        changeAmount,
        reason:
          context?.actualCostReason ||
          `Actual cost updated from $${parseFloat(previousActual).toFixed(2)} to $${parseFloat(nextActual).toFixed(2)}`,
        changedBy: modifiedBy || "System",
      });
      
      await this.createAuditLog({
        entityType: 'Task',
        entityId: id.toString(),
        action: 'ACTUAL_COST_UPDATE',
        oldValue: (oldActualCost ?? "0").toString(),
        newValue: updateData.actualCost.toString(),
        userId: userId ?? null,
      });
    }

    return updatedTask;
  }

  async deleteTask(id: number): Promise<boolean> {
    return this.tasks.delete(id);
  }

  // Progress Updates
  async getProgressUpdate(id: number): Promise<ProgressUpdate | undefined> {
    return this.progressUpdates.get(id);
  }

  async getProgressUpdatesByTask(taskId: number): Promise<ProgressUpdate[]> {
    return Array.from(this.progressUpdates.values())
      .filter(update => update.taskId === taskId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async createProgressUpdate(insertUpdate: InsertProgressUpdate, userId?: number): Promise<ProgressUpdate> {
    const task = this.tasks.get(insertUpdate.taskId);
    const previousProgress = task?.progressPercent ?? 0;
    const previousStatus = task?.status ?? null;
    const previousActualCost = task?.actualCost ?? "0";
    const id = this.currentProgressUpdateId++;
    const update: ProgressUpdate = {
      ...insertUpdate,
      notes: insertUpdate.notes || null,
      id,
      updatedAt: new Date(),
    };
    this.progressUpdates.set(id, update);

    // Update the task's progress and actual cost
    if (task) {
      const updatedTask = {
        ...task,
        progressPercent: insertUpdate.progressPercent,
        actualCost: insertUpdate.actualCost || task.actualCost,
      };

      if (insertUpdate.progressPercent >= 100) {
        updatedTask.status = 'complete';
      } else if (insertUpdate.progressPercent > 0 && task.status === 'scheduled') {
        updatedTask.status = 'active';
      }

      this.tasks.set(task.id, updatedTask);

      if (previousStatus !== null && updatedTask.status !== previousStatus) {
        await this.createAuditLog({
          entityType: 'Task',
          entityId: task.id.toString(),
          action: 'STATUS_CHANGE',
          oldValue: previousStatus,
          newValue: updatedTask.status,
          userId: userId ?? null,
        });
      }

      if (insertUpdate.actualCost && insertUpdate.actualCost !== previousActualCost) {
        await this.createAuditLog({
          entityType: 'Task',
          entityId: task.id.toString(),
          action: 'ACTUAL_COST_UPDATE',
          oldValue: previousActualCost.toString(),
          newValue: insertUpdate.actualCost.toString(),
          userId: userId ?? null,
        });
      }
    }

    if (insertUpdate.progressPercent !== previousProgress) {
      await this.createAuditLog({
        entityType: 'Task',
        entityId: insertUpdate.taskId.toString(),
        action: 'PROGRESS_UPDATE',
        oldValue: previousProgress.toString(),
        newValue: insertUpdate.progressPercent.toString(),
        userId: userId ?? null,
      });
    }

    return update;
  }

  // Change Orders
  async getChangeOrder(id: number): Promise<ChangeOrder | undefined> {
    return this.changeOrders.get(id);
  }

  async getChangeOrdersByProject(projectId: number): Promise<ChangeOrder[]> {
    return Array.from(this.changeOrders.values()).filter(order => order.projectId === projectId);
  }

  async createChangeOrder(changeOrderData: InsertChangeOrder): Promise<ChangeOrder> {
    const changeOrder: ChangeOrder = {
      id: this.currentChangeOrderId++,
      projectId: changeOrderData.projectId,
      taskId: changeOrderData.taskId ?? null,
      title: changeOrderData.title,
      reference: changeOrderData.reference ?? null,
      status: changeOrderData.status ?? "pending",
      type: changeOrderData.type ?? "scope",
      amount: changeOrderData.amount,
      submittedDate: changeOrderData.submittedDate ?? new Date(),
      decisionDate: changeOrderData.decisionDate ?? null,
      requestedBy: changeOrderData.requestedBy ?? null,
      owner: changeOrderData.owner ?? null,
      riskLevel: changeOrderData.riskLevel ?? "medium",
      scheduleImpactDays: changeOrderData.scheduleImpactDays ?? 0,
      description: changeOrderData.description ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.changeOrders.set(changeOrder.id, changeOrder);
    return changeOrder;
  }

  async updateChangeOrder(id: number, changeOrderData: Partial<InsertChangeOrder>, userId?: number): Promise<ChangeOrder | undefined> {
    const existingOrder = this.changeOrders.get(id);
    if (!existingOrder) return undefined;

    const oldStatus = existingOrder.status;
    const oldAmount = existingOrder.amount;

    const updatedOrder: ChangeOrder = {
      ...existingOrder,
      ...changeOrderData,
      taskId: changeOrderData.taskId ?? existingOrder.taskId,
      reference: changeOrderData.reference !== undefined ? changeOrderData.reference : existingOrder.reference,
      status: changeOrderData.status ?? existingOrder.status,
      type: changeOrderData.type ?? existingOrder.type,
      amount: changeOrderData.amount ?? existingOrder.amount,
      submittedDate: changeOrderData.submittedDate ?? existingOrder.submittedDate,
      decisionDate: changeOrderData.decisionDate ?? existingOrder.decisionDate,
      requestedBy: changeOrderData.requestedBy !== undefined ? changeOrderData.requestedBy : existingOrder.requestedBy,
      owner: changeOrderData.owner !== undefined ? changeOrderData.owner : existingOrder.owner,
      riskLevel: changeOrderData.riskLevel ?? existingOrder.riskLevel,
      scheduleImpactDays: changeOrderData.scheduleImpactDays ?? existingOrder.scheduleImpactDays,
      description: changeOrderData.description !== undefined ? changeOrderData.description : existingOrder.description,
      updatedAt: new Date(),
    };

    this.changeOrders.set(id, updatedOrder);

    if (changeOrderData.status && changeOrderData.status !== oldStatus) {
      await this.createAuditLog({
        entityType: 'ChangeOrder',
        entityId: id.toString(),
        action: 'STATUS_CHANGE',
        oldValue: oldStatus,
        newValue: changeOrderData.status,
        userId: userId ?? null,
      });

      // Also log to Task
      if (updatedOrder.taskId) {
        await this.createAuditLog({
          entityType: 'Task',
          entityId: updatedOrder.taskId.toString(),
          action: 'CHANGE_ORDER_STATUS',
          oldValue: oldStatus,
          newValue: changeOrderData.status,
          userId: userId ?? null,
        });
      }
    }

    if (changeOrderData.amount && changeOrderData.amount !== oldAmount) {
      await this.createAuditLog({
        entityType: 'ChangeOrder',
        entityId: id.toString(),
        action: 'AMOUNT_CHANGE',
        oldValue: oldAmount.toString(),
        newValue: changeOrderData.amount.toString(),
        userId: userId ?? null,
      });

      // Also log to Task
      if (updatedOrder.taskId) {
        await this.createAuditLog({
          entityType: 'Task',
          entityId: updatedOrder.taskId.toString(),
          action: 'CHANGE_ORDER_AMOUNT',
          oldValue: oldAmount.toString(),
          newValue: changeOrderData.amount.toString(),
          userId: userId ?? null,
        });
      }
    }

    return updatedOrder;
  }

  async deleteChangeOrder(id: number): Promise<boolean> {
    return this.changeOrders.delete(id);
  }

  // Dashboard Data
  async getProjectDashboard(projectId: number): Promise<{ project: Project; tasks: Task[]; changeOrders: ChangeOrder[] } | undefined> {
    const project = await this.getProject(projectId);
    if (!project) return undefined;
    
    const tasks = await this.getTasksByProject(projectId);
    const changeOrders = await this.getChangeOrdersByProject(projectId);
    return { project, tasks, changeOrders };
  }

  // =========================================================================
  // NEW: User Management Implementation
  // =========================================================================

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async createUser(userData: InsertUser): Promise<User> {
    const user: User = {
      id: this.currentUserId++,
      name: userData.name,
      email: userData.email,
      status: userData.status || "active",
      roleId: userData.roleId || null,
      lastActive: new Date(),
      createdAt: new Date(),
      // Convert undefined to null for all optional fields
      firstName: userData.firstName || null,
      lastName: userData.lastName || null,
      phone: userData.phone || null,
      title: userData.title || null,
      department: userData.department || null,
      location: userData.location || null,
      bio: userData.bio || null,
      timezone: userData.timezone || "America/New_York",
      avatar: userData.avatar || null,
    };
    this.users.set(user.id, user);
    return user;
  }

  async updateUser(id: number, userData: Partial<InsertUser>): Promise<User | undefined> {
    const existingUser = this.users.get(id);
    if (!existingUser) return undefined;

    const updatedUser: User = {
      ...existingUser,
      ...userData,
      lastActive: new Date(),
      // Ensure optional fields are handled properly
      firstName: userData.firstName !== undefined ? userData.firstName : existingUser.firstName,
      lastName: userData.lastName !== undefined ? userData.lastName : existingUser.lastName,
      phone: userData.phone !== undefined ? userData.phone : existingUser.phone,
      title: userData.title !== undefined ? userData.title : existingUser.title,
      department: userData.department !== undefined ? userData.department : existingUser.department,
      location: userData.location !== undefined ? userData.location : existingUser.location,
      bio: userData.bio !== undefined ? userData.bio : existingUser.bio,
      timezone: userData.timezone !== undefined ? userData.timezone : existingUser.timezone,
      avatar: userData.avatar !== undefined ? userData.avatar : existingUser.avatar,
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async deleteUser(id: number): Promise<void> {
    this.users.delete(id);
    // Also delete user preferences
    const userPrefs = Array.from(this.userPreferences.entries())
      .find(([_, prefs]) => prefs.userId === id);
    if (userPrefs) {
      this.userPreferences.delete(userPrefs[0]);
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.email === email);
  }

  // =========================================================================
  // NEW: Role Management Implementation
  // =========================================================================

  async getAllRoles(): Promise<Role[]> {
    return Array.from(this.roles.values());
  }

  async createRole(roleData: InsertRole): Promise<Role> {
    const role: Role = {
      id: this.currentRoleId++,
      ...roleData,
      createdAt: new Date(),
    };
    this.roles.set(role.id, role);
    return role;
  }

  async updateRole(id: number, roleData: Partial<InsertRole>): Promise<Role | undefined> {
    const existingRole = this.roles.get(id);
    if (!existingRole) return undefined;

    const updatedRole: Role = {
      ...existingRole,
      ...roleData,
    };
    this.roles.set(id, updatedRole);
    return updatedRole;
  }

  // =========================================================================
  // NEW: Chat Message Implementation
  // =========================================================================

  async getChatMessages(projectId: number): Promise<ChatMessage[]> {
    return Array.from(this.chatMessages.values())
      .filter(msg => msg.projectId === projectId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async saveChatMessage(messageData: InsertChatMessage): Promise<ChatMessage> {
    const message: ChatMessage = {
      id: this.currentChatMessageId++,
      ...messageData,
      projectId: messageData.projectId || null,
      userId: messageData.userId || null,
      context: messageData.context || null,
      createdAt: new Date(),
    };
    this.chatMessages.set(message.id, message);
    return message;
  }

  async clearChatMessages(projectId: number): Promise<void> {
    const messagesToDelete = Array.from(this.chatMessages.entries())
      .filter(([_, msg]) => msg.projectId === projectId)
      .map(([id, _]) => id);
    
    messagesToDelete.forEach(id => this.chatMessages.delete(id));
  }

  // =========================================================================
  // NEW: Scenario Analysis Implementation
  // =========================================================================

  async getScenarios(taskId: number): Promise<Scenario[]> {
    return Array.from(this.scenarios.values())
      .filter(scenario => scenario.taskId === taskId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async saveScenario(scenarioData: InsertScenario): Promise<Scenario> {
    const scenario: Scenario = {
      id: this.currentScenarioId++,
      ...scenarioData,
      description: scenarioData.description || null,
      createdBy: scenarioData.createdBy || null,
      createdAt: new Date(),
    };
    this.scenarios.set(scenario.id, scenario);
    return scenario;
  }

  async deleteScenario(id: number): Promise<void> {
    this.scenarios.delete(id);
  }

  // Initialize sample users and roles
  private initializeSampleUsersAndRoles() {
    // Sample roles
    const sampleRoles: Role[] = [
      {
        id: 1,
        name: "Project Manager",
        description: "Full project management access with all permissions",
        permissions: JSON.stringify(["create", "read", "update", "delete", "manage_users", "approve_budgets"]),
        createdAt: new Date(),
      },
      {
        id: 2,
        name: "Engineer",
        description: "Technical tasks and schedule management",
        permissions: JSON.stringify(["create", "read", "update", "view_reports"]),
        createdAt: new Date(),
      },
      {
        id: 3,
        name: "Contributor",
        description: "Basic task updates and progress reporting",
        permissions: JSON.stringify(["read", "update_progress"]),
        createdAt: new Date(),
      },
    ];

    // Sample users
    const sampleUsers: User[] = [
      {
        id: 1,
        name: "Sarah Chen",
        email: "sarah.chen@company.com",
        roleId: 1,
        status: "active",
        lastActive: new Date(),
        createdAt: new Date(),
        firstName: "Sarah",
        lastName: "Chen",
        phone: "+1 (555) 123-4567",
        title: "Senior Project Manager",
        department: "Construction Management",
        location: "New York, NY",
        bio: "Experienced project manager specializing in construction and real estate development projects.",
        timezone: "America/New_York",
        avatar: null,
      },
      {
        id: 2,
        name: "Mike Rodriguez",
        email: "mike.rodriguez@company.com", 
        roleId: 2,
        status: "active",
        lastActive: new Date(),
        createdAt: new Date(),
        firstName: "Mike",
        lastName: "Rodriguez",
        phone: "+1 (555) 234-5678",
        title: "Senior Engineer",
        department: "Engineering",
        location: "Brooklyn, NY",
        bio: "Technical expert with focus on structural and systems engineering.",
        timezone: "America/New_York",
        avatar: null,
      },
      {
        id: 3,
        name: "Emma Wilson",
        email: "emma.wilson@company.com",
        roleId: 3,
        status: "active",
        lastActive: new Date(),
        createdAt: new Date(),
        firstName: "Emma",
        lastName: "Wilson",
        phone: "+1 (555) 345-6789",
        title: "Site Coordinator",
        department: "Field Operations",
        location: "Manhattan, NY",
        bio: "On-site coordinator ensuring project progress and quality standards.",
        timezone: "America/New_York",
        avatar: null,
      },
      {
        id: 4,
        name: "David Park",
        email: "david.park@company.com",
        roleId: 2,
        status: "inactive",
        lastActive: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
        createdAt: new Date(),
        firstName: "David",
        lastName: "Park",
        phone: null,
        title: "Engineer",
        department: "Engineering",
        location: "Queens, NY",
        bio: null,
        timezone: "America/New_York",
        avatar: null,
      },
    ];

    // Store sample data
    sampleRoles.forEach(role => this.roles.set(role.id, role));
    sampleUsers.forEach(user => this.users.set(user.id, user));

    // Update counters
    this.currentRoleId = Math.max(...sampleRoles.map(r => r.id)) + 1;
    this.currentUserId = Math.max(...sampleUsers.map(u => u.id)) + 1;
  }

  // =========================================================================
  // NEW: User Preferences Implementation
  // =========================================================================

  async getUserPreferences(userId: number): Promise<UserPreferences | undefined> {
    return Array.from(this.userPreferences.values())
      .find(prefs => prefs.userId === userId);
  }

  async updateUserPreferences(userId: number, preferencesData: Partial<InsertUserPreferences>): Promise<UserPreferences> {
    let existingPrefs = await this.getUserPreferences(userId);
    
    if (existingPrefs) {
      // Update existing preferences
      const updatedPrefs: UserPreferences = {
        ...existingPrefs,
        ...preferencesData,
        updatedAt: new Date(),
      };
      this.userPreferences.set(existingPrefs.id, updatedPrefs);
      return updatedPrefs;
    } else {
      // Create new preferences
      const newPrefs: UserPreferences = {
        id: this.currentUserPreferencesId++,
        userId,
        language: "en",
        dateFormat: "MM/dd/yyyy",
        currency: "USD",
        theme: "system",
        compactMode: false,
        showTutorials: true,
        autoSave: true,
        emailDigest: "weekly",
        defaultView: "dashboard",
        twoFactorEnabled: false,
        emailNotifications: true,
        loginAlerts: true,
        sessionTimeout: true,
        emailProjectUpdates: true,
        emailTaskDeadlines: true,
        emailBudgetAlerts: false,
        emailSystemUpdates: true,
        emailWeeklyReports: true,
        emailMonthlyReports: false,
        emailTeamInvites: true,
        emailSecurityAlerts: true,
        pushProjectUpdates: false,
        pushTaskDeadlines: true,
        pushBudgetAlerts: true,
        pushSystemUpdates: false,
        pushTeamInvites: true,
        pushSecurityAlerts: true,
        notificationFrequency: "realtime",
        reportFrequency: "weekly",
        createdAt: new Date(),
        updatedAt: new Date(),
        ...preferencesData,
      };
      this.userPreferences.set(newPrefs.id, newPrefs);
      return newPrefs;
    }
  }

  // =========================================================================
  // NEW: Support Tickets Implementation
  // =========================================================================

  async getAllSupportTickets(): Promise<SupportTicket[]> {
    return Array.from(this.supportTickets.values())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getSupportTicketsByUser(userId: number): Promise<SupportTicket[]> {
    return Array.from(this.supportTickets.values())
      .filter(ticket => ticket.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createSupportTicket(ticketData: InsertSupportTicket): Promise<SupportTicket> {
    const ticket: SupportTicket = {
      id: this.currentSupportTicketId++,
      ...ticketData,
      userId: ticketData.userId || null,
      status: "open",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.supportTickets.set(ticket.id, ticket);
    return ticket;
  }

  async updateSupportTicket(id: number, ticketData: Partial<InsertSupportTicket>): Promise<SupportTicket | undefined> {
    const existingTicket = this.supportTickets.get(id);
    if (!existingTicket) return undefined;

    const updatedTicket: SupportTicket = {
      ...existingTicket,
      ...ticketData,
      updatedAt: new Date(),
    };
    this.supportTickets.set(id, updatedTicket);
    return updatedTicket;
  }

  // =========================================================================
  // NEW: User Sessions Implementation
  // =========================================================================

  async getUserSessions(userId: number): Promise<UserSession[]> {
    return Array.from(this.userSessions.values())
      .filter(session => session.userId === userId)
      .sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());
  }

  async createUserSession(sessionData: InsertUserSession): Promise<UserSession> {
    const session: UserSession = {
      id: this.currentUserSessionId++,
      userId: sessionData.userId,
      deviceInfo: sessionData.deviceInfo,
      location: sessionData.location ?? null,
      ipAddress: sessionData.ipAddress ?? null,
      isActive: true,
      lastActivity: new Date(),
      createdAt: new Date(),
    };
    this.userSessions.set(session.id, session);
    return session;
  }

  async updateUserSession(id: number, sessionData: Partial<InsertUserSession>): Promise<UserSession | undefined> {
    const existingSession = this.userSessions.get(id);
    if (!existingSession) return undefined;

    const updatedSession: UserSession = {
      ...existingSession,
      ...sessionData,
      lastActivity: new Date(),
    };
    this.userSessions.set(id, updatedSession);
    return updatedSession;
  }

  async terminateUserSession(id: number): Promise<void> {
    const session = this.userSessions.get(id);
    if (session) {
      const updatedSession: UserSession = {
        ...session,
        isActive: false,
        lastActivity: new Date(),
      };
      this.userSessions.set(id, updatedSession);
    }
  }

  async terminateAllUserSessionsExcept(userId: number, currentSessionId: number): Promise<void> {
    for (const [id, session] of this.userSessions.entries()) {
      if (session.userId === userId && id !== currentSessionId && session.isActive) {
        const updatedSession: UserSession = {
          ...session,
          isActive: false,
          lastActivity: new Date(),
        };
        this.userSessions.set(id, updatedSession);
      }
    }
  }

  // =========================================================================
  // NEW: Notification History Implementation
  // =========================================================================

  async getNotificationHistory(userId: number): Promise<NotificationHistory[]> {
    return Array.from(this.notificationHistory.values())
      .filter(notification => notification.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createNotification(notificationData: InsertNotificationHistory): Promise<NotificationHistory> {
    const notification: NotificationHistory = {
      id: this.currentNotificationHistoryId++,
      ...notificationData,
      isRead: false,
      createdAt: new Date(),
    };
    this.notificationHistory.set(notification.id, notification);
    return notification;
  }

  async markNotificationAsRead(id: number): Promise<NotificationHistory | undefined> {
    const notification = this.notificationHistory.get(id);
    if (!notification) return undefined;

    const updatedNotification: NotificationHistory = {
      ...notification,
      isRead: true,
    };
    this.notificationHistory.set(id, updatedNotification);
    return updatedNotification;
  }

  async markAllNotificationsAsRead(userId: number): Promise<void> {
    for (const [id, notification] of this.notificationHistory.entries()) {
      if (notification.userId === userId && !notification.isRead) {
        const updatedNotification: NotificationHistory = {
          ...notification,
          isRead: true,
        };
        this.notificationHistory.set(id, updatedNotification);
      }
    }
  }

  // Initialize sample preferences for existing users
  private initializeSamplePreferences() {
    const samplePreferences: UserPreferences[] = [
      {
        id: 1,
        userId: 1, // Sarah Chen
        language: "en",
        dateFormat: "MM/dd/yyyy",
        currency: "USD",
        theme: "light",
        compactMode: false,
        showTutorials: false, // Experienced user
        autoSave: true,
        emailDigest: "daily",
        defaultView: "dashboard",
        twoFactorEnabled: true, // Project manager has 2FA
        emailNotifications: true,
        loginAlerts: true,
        sessionTimeout: true,
        emailProjectUpdates: true,
        emailTaskDeadlines: true,
        emailBudgetAlerts: true,
        emailSystemUpdates: true,
        emailWeeklyReports: true,
        emailMonthlyReports: true,
        emailTeamInvites: true,
        emailSecurityAlerts: true,
        pushProjectUpdates: true,
        pushTaskDeadlines: true,
        pushBudgetAlerts: true,
        pushSystemUpdates: false,
        pushTeamInvites: true,
        pushSecurityAlerts: true,
        notificationFrequency: "realtime",
        reportFrequency: "weekly",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 2,
        userId: 2, // Mike Rodriguez
        language: "en",
        dateFormat: "MM/dd/yyyy",
        currency: "USD",
        theme: "dark",
        compactMode: true, // Engineer prefers compact
        showTutorials: true,
        autoSave: true,
        emailDigest: "weekly",
        defaultView: "schedule", // Engineer starts with schedule
        twoFactorEnabled: false,
        emailNotifications: true,
        loginAlerts: true,
        sessionTimeout: true,
        emailProjectUpdates: true,
        emailTaskDeadlines: true,
        emailBudgetAlerts: false,
        emailSystemUpdates: false,
        emailWeeklyReports: true,
        emailMonthlyReports: false,
        emailTeamInvites: true,
        emailSecurityAlerts: true,
        pushProjectUpdates: false,
        pushTaskDeadlines: true,
        pushBudgetAlerts: false,
        pushSystemUpdates: false,
        pushTeamInvites: false,
        pushSecurityAlerts: true,
        notificationFrequency: "hourly",
        reportFrequency: "weekly",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    samplePreferences.forEach(prefs => this.userPreferences.set(prefs.id, prefs));
    this.currentUserPreferencesId = Math.max(...samplePreferences.map(p => p.id)) + 1;
  }

  // Initialize sample user sessions
  private initializeSampleSessions() {
    const sampleSessions: UserSession[] = [
      {
        id: 1,
        userId: 1, // Sarah Chen
        deviceInfo: "Chrome on Windows",
        location: "New York, NY",
        ipAddress: "192.168.1.100",
        isActive: true,
        lastActivity: new Date(),
        createdAt: new Date(Date.now() - 2 * 60 * 1000), // 2 minutes ago
      },
      {
        id: 2,
        userId: 1, // Sarah Chen - previous session
        deviceInfo: "Chrome on Windows",
        location: "New York, NY",
        ipAddress: "192.168.1.100",
        isActive: false,
        lastActivity: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000), // 4 hours ago
      },
      {
        id: 3,
        userId: 1, // Sarah Chen - mobile session
        deviceInfo: "Safari on iPhone",
        location: "New York, NY",
        ipAddress: "192.168.1.101",
        isActive: false,
        lastActivity: new Date(Date.now() - 24 * 60 * 60 * 1000), // Yesterday
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000), // Yesterday
      },
      {
        id: 4,
        userId: 2, // Mike Rodriguez
        deviceInfo: "Edge on Windows",
        location: "Brooklyn, NY",
        ipAddress: "10.0.0.50",
        isActive: true,
        lastActivity: new Date(Date.now() - 15 * 60 * 1000), // 15 minutes ago
        createdAt: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
      },
    ];

    sampleSessions.forEach(session => this.userSessions.set(session.id, session));
    this.currentUserSessionId = Math.max(...sampleSessions.map(s => s.id)) + 1;
  }

  // Initialize sample notification history
  private initializeSampleNotifications() {
    const sampleNotifications: NotificationHistory[] = [
      {
        id: 1,
        userId: 1, // Sarah Chen
        type: "task",
        title: "Task deadline approaching",
        message: "Demolition task is due in 2 days",
        isRead: false,
        createdAt: new Date(Date.now() - 5 * 60 * 1000), // 5 minutes ago
      },
      {
        id: 2,
        userId: 1,
        type: "budget",
        title: "Budget threshold reached",
        message: "Brooklyn Heights project has reached 75% of budget",
        isRead: true,
        createdAt: new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
      },
      {
        id: 3,
        userId: 1,
        type: "system",
        title: "Weekly report generated",
        message: "Your weekly project summary is ready to view",
        isRead: false,
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
      },
      {
        id: 4,
        userId: 1,
        type: "team",
        title: "Team member added",
        message: "Mike Rodriguez was added to Brooklyn Heights project",
        isRead: true,
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
      },
      {
        id: 5,
        userId: 2, // Mike Rodriguez
        type: "task",
        title: "Task assigned",
        message: "You have been assigned to MEP Installation task",
        isRead: false,
        createdAt: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
      },
      {
        id: 6,
        userId: 2,
        type: "security",
        title: "Login from new device",
        message: "New login detected from Edge on Windows",
        isRead: true,
        createdAt: new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
      },
    ];

    sampleNotifications.forEach(notification => this.notificationHistory.set(notification.id, notification));
    this.currentNotificationHistoryId = Math.max(...sampleNotifications.map(n => n.id)) + 1;
  }

  // MVP: Audit Log Implementation
  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const newLog: AuditLog = {
      id: this.currentAuditLogId++,
      timestamp: new Date(),
      ...log,
      userId: log.userId || null,
      oldValue: log.oldValue || null,
      newValue: log.newValue || null,
    };
    
    this.auditLogs.set(newLog.id, newLog);
    return newLog;
  }

  async getAuditLogs(entityType?: string, entityId?: string): Promise<AuditLog[]> {
    const allLogs = Array.from(this.auditLogs.values());
    
    if (!entityType && !entityId) {
      return allLogs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    }
    
    return allLogs
      .filter(log => {
        if (entityType && log.entityType !== entityType) return false;
        if (entityId && log.entityId !== entityId) return false;
        return true;
      })
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  // Budget Logs
  async createBudgetLog(logData: InsertBudgetLog): Promise<BudgetLog> {
    const log: BudgetLog = {
      id: this.currentBudgetLogId++,
      taskId: logData.taskId,
      previousAmount: logData.previousAmount,
      newAmount: logData.newAmount,
      changeAmount: logData.changeAmount,
      reason: logData.reason || null,
      changedBy: logData.changedBy || null,
      createdAt: new Date(),
    };
    this.budgetLogs.set(log.id, log);
    return log;
  }

  async getBudgetLogs(taskId: number): Promise<BudgetLog[]> {
    return Array.from(this.budgetLogs.values())
      .filter(log => log.taskId === taskId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async updateTaskBudget(taskId: number, newAmount: string, reason: string, changedBy: string, userId?: number): Promise<{ task: Task; log: BudgetLog }> {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error("Task not found");
    }

    const previousAmount = task.estimatedCost || "0";
    const previousValue = parseFloat(previousAmount);
    const nextValue = parseFloat(newAmount);
    const changeAmount = (nextValue - previousValue).toString();

    const updatedTask: Task = {
      ...task,
      estimatedCost: newAmount,
    };
    this.tasks.set(taskId, updatedTask);

    const log = await this.createBudgetLog({
      taskId,
      previousAmount,
      newAmount,
      changeAmount,
      reason,
      changedBy,
    });

    await this.createAuditLog({
      entityType: 'Task',
      entityId: taskId.toString(),
      action: 'BUDGET_UPDATE',
      oldValue: previousAmount,
      newValue: newAmount,
      userId: userId ?? null,
    });

    return { task: updatedTask, log };
  }
}

export const storage = new MemStorage();
