import fs from "node:fs";
import path from "node:path";
import { organizations, projects, tasks, progressUpdates, changeOrders, users, roles, chatMessages, scenarios, auditLog, userPreferences, supportTickets, userSessions, notificationHistory, budgetLogs, baselineSnapshots, type Organization, type Project, type Task, type ProgressUpdate, type ChangeOrder, type User, type Role, type ChatMessage, type Scenario, type AuditLog, type UserPreferences, type SupportTicket, type UserSession, type NotificationHistory, type BudgetLog, type BaselineSnapshot, type InsertBaselineSnapshot, type InsertProject, type InsertTask, type InsertProgressUpdate, type InsertChangeOrder, type InsertUser, type InsertRole, type InsertChatMessage, type InsertScenario, type InsertAuditLog, type InsertUserPreferences, type InsertSupportTicket, type InsertUserSession, type InsertNotificationHistory, type InsertBudgetLog } from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { computeAuditEntryHash } from "./lib/audit-chain";

export interface IStorage {
  // Projects
  getProject(id: number): Promise<Project | undefined>;
  getAllProjects(): Promise<Project[]>;
  getProjectsByOrganization(
    organizationId: number,
    options?: { limit?: number; offset?: number },
  ): Promise<Project[]>;
  createProject(project: InsertProject, organizationId: number): Promise<Project>;
  updateProject(id: number, project: Partial<InsertProject>, userId?: number): Promise<Project | undefined>;
  deleteProject(id: number): Promise<boolean>;

  // Tasks
  getTask(id: number): Promise<Task | undefined>;
  getTasksByProject(projectId: number): Promise<Task[]>;
  getTasksByProjectIds(projectIds: number[]): Promise<Task[]>;
  createTask(task: InsertTask): Promise<Task>;
  createTasksBatch(tasks: InsertTask[]): Promise<Task[]>;
  updateTask(id: number, task: Partial<InsertTask>, modifiedBy?: string, userId?: number, context?: TaskUpdateContext): Promise<Task | undefined>;
  deleteTask(id: number): Promise<boolean>;

  // Progress Updates
  getProgressUpdate(id: number): Promise<ProgressUpdate | undefined>;
  getProgressUpdatesByTask(taskId: number): Promise<ProgressUpdate[]>;
  createProgressUpdate(update: InsertProgressUpdate, userId?: number): Promise<ProgressUpdate>;

  // Dashboard Data
  getProjectDashboard(projectId: number): Promise<{ project: Project; tasks: Task[]; changeOrders: ChangeOrder[] } | undefined>;

  // Baseline Snapshots (persistence)
  getBaselineSnapshot(id: string): Promise<BaselineSnapshot | undefined>;
  getBaselineSnapshotsByProject(projectId: number): Promise<BaselineSnapshot[]>;
  createBaselineSnapshot(snapshot: InsertBaselineSnapshot): Promise<BaselineSnapshot>;
  setActiveBaseline(baselineId: string): Promise<BaselineSnapshot | undefined>;

  // Change Orders
  getChangeOrder(id: number): Promise<ChangeOrder | undefined>;
  getAllChangeOrders(): Promise<ChangeOrder[]>;
  getChangeOrdersByProject(projectId: number): Promise<ChangeOrder[]>;
  getChangeOrdersByProjectIds(projectIds: number[]): Promise<ChangeOrder[]>;
  createChangeOrder(changeOrder: InsertChangeOrder, ownerId?: number): Promise<ChangeOrder>;
  updateChangeOrder(id: number, changeOrder: Partial<InsertChangeOrder>, userId?: number): Promise<ChangeOrder | undefined>;
  deleteChangeOrder(id: number): Promise<boolean>;

  // Portfolio ownership lookup
  getProjectOwnerIds(projectIds: number[]): Promise<Map<number, number | null>>;

  // NEW: Users Management
  getUser(id: number): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser, organizationId: number): Promise<User>;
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
  getScenario(id: number): Promise<Scenario | undefined>;
  saveScenario(scenario: InsertScenario): Promise<Scenario>;
  deleteScenario(id: number): Promise<void>;

  // MVP: Audit Log
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(entityType?: string, entityId?: string): Promise<AuditLog[]>;

  // Budget Logs
  createBudgetLog(log: InsertBudgetLog, changedById?: number): Promise<BudgetLog>;
  getBudgetLogs(taskId: number): Promise<BudgetLog[]>;
  updateTaskBudget(taskId: number, newAmount: string, reason: string, changedById?: number, userId?: number): Promise<{ task: Task; log: BudgetLog }>;
}

type TaskUpdateContext = {
  estimatedCostReason?: string;
  actualCostReason?: string;
};

export class MemStorage implements IStorage {
  private organizations: Map<number, Organization>;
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
  private currentOrganizationId: number;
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
    this.organizations = new Map();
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
    this.currentOrganizationId = 1;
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

    // Initialize default organization first (required by FK relationships)
    this.initializeDefaultOrganization();
    
    // DISABLED: Sample data seeding (for clean database testing)
    // this.initializeSampleData();
    this.initializeSampleUsersAndRoles();
    // this.initializeSampleSessions();
    // this.initializeSampleNotifications();
    // this.initializeSamplePreferences();
    // Try to load persisted baselines if available
    try {
      this.loadBaselinesFromDisk();
    } catch (err) {
      console.error("Failed to load baselines from disk:", err);
    }
  }

  private initializeDefaultOrganization() {
    // Ensure Organization #1 exists (required by FK relationships)
    const defaultOrganization: Organization = {
      id: 1,
      name: "Default Organization",
      slug: "default",
      createdAt: new Date(),
    };
    this.organizations.set(1, defaultOrganization);
    this.currentOrganizationId = 2; // Next organization ID
  }

  private initializeSampleData() {
    const sampleProjects: Project[] = [
      {
        id: 1,
        organizationId: 1, // Default organization
        name: "Brooklyn Heights Renovation",
        description: "Complete renovation of historic brownstone",
        location: "Brooklyn, NY",
        startDate: new Date('2025-01-15'),
        endDate: new Date('2025-11-30'),
        totalBudget: "875000",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 2,
        organizationId: 1, // Default organization
        name: "Manhattan Office Complex",
        description: "Commercial office building construction in Midtown Manhattan",
        location: "Midtown Manhattan, NYC",
        startDate: new Date('2025-03-01'),
        endDate: new Date('2025-12-15'),
        totalBudget: "2400000",
        status: "active",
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
        status: "NOT_STARTED",
        statusOverride: null,
        phase: "Planning",
        contractor: "North River Builders",
        subcontractor: "City Permits LLC",
        dependencies: "",
        assigneeId: null,
        lastModifiedById: null, // Development Admin - should be set to actual user ID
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
        status: "NOT_STARTED",
        statusOverride: null,
        phase: "Demolition",
        contractor: "North River Builders",
        subcontractor: "Metro Demo Inc",
        dependencies: "1",
        assigneeId: null,
        lastModifiedById: null, // Development Admin - should be set to actual user ID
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
        status: "NOT_STARTED",
        statusOverride: null,
        phase: "Structural",
        contractor: "North River Builders",
        subcontractor: "Gotham Steel LLC",
        dependencies: "2",
        assigneeId: null,
        lastModifiedById: null, // Development Admin - should be set to actual user ID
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
        status: "NOT_STARTED",
        statusOverride: null,
        phase: "MEP",
        contractor: "North River Builders",
        subcontractor: "Brooklyn MEP Co",
        dependencies: "3",
        assigneeId: null,
        lastModifiedById: null, // Development Admin - should be set to actual user ID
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
        status: "NOT_STARTED",
        statusOverride: null,
        phase: "Finishes",
        contractor: "North River Builders",
        subcontractor: "Hudson Interiors",
        dependencies: "4",
        assigneeId: null,
        lastModifiedById: null, // Development Admin - should be set to actual user ID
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
        status: "NOT_STARTED",
        statusOverride: null,
        phase: "Planning",
        contractor: "Hudson Bay Construction",
        subcontractor: "Empire Earthworks",
        dependencies: "",
        assigneeId: null,
        lastModifiedById: null, // Development Admin - should be set to actual user ID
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
        status: "NOT_STARTED",
        statusOverride: null,
        phase: "Structural",
        contractor: "Hudson Bay Construction",
        subcontractor: "Metro Steel Partners",
        dependencies: "6",
        assigneeId: null,
        lastModifiedById: null, // Development Admin - should be set to actual user ID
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

  // ---------------- Baseline Snapshots (API-backed) ----------------
  async getBaselineSnapshot(id: string): Promise<BaselineSnapshot | undefined> {
    this.loadBaselinesFromDisk();
    return (this.baselines as any[]).find((b) => b.id === id) as any;
  }

  async getBaselineSnapshotsByProject(
    projectId: number,
  ): Promise<BaselineSnapshot[]> {
    this.loadBaselinesFromDisk();
    const rows = (this.baselines as any[])
      .filter((b) => b.projectId === projectId)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    return rows as any;
  }

  async createBaselineSnapshot(
    snapshot: InsertBaselineSnapshot,
  ): Promise<BaselineSnapshot> {
    this.loadBaselinesFromDisk();
    const createdAt =
      snapshot.createdAt instanceof Date
        ? snapshot.createdAt
        : snapshot.createdAt
          ? new Date(snapshot.createdAt as any)
          : new Date();
    const record: any = {
      ...snapshot,
      createdAt,
      isActive: snapshot.isActive ?? false,
    };
    (this.baselines as any[]).push(record);
    await this.saveBaselinesToDisk();
    return record as any;
  }

  async setActiveBaseline(
    baselineId: string,
  ): Promise<BaselineSnapshot | undefined> {
    this.loadBaselinesFromDisk();
    const target = (this.baselines as any[]).find((b) => b.id === baselineId);
    if (!target) return undefined;
    (this.baselines as any[]).forEach((b) => {
      if (b.projectId === target.projectId) b.isActive = b.id === baselineId;
    });
    await this.saveBaselinesToDisk();
    return target as any;
  }

  // Projects
  async getProject(id: number): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async getAllProjects(): Promise<Project[]> {
    return Array.from(this.projects.values());
  }

  async getProjectsByOrganization(
    organizationId: number,
    options?: { limit?: number; offset?: number },
  ): Promise<Project[]> {
    const offset =
      Number.isInteger(options?.offset) && (options?.offset ?? 0) > 0
        ? (options?.offset as number)
        : 0;
    const limit =
      Number.isInteger(options?.limit) && (options?.limit ?? 0) > 0
        ? (options?.limit as number)
        : Number.MAX_SAFE_INTEGER;

    return Array.from(this.projects.values())
      .filter((project) => (project as any).organizationId === organizationId)
      .sort((a, b) => b.id - a.id)
      .slice(offset, offset + limit);
  }

  async createProject(insertProject: InsertProject, organizationId: number): Promise<Project> {
    return this.withLock('project-creation', async () => {
      const id = this.currentProjectId++;
      const project: Project = {
        ...insertProject,
        id,
        organizationId,
        status: (insertProject as any).status || "active",
        createdAt: new Date(),
      };
      this.projects.set(id, project);
      return project;
    });
  }

  async updateProject(id: number, updateData: Partial<InsertProject>, userId?: number): Promise<Project | undefined> {
    const project = this.projects.get(id);
    if (!project) return undefined;

    const updatedProject = { ...project, ...updateData };
    this.projects.set(id, updatedProject);
    // Note: userId available for audit trail if needed
    return updatedProject;
  }

  async deleteProject(id: number): Promise<boolean> {
    const project = this.projects.get(id);
    if (!project) return false;

    // Delete associated tasks and their progress updates
    for (const [taskId, task] of this.tasks) {
      if (task.projectId === id) {
        // Delete progress updates for this task
        for (const [progressId, progress] of this.progressUpdates) {
          if (progress.taskId === taskId) {
            this.progressUpdates.delete(progressId);
          }
        }
        // Delete budget logs for this task
        for (const [logId, log] of this.budgetLogs) {
          if (log.taskId === taskId) {
            this.budgetLogs.delete(logId);
          }
        }
        this.tasks.delete(taskId);
      }
    }

    // Delete associated change orders
    for (const [changeOrderId, changeOrder] of this.changeOrders) {
      if (changeOrder.projectId === id) {
        this.changeOrders.delete(changeOrderId);
      }
    }

    // Delete associated chat messages
    for (const [msgId, msg] of this.chatMessages) {
      if (msg.projectId === id) {
        this.chatMessages.delete(msgId);
      }
    }

    // Delete the project
    this.projects.delete(id);
    return true;
  }

  // Helper method to hydrate user data into records
  private hydrateUserData<T extends Record<string, any>>(record: T, userIdFields: { sourceField: string; targetField: string }[]): T {
    const hydrated = { ...record };
    
    for (const { sourceField, targetField } of userIdFields) {
      const userId = record[sourceField];
      if (userId && typeof userId === 'number') {
        const user = this.users.get(userId);
        if (user) {
          // Attach user object with id, name, and avatar
          (hydrated as any)[targetField] = {
            id: user.id,
            name: user.name,
            avatar: user.avatar,
            email: user.email,
          };
        }
      }
    }
    
    return hydrated;
  }

  // Tasks
  async getTask(id: number): Promise<Task | undefined> {
    const task = this.tasks.get(id);
    if (!task) return undefined;
    
    // Hydrate lastModifiedBy user object
    return this.hydrateUserData(task, [
      { sourceField: 'lastModifiedById', targetField: 'lastModifiedBy' }
    ]) as any;
  }

  async getTasksByProject(projectId: number): Promise<Task[]> {
    const tasks = Array.from(this.tasks.values()).filter(task => task.projectId === projectId);
    
    // Hydrate lastModifiedBy for all tasks
    return tasks.map(task => 
      this.hydrateUserData(task, [
        { sourceField: 'lastModifiedById', targetField: 'lastModifiedBy' }
      ])
    ) as any[];
  }

  async getTasksByProjectIds(projectIds: number[]): Promise<Task[]> {
    if (!projectIds.length) return [];
    const projectSet = new Set(projectIds);
    const tasks = Array.from(this.tasks.values()).filter((task) =>
      projectSet.has(task.projectId),
    );
    return tasks.map((task) =>
      this.hydrateUserData(task, [
        { sourceField: "lastModifiedById", targetField: "lastModifiedBy" },
      ]),
    ) as any[];
  }

  async createTask(insertTask: InsertTask): Promise<Task> {
    return this.withLock('task-creation', async () => {
      const id = this.currentTaskId++;
      const task: Task = {
        ...insertTask,
        id,
        description: insertTask.description || "",
        createdAt: new Date(),
        baselineStartDate: null,
        baselineEndDate: null,
        dependencies: insertTask.dependencies || null,
        statusOverride: insertTask.statusOverride || null,
        phase: insertTask.phase || "Other",
        contractor: insertTask.contractor ?? null,
        subcontractor: insertTask.subcontractor ?? null,
        assigneeId: insertTask.assigneeId ?? null,
        lastModifiedById: null, // Always null on creation - set via updateTask
        lastModifiedAt: null,
      };
      this.tasks.set(id, task);

      const createdTask = await this.getTask(id);
      if (!createdTask) {
        throw new Error("Failed to hydrate newly created task");
      }
      return createdTask;
    });
  }

  async createTasksBatch(insertTasks: InsertTask[]): Promise<Task[]> {
    if (insertTasks.length === 0) return [];
    return this.withLock('task-creation', async () => {
      const createdTasks: Task[] = [];
      for (const insertTask of insertTasks) {
        const id = this.currentTaskId++;
        const task: Task = {
          ...insertTask,
          id,
          description: insertTask.description || "",
          createdAt: new Date(),
          baselineStartDate: null,
          baselineEndDate: null,
          dependencies: insertTask.dependencies || null,
          statusOverride: insertTask.statusOverride || null,
          phase: insertTask.phase || "Other",
          contractor: insertTask.contractor ?? null,
          subcontractor: insertTask.subcontractor ?? null,
          assigneeId: insertTask.assigneeId ?? null,
          lastModifiedById: null,
          lastModifiedAt: null,
        };
        this.tasks.set(id, task);
        const createdTask = this.tasks.get(id);
        if (!createdTask) throw new Error("Failed to hydrate task in batch");
        createdTasks.push(createdTask);
      }
      return createdTasks;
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
      // Use the provided userId if available
      updatedTask.lastModifiedById = userId ?? null;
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
      // CRITICAL FIX: Prevent NaN by adding fallbacks to parseFloat
      const prevValue = parseFloat(previousAmount) || 0;
      const nextValue = parseFloat(nextAmount) || 0;
      const changeAmount = (nextValue - prevValue).toString();

      await this.createBudgetLog({
        taskId: id,
        previousAmount,
        newAmount: nextAmount,
        changeAmount,
        reason: context?.estimatedCostReason || "Manual update via task edit",
      }, userId);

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
      // CRITICAL FIX: Prevent NaN by adding fallbacks to parseFloat
      const prevValue = parseFloat(previousActual) || 0;
      const nextValue = parseFloat(nextActual) || 0;
      const changeAmount = (nextValue - prevValue).toString();
      
      await this.createBudgetLog({
        taskId: id,
        previousAmount: previousActual,
        newAmount: nextActual,
        changeAmount,
        reason:
          context?.actualCostReason ||
          `Actual cost updated from $${(parseFloat(previousActual) || 0).toFixed(2)} to $${(parseFloat(nextActual) || 0).toFixed(2)}`,
      }, userId);
      
      await this.createAuditLog({
        entityType: 'Task',
        entityId: id.toString(),
        action: 'ACTUAL_COST_UPDATE',
        oldValue: (oldActualCost ?? "0").toString(),
        newValue: updateData.actualCost.toString(),
        userId: userId ?? null,
      });
    }

    const refreshedTask = await this.getTask(id);
    return refreshedTask;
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
    // CRITICAL FIX: Sanitize integer fields to prevent NaN
    const sanitizedProgress = typeof insertUpdate.progressPercent === 'number' && !isNaN(insertUpdate.progressPercent) 
      ? Math.max(0, Math.min(100, insertUpdate.progressPercent))
      : 0;
    const sanitizedTaskId = typeof insertUpdate.taskId === 'number' && !isNaN(insertUpdate.taskId) 
      ? insertUpdate.taskId 
      : 0;
    
    if (sanitizedTaskId <= 0) {
      throw new Error(`Invalid taskId: ${insertUpdate.taskId}. Must be a positive integer.`);
    }
    
    const task = this.tasks.get(sanitizedTaskId);
    const previousProgress = task?.progressPercent ?? 0;
    const previousStatus = task?.status ?? null;
    const previousActualCost = task?.actualCost ?? "0";
    const id = this.currentProgressUpdateId++;
    const update: ProgressUpdate = {
      ...insertUpdate,
      taskId: sanitizedTaskId,
      progressPercent: sanitizedProgress,
      notes: insertUpdate.notes || null,
      id,
      updatedAt: new Date(),
    };
    this.progressUpdates.set(id, update);

    // Update the task's progress and actual cost
    if (task) {
      const updatedTask = {
        ...task,
        progressPercent: sanitizedProgress,
        actualCost: insertUpdate.actualCost || task.actualCost,
      };

      if (sanitizedProgress >= 100) {
        updatedTask.status = 'complete';
      } else if (sanitizedProgress > 0 && task.status === 'scheduled') {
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
    const changeOrder = this.changeOrders.get(id);
    if (!changeOrder) return undefined;
    
    // Hydrate owner and approvedBy user objects
    return this.hydrateUserData(changeOrder, [
      { sourceField: 'ownerId', targetField: 'owner' },
      { sourceField: 'approvedById', targetField: 'approvedBy' }
    ]) as any;
  }

  async getAllChangeOrders(): Promise<ChangeOrder[]> {
    const allChangeOrders = Array.from(this.changeOrders.values());
    
    // Hydrate owner and approvedBy for all change orders
    return allChangeOrders.map(co => 
      this.hydrateUserData(co, [
        { sourceField: 'ownerId', targetField: 'owner' },
        { sourceField: 'approvedById', targetField: 'approvedBy' }
      ])
    ) as any[];
  }

  async getChangeOrdersByProject(projectId: number): Promise<ChangeOrder[]> {
    const changeOrders = Array.from(this.changeOrders.values()).filter(order => order.projectId === projectId);
    
    // Hydrate owner and approvedBy for all change orders
    return changeOrders.map(co => 
      this.hydrateUserData(co, [
        { sourceField: 'ownerId', targetField: 'owner' },
        { sourceField: 'approvedById', targetField: 'approvedBy' }
      ])
    ) as any[];
  }

  async getChangeOrdersByProjectIds(projectIds: number[]): Promise<ChangeOrder[]> {
    if (!projectIds.length) return [];
    const projectSet = new Set(projectIds);
    const changeOrders = Array.from(this.changeOrders.values()).filter((order) =>
      projectSet.has(order.projectId),
    );
    return changeOrders.map((co) =>
      this.hydrateUserData(co, [
        { sourceField: "ownerId", targetField: "owner" },
        { sourceField: "approvedById", targetField: "approvedBy" },
      ]),
    ) as any[];
  }

  async getProjectOwnerIds(projectIds: number[]): Promise<Map<number, number | null>> {
    const result = new Map<number, number | null>();
    for (const projectId of projectIds) result.set(projectId, null);
    if (!projectIds.length) return result;

    const projectIdSet = new Set(projectIds.map((id) => String(id)));
    const logs = Array.from(this.auditLogs.values())
      .filter(
        (log) =>
          log.entityType === "Project" &&
          projectIdSet.has(log.entityId) &&
          (log.action === "PROJECT_OWNER_ASSIGN" || log.action === "PROJECT_CREATE"),
      )
      .sort((a, b) => {
        const timeDelta = b.timestamp.getTime() - a.timestamp.getTime();
        return timeDelta !== 0 ? timeDelta : b.id - a.id;
      });

    for (const log of logs) {
      const projectId = Number(log.entityId);
      if (!Number.isInteger(projectId) || !result.has(projectId)) continue;
      if (result.get(projectId) !== null) continue;

      if (log.action === "PROJECT_OWNER_ASSIGN") {
        const parsed =
          typeof log.newValue === "string"
            ? (() => {
                try {
                  return JSON.parse(log.newValue);
                } catch {
                  return null;
                }
              })()
            : log.newValue;
        const ownerUserId = Number((parsed as any)?.ownerUserId);
        if (Number.isInteger(ownerUserId) && ownerUserId > 0) {
          result.set(projectId, ownerUserId);
          continue;
        }
      }

      if (log.action === "PROJECT_CREATE") {
        const ownerUserId = Number(log.userId);
        if (Number.isInteger(ownerUserId) && ownerUserId > 0) {
          result.set(projectId, ownerUserId);
        }
      }
    }

    return result;
  }

  async createChangeOrder(changeOrderData: InsertChangeOrder, ownerId?: number): Promise<ChangeOrder> {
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
      ownerId: ownerId ?? null,
      approvedById: null,
      approvalDate: null,
      riskLevel: changeOrderData.riskLevel ?? "medium",
      scheduleImpactDays: changeOrderData.scheduleImpactDays ?? 0,
      description: changeOrderData.description ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.changeOrders.set(changeOrder.id, changeOrder);
    
    const hydratedChangeOrder = await this.getChangeOrder(changeOrder.id);
    if (!hydratedChangeOrder) {
      throw new Error("Failed to hydrate newly created change order");
    }
    return hydratedChangeOrder;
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
      ownerId: existingOrder.ownerId,
      approvedById: userId ?? existingOrder.approvedById,
      approvalDate: changeOrderData.status === 'approved' ? new Date() : existingOrder.approvalDate,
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

    // Hydrate user data before returning
    return this.hydrateUserData(updatedOrder, [
      { sourceField: 'ownerId', targetField: 'owner' },
      { sourceField: 'approvedById', targetField: 'approvedBy' }
    ]) as any;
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

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async createUser(userData: InsertUser, organizationId: number): Promise<User> {
    const user: User = {
      id: this.currentUserId++,
      organizationId,
      name: userData.name,
      email: userData.email,
      passwordHash: null,
      googleId: null,
      replitId: userData.replitId || null,
      status: userData.status || "active",
      role: userData.role ?? "user",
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
      replitId:
        userData.replitId !== undefined ? userData.replitId : existingUser.replitId,
      role: userData.role !== undefined ? userData.role : existingUser.role,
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

  async getScenario(id: number): Promise<Scenario | undefined> {
    return this.scenarios.get(id);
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
        organizationId: 1, // Default organization
        name: "Sarah Chen",
        email: "sarah.chen@company.com",
        passwordHash: null,
        googleId: null,
        replitId: null,
        role: "user",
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
        organizationId: 1, // Default organization
        name: "Mike Rodriguez",
        email: "mike.rodriguez@company.com", 
        passwordHash: null,
        googleId: null,
        replitId: null,
        role: "user",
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
        organizationId: 1, // Default organization
        name: "Emma Wilson",
        email: "emma.wilson@company.com",
        passwordHash: null,
        googleId: null,
        replitId: null,
        role: "user",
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
        organizationId: 1, // Default organization
        name: "David Park",
        email: "david.park@company.com",
        passwordHash: null,
        googleId: null,
        replitId: null,
        role: "user",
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
    const latestForEntity = Array.from(this.auditLogs.values())
      .filter(
        (entry) =>
          entry.entityType === log.entityType && entry.entityId === log.entityId,
      )
      .sort((a, b) => {
        const timeDelta = b.timestamp.getTime() - a.timestamp.getTime();
        return timeDelta !== 0 ? timeDelta : b.id - a.id;
      })[0];

    const prevHash = latestForEntity?.entryHash ?? null;
    const chainVersion = 1;
    const userId = log.userId ?? null;
    const oldValue = log.oldValue ?? null;
    const newValue = log.newValue ?? null;
    const entryHash = computeAuditEntryHash({
      userId,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      oldValue,
      newValue,
      prevHash,
      chainVersion,
    });

    const newLog: AuditLog = {
      id: this.currentAuditLogId++,
      timestamp: new Date(),
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      userId,
      oldValue,
      newValue,
      prevHash,
      entryHash,
      chainVersion,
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
  async createBudgetLog(logData: InsertBudgetLog, changedById?: number): Promise<BudgetLog> {
    const log: BudgetLog = {
      id: this.currentBudgetLogId++,
      taskId: logData.taskId,
      previousAmount: logData.previousAmount,
      newAmount: logData.newAmount,
      changeAmount: logData.changeAmount,
      reason: logData.reason || null,
      changedById: changedById || null,
      createdAt: new Date(),
    };
    this.budgetLogs.set(log.id, log);
    
    // Hydrate user data before returning
    return this.hydrateUserData(log, [
      { sourceField: 'changedById', targetField: 'changedBy' }
    ]) as any;
  }

  async getBudgetLogs(taskId: number): Promise<BudgetLog[]> {
    const logs = Array.from(this.budgetLogs.values())
      .filter(log => log.taskId === taskId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    
    // Hydrate changedBy user object for all logs
    return logs.map(log => 
      this.hydrateUserData(log, [
        { sourceField: 'changedById', targetField: 'changedBy' }
      ])
    ) as any[];
  }

  async updateTaskBudget(taskId: number, newAmount: string, reason: string, changedById?: number, userId?: number): Promise<{ task: Task; log: BudgetLog }> {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error("Task not found");
    }

    const previousAmount = task.estimatedCost || "0";
    // CRITICAL FIX: Prevent NaN by adding fallbacks to parseFloat
    const previousValue = parseFloat(previousAmount) || 0;
    const nextValue = parseFloat(newAmount) || 0;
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
    }, changedById);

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

// ============================================================================
// DATABASE STORAGE - Uses Drizzle/Postgres with automatic user hydration
// ============================================================================

export class DatabaseStorage implements IStorage {
  private initialized = false;
  public baselines: any[] = [];

  /**
   * Initialize the database with default organization and seed data
   * This ensures foreign key constraints are satisfied
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;
    try {
      await this.initializeDefaultOrganization();
      // DISABLED: Sample data seeding (for clean database testing)
      // await this.seed();
      this.initialized = true;
    } catch (error) {
      console.error('❌ Failed to initialize DatabaseStorage:', error);
      throw error;
    }
  }

  /**
   * Ensure Organization #1 exists (required by FK constraints)
   */
  private async initializeDefaultOrganization(): Promise<void> {
    try {
      const existingOrg = await db.query.organizations.findFirst({
        where: eq(organizations.id, 1),
      });

      if (!existingOrg) {
        await db.insert(organizations).values({
          id: 1,
          name: "Default Organization",
          slug: "default",
        });
      }
    } catch (error) {
      console.error('❌ Failed to create default organization:', error);
      throw error;
    }
  }

  /**
   * Seed the database with default data if empty
   */
  private async seed(): Promise<void> {
    try {
      // Check if we have users
      const userCount = await db.query.users.findMany();
      if (userCount.length === 0) {
        // Create default role first
        const [adminRole] = await db.insert(roles).values({
          name: "Project Manager",
          description: "Full project management access",
          permissions: JSON.stringify(["create", "read", "update", "delete", "manage_users", "approve_budgets"]),
        }).returning();

        // Create bootstrap user (global admin disabled in tenant-owner mode)
        await db.insert(users).values({
          organizationId: 1,
          name: "Bootstrap User",
          email: "bootstrap@example.com",
          role: "user",
          status: "active",
          firstName: "Bootstrap",
          lastName: "User",
          timezone: "America/New_York",
        });
      }

      // Check if we have projects
      const projectCount = await db.query.projects.findMany();
      if (projectCount.length === 0) {
        const [project] = await db.insert(projects).values({
          organizationId: 1,
          name: "Sample Project - Commercial Office",
          description: "A sample project to get you started",
          location: "New York, NY",
          startDate: new Date('2025-01-01'),
          endDate: new Date('2025-12-31'),
          totalBudget: "500000",
        }).returning();

        // Create sample tasks for the project
        await db.insert(tasks).values([
          {
            projectId: project.id,
            name: "Planning & Permits",
            description: "Initial planning and permit acquisition",
            startDate: new Date('2025-01-01'),
            endDate: new Date('2025-02-01'),
            estimatedCost: "50000",
            actualCost: "0",
            progressPercent: 0,
            status: "scheduled",
            phase: "Planning",
            contractor: "General Contractor",
          },
          {
            projectId: project.id,
            name: "Site Preparation",
            description: "Site preparation and foundation work",
            startDate: new Date('2025-02-01'),
            endDate: new Date('2025-04-01'),
            estimatedCost: "150000",
            actualCost: "0",
            progressPercent: 0,
            status: "scheduled",
            phase: "Structural",
            contractor: "General Contractor",
          },
        ]);
      }
    } catch (error) {
      console.error('⚠️  Seed error (non-fatal):', error);
      // Don't throw - seeding is optional
    }
  }
  
  // ===== BASELINE SNAPSHOTS =====
  async getBaselineSnapshot(id: string): Promise<BaselineSnapshot | undefined> {
    const result = await db.query.baselineSnapshots.findFirst({
      where: eq(baselineSnapshots.id, id),
    });
    return result as any;
  }

  async getBaselineSnapshotsByProject(
    projectId: number,
  ): Promise<BaselineSnapshot[]> {
    return (await db.query.baselineSnapshots.findMany({
      where: eq(baselineSnapshots.projectId, projectId),
      orderBy: desc(baselineSnapshots.createdAt),
    })) as any[];
  }

  async createBaselineSnapshot(
    snapshot: InsertBaselineSnapshot,
  ): Promise<BaselineSnapshot> {
    const [row] = await db
      .insert(baselineSnapshots)
      .values(snapshot)
      .returning();
    return row as any;
  }

  async setActiveBaseline(
    baselineId: string,
  ): Promise<BaselineSnapshot | undefined> {
    return await db.transaction(async (tx) => {
      const target = await tx.query.baselineSnapshots.findFirst({
        where: eq(baselineSnapshots.id, baselineId),
      });
      if (!target) return undefined;

      await tx
        .update(baselineSnapshots)
        .set({ isActive: false })
        .where(eq(baselineSnapshots.projectId, (target as any).projectId));

      const [updated] = await tx
        .update(baselineSnapshots)
        .set({ isActive: true })
        .where(eq(baselineSnapshots.id, baselineId))
        .returning();

      return updated as any;
    });
  }
  
  // ===== TASKS =====
  
  async getTask(id: number): Promise<Task | undefined> {
    const result = await db.query.tasks.findFirst({
      where: eq(tasks.id, id),
      with: {
        lastModifiedBy: true, // Auto-join user via Drizzle relations
      }
    });
    return result as any;
  }

  async getTasksByProject(projectId: number): Promise<Task[]> {
    const result = await db.query.tasks.findMany({
      where: eq(tasks.projectId, projectId),
      with: {
        lastModifiedBy: true, // Auto-join user via Drizzle relations
      }
    });
    return result as any[];
  }

  async getTasksByProjectIds(projectIds: number[]): Promise<Task[]> {
    if (!projectIds.length) return [];
    const result = await db.query.tasks.findMany({
      where: inArray(tasks.projectId, projectIds),
      with: {
        lastModifiedBy: true,
      },
    });
    return result as any[];
  }

  async createTask(insertTask: InsertTask): Promise<Task> {
    return await db.transaction(async (tx) => {
      const [task] = await tx
        .insert(tasks)
        .values({
          ...insertTask,
          description: insertTask.description || "",
        })
        .returning();

      const hydratedTask = await tx.query.tasks.findFirst({
        where: eq(tasks.id, task.id),
        with: {
          lastModifiedBy: true, // Auto-join user via Drizzle relations
        },
      });

      if (!hydratedTask) {
        throw new Error("Failed to hydrate newly created task");
      }
      return hydratedTask as any;
    });
  }

  async createTasksBatch(insertTasks: InsertTask[]): Promise<Task[]> {
    if (insertTasks.length === 0) return [];
    return await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(tasks)
        .values(insertTasks.map((t) => ({ ...t, description: t.description || "" })))
        .returning();

      const hydratedTasks = await Promise.all(
        inserted.map((task) =>
          tx.query.tasks.findFirst({
            where: eq(tasks.id, task.id),
            with: { lastModifiedBy: true },
          }),
        ),
      );

      const valid = hydratedTasks.filter(Boolean);
      if (valid.length !== insertTasks.length) {
        throw new Error("Failed to hydrate all tasks in batch");
      }
      return valid as any[];
    });
  }

  async updateTask(
    id: number,
    updateData: Partial<InsertTask>,
    modifiedBy?: string,
    userId?: number,
    context?: TaskUpdateContext
  ): Promise<Task | undefined> {
    // Get current task state for comparison
    const task = await this.getTask(id);
    if (!task) return undefined;

    const oldStatus = task.status;
    const oldProgress = task.progressPercent ?? 0;
    const oldEstimatedCost = task.estimatedCost;
    const oldActualCost = task.actualCost;

    // Prepare updates with business logic
    const updates: any = { ...updateData };
    
    // CRITICAL FIX: Sanitize progressPercent to prevent NaN from reaching PostgreSQL
    if (updates.progressPercent !== undefined) {
      // Ensure progressPercent is a valid number
      const progress = typeof updates.progressPercent === 'number' ? updates.progressPercent : Number(updates.progressPercent);
      if (isNaN(progress)) {
        console.warn(`⚠️  Invalid progressPercent value: ${updates.progressPercent}, defaulting to 0`);
        updates.progressPercent = 0;
      } else {
        // Clamp to valid range [0, 100]
        updates.progressPercent = Math.max(0, Math.min(100, progress));
      }
    }
    
    // Business Logic: Auto-update status based on progress
    if (updateData.progressPercent !== undefined) {
      if (updates.progressPercent >= 100) {
        updates.status = 'complete';
      } else if (updates.progressPercent > 0 && task.status === 'scheduled') {
        updates.status = 'active';
      }
    }
    
    // Track who modified the task and when
    if (modifiedBy || userId) {
      updates.lastModifiedById = userId ?? null;
      updates.lastModifiedAt = new Date();
    }
    
    // Execute the database update
    const [updated] = await db.update(tasks)
      .set(updates)
      .where(eq(tasks.id, id))
      .returning();
    
    if (!updated) return undefined;
    
    // Audit logging for status changes
    if (updates.status && updates.status !== oldStatus) {
      await this.createAuditLog({
        entityType: 'Task',
        entityId: id.toString(),
        action: 'STATUS_CHANGE',
        oldValue: oldStatus,
        newValue: updates.status,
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

    // Budget log for estimatedCost changes
    if (updateData.estimatedCost !== undefined && updateData.estimatedCost !== oldEstimatedCost) {
      const previousAmount = oldEstimatedCost ?? "0";
      const nextAmount = updateData.estimatedCost ?? "0";
      // CRITICAL FIX: Prevent NaN by adding fallbacks to parseFloat
      const prevValue = parseFloat(previousAmount) || 0;
      const nextValue = parseFloat(nextAmount) || 0;
      const changeAmount = (nextValue - prevValue).toString();

      await this.createBudgetLog({
        taskId: id,
        previousAmount,
        newAmount: nextAmount,
        changeAmount,
        reason: context?.estimatedCostReason || "Manual update via task edit",
      }, userId);

      await this.createAuditLog({
        entityType: 'Task',
        entityId: id.toString(),
        action: 'BUDGET_UPDATE',
        oldValue: previousAmount,
        newValue: nextAmount,
        userId: userId ?? null,
      });
    }

    // Budget log for actualCost changes
    if (updateData.actualCost !== undefined && updateData.actualCost !== oldActualCost) {
      const previousActual = oldActualCost ?? "0";
      const nextActual = updateData.actualCost?.toString() ?? "0";
      // CRITICAL FIX: Prevent NaN by adding fallbacks to parseFloat
      const prevValue = parseFloat(previousActual) || 0;
      const nextValue = parseFloat(nextActual) || 0;
      const changeAmount = (nextValue - prevValue).toString();

      await this.createBudgetLog({
        taskId: id,
        previousAmount: previousActual,
        newAmount: nextActual,
        changeAmount,
        reason: context?.actualCostReason || 
          `Actual cost updated from $${(prevValue).toFixed(2)} to $${(nextValue).toFixed(2)}`,
      }, userId);

      await this.createAuditLog({
        entityType: 'Task',
        entityId: id.toString(),
        action: 'ACTUAL_COST_UPDATE',
        oldValue: previousActual,
        newValue: nextActual,
        userId: userId ?? null,
      });
    }
    
    // Fetch with user hydration (includes any auto-status changes)
    return await this.getTask(id);
  }

  async deleteTask(id: number): Promise<boolean> {
    const result = await db.delete(tasks).where(eq(tasks.id, id));
    return true;
  }

  // ===== CHANGE ORDERS =====
  
  async getChangeOrder(id: number): Promise<ChangeOrder | undefined> {
    const result = await db.query.changeOrders.findFirst({
      where: eq(changeOrders.id, id),
      with: {
        owner: true,     // Auto-join owner user
        approvedBy: true, // Auto-join approver user
      }
    });
    return result as any;
  }

  async getAllChangeOrders(): Promise<ChangeOrder[]> {
    const result = await db.query.changeOrders.findMany({
      with: {
        owner: true,     // Auto-join owner user
        approvedBy: true, // Auto-join approver user
      }
    });
    return result as any[];
  }

  async getChangeOrdersByProject(projectId: number): Promise<ChangeOrder[]> {
    const result = await db.query.changeOrders.findMany({
      where: eq(changeOrders.projectId, projectId),
      with: {
        owner: true,     // Auto-join owner user
        approvedBy: true, // Auto-join approver user
      }
    });
    return result as any[];
  }

  async getChangeOrdersByProjectIds(projectIds: number[]): Promise<ChangeOrder[]> {
    if (!projectIds.length) return [];
    const result = await db.query.changeOrders.findMany({
      where: inArray(changeOrders.projectId, projectIds),
      with: {
        owner: true,
        approvedBy: true,
      },
    });
    return result as any[];
  }

  async getProjectOwnerIds(projectIds: number[]): Promise<Map<number, number | null>> {
    const result = new Map<number, number | null>();
    for (const projectId of projectIds) result.set(projectId, null);
    if (!projectIds.length) return result;

    const projectIdsAsText = projectIds.map((id) => String(id));
    const logs = await db.query.auditLog.findMany({
      where: and(
        eq(auditLog.entityType, "Project"),
        inArray(auditLog.entityId, projectIdsAsText),
        inArray(auditLog.action, ["PROJECT_OWNER_ASSIGN", "PROJECT_CREATE"]),
      ),
      orderBy: [desc(auditLog.timestamp), desc(auditLog.id)],
    });

    for (const log of logs) {
      const projectId = Number(log.entityId);
      if (!Number.isInteger(projectId) || !result.has(projectId)) continue;
      if (result.get(projectId) !== null) continue;

      if (log.action === "PROJECT_OWNER_ASSIGN") {
        const parsed =
          typeof log.newValue === "string"
            ? (() => {
                try {
                  return JSON.parse(log.newValue);
                } catch {
                  return null;
                }
              })()
            : log.newValue;
        const ownerUserId = Number((parsed as any)?.ownerUserId);
        if (Number.isInteger(ownerUserId) && ownerUserId > 0) {
          result.set(projectId, ownerUserId);
          continue;
        }
      }

      if (log.action === "PROJECT_CREATE") {
        const ownerUserId = Number(log.userId);
        if (Number.isInteger(ownerUserId) && ownerUserId > 0) {
          result.set(projectId, ownerUserId);
        }
      }
    }

    return result;
  }

  async createChangeOrder(changeOrderData: InsertChangeOrder, ownerId?: number): Promise<ChangeOrder> {
    const [changeOrder] = await db.insert(changeOrders).values({
      ...changeOrderData,
      ownerId: ownerId || null,
    }).returning();
    
    // Fetch with user hydration
    const hydratedChangeOrder = await this.getChangeOrder(changeOrder.id);
    if (!hydratedChangeOrder) {
      throw new Error("Failed to hydrate newly created change order");
    }
    return hydratedChangeOrder;
  }

  async updateChangeOrder(id: number, changeOrderData: Partial<InsertChangeOrder>, userId?: number): Promise<ChangeOrder | undefined> {
    // Read existing order for audit comparison (matches MemStorage)
    const existingOrder = await this.getChangeOrder(id);
    if (!existingOrder) return undefined;
    const oldStatus = existingOrder.status;
    const oldAmount = existingOrder.amount;

    const updates: any = { ...changeOrderData, updatedAt: new Date() };
    
    // Handle approval metadata (matches MemStorage logic)
    if (changeOrderData.status === 'approved' && oldStatus !== 'approved') {
      updates.approvedById = userId ?? existingOrder.approvedById;
      updates.approvalDate = new Date();
    }

    const [updated] = await db.update(changeOrders)
      .set(updates)
      .where(eq(changeOrders.id, id))
      .returning();
    
    if (!updated) return undefined;

    // Audit logging for status and amount changes (matches MemStorage)
    if (changeOrderData.status && changeOrderData.status !== oldStatus) {
      await this.createAuditLog({
        entityType: 'ChangeOrder',
        entityId: id.toString(),
        action: 'STATUS_CHANGE',
        oldValue: oldStatus,
        newValue: changeOrderData.status,
        userId: userId ?? null,
      });

      // Cross-entity: also log to the associated Task
      if (updated.taskId) {
        await this.createAuditLog({
          entityType: 'Task',
          entityId: updated.taskId.toString(),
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

      // Cross-entity: also log to the associated Task
      if (updated.taskId) {
        await this.createAuditLog({
          entityType: 'Task',
          entityId: updated.taskId.toString(),
          action: 'CHANGE_ORDER_AMOUNT',
          oldValue: oldAmount.toString(),
          newValue: changeOrderData.amount.toString(),
          userId: userId ?? null,
        });
      }
    }

    // Fetch with user hydration
    return this.getChangeOrder(id);
  }

  async deleteChangeOrder(id: number): Promise<boolean> {
    await db.delete(changeOrders).where(eq(changeOrders.id, id));
    return true;
  }

  // ===== BUDGET LOGS =====
  
  async getBudgetLogs(taskId: number): Promise<BudgetLog[]> {
    const result = await db.query.budgetLogs.findMany({
      where: eq(budgetLogs.taskId, taskId),
      with: {
        changedBy: true, // Auto-join user who made the change
      },
      orderBy: desc(budgetLogs.createdAt),
    });
    return result as any[];
  }

  async createBudgetLog(logData: InsertBudgetLog, changedById?: number): Promise<BudgetLog> {
    const [log] = await db.insert(budgetLogs).values({
      ...logData,
      changedById: changedById || null,
    }).returning();
    
    // Fetch with user hydration
    const hydrated = await db.query.budgetLogs.findFirst({
      where: eq(budgetLogs.id, log.id),
      with: {
        changedBy: true,
      }
    });
    
    return hydrated as any;
  }

  // ===== PROJECTS =====
  
  async getProject(id: number): Promise<Project | undefined> {
    const result = await db.query.projects.findFirst({
      where: eq(projects.id, id),
    });
    return result;
  }

  async getAllProjects(): Promise<Project[]> {
    return db.query.projects.findMany();
  }

  async getProjectsByOrganization(
    organizationId: number,
    options?: { limit?: number; offset?: number },
  ): Promise<Project[]> {
    const limit =
      Number.isInteger(options?.limit) && (options?.limit ?? 0) > 0
        ? (options?.limit as number)
        : undefined;
    const offset =
      Number.isInteger(options?.offset) && (options?.offset ?? 0) > 0
        ? (options?.offset as number)
        : undefined;

    return db.query.projects.findMany({
      where: eq(projects.organizationId, organizationId),
      orderBy: desc(projects.id),
      limit,
      offset,
    });
  }

  async createProject(insertProject: InsertProject, organizationId: number): Promise<Project> {
    try {
      return await db.transaction(async (tx) => {
        const [project] = await tx
          .insert(projects)
          .values({
            ...insertProject,
            organizationId,
          })
          .returning();
        return project;
      });
    } catch (error: any) {
      // Check if it's a foreign key constraint error
      if (error.code === '23503' || error.message?.includes('foreign key')) {
        console.error('❌ Foreign key constraint violation in createProject:', error);
        
        // Check if organization exists
        const orgExists = await db.query.organizations.findFirst({
          where: eq(organizations.id, organizationId),
        });
        
        if (!orgExists) {
          throw new Error(`Organization with ID ${organizationId} does not exist. Please ensure the organization is created first.`);
        }
        
        // Re-throw with more context
        throw new Error(`Failed to create project due to database constraint: ${error.message}`);
      }
      
      // Re-throw other errors
      throw error;
    }
  }

  async updateProject(id: number, updateData: Partial<InsertProject>, userId?: number): Promise<Project | undefined> {
    const [updated] = await db.update(projects)
      .set(updateData)
      .where(eq(projects.id, id))
      .returning();
    // Note: userId available for audit trail if needed
    return updated;
  }

  async deleteProject(id: number): Promise<boolean> {
    // First check if project exists
    const project = await this.getProject(id);
    if (!project) return false;

    // Get all tasks for this project
    const projectTasks = await this.getTasksByProject(id);
    
    // Delete progress updates and budget logs for each task
    for (const task of projectTasks) {
      await db.delete(progressUpdates).where(eq(progressUpdates.taskId, task.id));
      await db.delete(budgetLogs).where(eq(budgetLogs.taskId, task.id));
      await db.delete(scenarios).where(eq(scenarios.taskId, task.id));
    }
    
    // Delete all tasks for this project
    await db.delete(tasks).where(eq(tasks.projectId, id));
    
    // Delete change orders for this project
    await db.delete(changeOrders).where(eq(changeOrders.projectId, id));
    
    // Delete chat messages for this project
    await db.delete(chatMessages).where(eq(chatMessages.projectId, id));
    
    // Finally, delete the project itself
    await db.delete(projects).where(eq(projects.id, id));
    
    return true;
  }

  // ===== PROGRESS UPDATES =====
  
  async getProgressUpdate(id: number): Promise<ProgressUpdate | undefined> {
    const result = await db.query.progressUpdates.findFirst({
      where: eq(progressUpdates.id, id),
    });
    return result;
  }

  async getProgressUpdatesByTask(taskId: number): Promise<ProgressUpdate[]> {
    return db.query.progressUpdates.findMany({
      where: eq(progressUpdates.taskId, taskId),
      orderBy: desc(progressUpdates.updatedAt),
    });
  }

  async createProgressUpdate(update: InsertProgressUpdate, userId?: number): Promise<ProgressUpdate> {
    try {
      // Sanitize progress to prevent NaN reaching the database
      const sanitizedProgress = typeof update.progressPercent === 'number' && !isNaN(update.progressPercent)
        ? Math.max(0, Math.min(100, update.progressPercent))
        : 0;

      const [result] = await db.insert(progressUpdates).values({
        ...update,
        progressPercent: sanitizedProgress,
      }).returning();

      // Match MemStorage behavior — update parent task
      // Propagate progress, actualCost, and auto-status to the parent task
      const task = await this.getTask(update.taskId);
      if (task) {
        const taskUpdates: Record<string, any> = {
          progressPercent: sanitizedProgress,
        };
        if (update.actualCost) {
          taskUpdates.actualCost = update.actualCost;
        }
        // Auto-status transitions (mirrors MemStorage logic)
        if (sanitizedProgress >= 100) {
          taskUpdates.status = 'complete';
        } else if (sanitizedProgress > 0 && task.status === 'scheduled') {
          taskUpdates.status = 'active';
        }

        await db.update(tasks)
          .set(taskUpdates)
          .where(eq(tasks.id, update.taskId));

        // Audit: status change
        const oldStatus = task.status;
        if (taskUpdates.status && taskUpdates.status !== oldStatus) {
          await this.createAuditLog({
            entityType: 'Task',
            entityId: task.id.toString(),
            action: 'STATUS_CHANGE',
            oldValue: oldStatus,
            newValue: taskUpdates.status,
            userId: userId ?? null,
          });
        }

        // Audit: progress change
        const previousProgress = task.progressPercent ?? 0;
        if (sanitizedProgress !== previousProgress) {
          await this.createAuditLog({
            entityType: 'Task',
            entityId: task.id.toString(),
            action: 'PROGRESS_UPDATE',
            oldValue: previousProgress.toString(),
            newValue: sanitizedProgress.toString(),
            userId: userId ?? null,
          });
        }

        // Audit: actual cost change
        if (update.actualCost && update.actualCost !== (task.actualCost ?? "0")) {
          await this.createAuditLog({
            entityType: 'Task',
            entityId: task.id.toString(),
            action: 'ACTUAL_COST_UPDATE',
            oldValue: (task.actualCost ?? "0").toString(),
            newValue: update.actualCost.toString(),
            userId: userId ?? null,
          });
        }

      }

      return result;
    } catch (error: any) {
      console.error('❌ [DatabaseStorage] Insert failed:', error.message);
      console.error('   Attempted values:', JSON.stringify(update, null, 2));
      throw error;
    }
  }

  // ===== DASHBOARD DATA =====
  
  async getProjectDashboard(projectId: number): Promise<{ project: Project; tasks: Task[]; changeOrders: ChangeOrder[] } | undefined> {
    const project = await this.getProject(projectId);
    if (!project) return undefined;
    
    const [projectTasks, projectChangeOrders] = await Promise.all([
      this.getTasksByProject(projectId),
      this.getChangeOrdersByProject(projectId),
    ]);
    
    return {
      project,
      tasks: projectTasks,
      changeOrders: projectChangeOrders,
    };
  }

  // ===== USERS =====
  
  async getUser(id: number): Promise<User | undefined> {
    return db.query.users.findFirst({
      where: eq(users.id, id),
    });
  }

  async getAllUsers(): Promise<User[]> {
    return db.query.users.findMany();
  }

  async createUser(userData: InsertUser, organizationId: number): Promise<User> {
    const [user] = await db.insert(users).values({
      ...userData,
      organizationId,
    }).returning();
    return user;
  }

  async updateUser(id: number, userData: Partial<InsertUser>): Promise<User | undefined> {
    const [updated] = await db.update(users)
      .set(userData)
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async deleteUser(id: number): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.query.users.findFirst({
      where: eq(users.email, email),
    });
    return result;
  }

  // ===== USER PREFERENCES =====
  
  async getUserPreferences(userId: number): Promise<UserPreferences | undefined> {
    return db.query.userPreferences.findFirst({
      where: eq(userPreferences.userId, userId),
    });
  }

  async updateUserPreferences(userId: number, prefs: Partial<InsertUserPreferences>): Promise<UserPreferences> {
    const existing = await this.getUserPreferences(userId);
    
    if (existing) {
      const [updated] = await db.update(userPreferences)
        .set({ ...prefs, updatedAt: new Date() })
        .where(eq(userPreferences.userId, userId))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(userPreferences)
        .values({ userId, ...prefs } as any)
        .returning();
      return created;
    }
  }

  // ===== SUPPORT TICKETS =====
  
  async getAllSupportTickets(): Promise<SupportTicket[]> {
    return db.query.supportTickets.findMany({
      orderBy: desc(supportTickets.createdAt),
    });
  }

  async getSupportTicketsByUser(userId: number): Promise<SupportTicket[]> {
    return db.query.supportTickets.findMany({
      where: eq(supportTickets.userId, userId),
      orderBy: desc(supportTickets.createdAt),
    });
  }

  async createSupportTicket(ticket: InsertSupportTicket): Promise<SupportTicket> {
    const [result] = await db.insert(supportTickets).values(ticket).returning();
    return result;
  }

  async updateSupportTicket(id: number, ticket: Partial<InsertSupportTicket>): Promise<SupportTicket | undefined> {
    const [updated] = await db.update(supportTickets)
      .set({ ...ticket, updatedAt: new Date() })
      .where(eq(supportTickets.id, id))
      .returning();
    return updated;
  }

  // ===== USER SESSIONS =====
  
  async createUserSession(sessionData: InsertUserSession): Promise<UserSession> {
    const [session] = await db.insert(userSessions).values(sessionData).returning();
    return session;
  }

  async getUserSessions(userId: number): Promise<UserSession[]> {
    return db.query.userSessions.findMany({
      where: eq(userSessions.userId, userId),
      orderBy: desc(userSessions.lastActivity),
    });
  }

  async updateUserSession(id: number, sessionData: Partial<InsertUserSession>): Promise<UserSession | undefined> {
    const [updated] = await db.update(userSessions)
      .set({ ...sessionData, lastActivity: new Date() })
      .where(eq(userSessions.id, id))
      .returning();
    return updated;
  }

  async terminateUserSession(id: number): Promise<void> {
    await db.update(userSessions)
      .set({ isActive: false, lastActivity: new Date() })
      .where(eq(userSessions.id, id));
  }

  async terminateAllUserSessionsExcept(userId: number, currentSessionId: number): Promise<void> {
    await db.update(userSessions)
      .set({ isActive: false, lastActivity: new Date() })
      .where(
        and(
          eq(userSessions.userId, userId),
          sql`${userSessions.id} != ${currentSessionId}`,
          eq(userSessions.isActive, true)
        )
      );
  }

  // ===== NOTIFICATIONS =====
  
  async createNotification(notification: InsertNotificationHistory): Promise<NotificationHistory> {
    const [result] = await db.insert(notificationHistory).values(notification).returning();
    return result;
  }

  async getNotificationHistory(userId: number): Promise<NotificationHistory[]> {
    return db.query.notificationHistory.findMany({
      where: eq(notificationHistory.userId, userId),
      orderBy: desc(notificationHistory.createdAt),
    });
  }

  async markNotificationAsRead(id: number): Promise<NotificationHistory | undefined> {
    const [updated] = await db.update(notificationHistory)
      .set({ isRead: true })
      .where(eq(notificationHistory.id, id))
      .returning();
    return updated;
  }

  async markAllNotificationsAsRead(userId: number): Promise<void> {
    await db.update(notificationHistory)
      .set({ isRead: true })
      .where(
        and(
          eq(notificationHistory.userId, userId),
          eq(notificationHistory.isRead, false)
        )
      );
  }

  // ===== AUDIT LOGS =====
  
  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const latestForEntity = await db.query.auditLog.findFirst({
      where: and(
        eq(auditLog.entityType, log.entityType),
        eq(auditLog.entityId, log.entityId),
      ),
      orderBy: [desc(auditLog.timestamp), desc(auditLog.id)],
    });

    const prevHash = latestForEntity?.entryHash ?? null;
    const chainVersion = 1;
    const userId = log.userId ?? null;
    const oldValue = log.oldValue ?? null;
    const newValue = log.newValue ?? null;
    const entryHash = computeAuditEntryHash({
      userId,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      oldValue,
      newValue,
      prevHash,
      chainVersion,
    });

    const [result] = await db
      .insert(auditLog)
      .values({
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        userId,
        oldValue,
        newValue,
        prevHash,
        entryHash,
        chainVersion,
      })
      .returning();
    return result;
  }

  async getAuditLogs(entityType?: string, entityId?: string): Promise<AuditLog[]> {
    if (entityType && entityId) {
      return db.query.auditLog.findMany({
        where: and(
          eq(auditLog.entityType, entityType),
          eq(auditLog.entityId, entityId)
        ),
        orderBy: desc(auditLog.timestamp),
      });
    }
    
    return db.query.auditLog.findMany({
      orderBy: desc(auditLog.timestamp),
    });
  }

  // ===== ROLES =====
  
  async getAllRoles(): Promise<Role[]> {
    return db.query.roles.findMany();
  }

  async createRole(roleData: InsertRole): Promise<Role> {
    const [role] = await db.insert(roles).values(roleData).returning();
    return role;
  }

  async updateRole(id: number, roleData: Partial<InsertRole>): Promise<Role | undefined> {
    const [updated] = await db.update(roles)
      .set(roleData)
      .where(eq(roles.id, id))
      .returning();
    return updated;
  }

  async deleteRole(id: number): Promise<void> {
    await db.delete(roles).where(eq(roles.id, id));
  }

  // ===== CHAT MESSAGES =====
  
  async saveChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    const [result] = await db.insert(chatMessages).values(message).returning();
    return result;
  }

  async getChatMessages(projectId: number): Promise<ChatMessage[]> {
    return db.query.chatMessages.findMany({
      where: eq(chatMessages.projectId, projectId),
      orderBy: chatMessages.createdAt, // Ascending order (oldest first) for chat
    });
  }

  async clearChatMessages(projectId: number): Promise<void> {
    await db.delete(chatMessages).where(eq(chatMessages.projectId, projectId));
  }

  // ===== SCENARIOS =====
  
  async saveScenario(scenarioData: InsertScenario): Promise<Scenario> {
    const [scenario] = await db.insert(scenarios).values(scenarioData).returning();
    return scenario;
  }

  async getScenarios(taskId: number): Promise<Scenario[]> {
    return db.query.scenarios.findMany({
      where: eq(scenarios.taskId, taskId),
      orderBy: desc(scenarios.createdAt),
    });
  }

  async getScenario(id: number): Promise<Scenario | undefined> {
    return db.query.scenarios.findFirst({
      where: eq(scenarios.id, id),
    });
  }

  async deleteScenario(id: number): Promise<void> {
    await db.delete(scenarios).where(eq(scenarios.id, id));
  }

  // ===== BUDGET UPDATE - Special handler for task budget updates =====
  
  async updateTaskBudget(taskId: number, newAmount: string, reason: string, changedById?: number, userId?: number): Promise<{ task: Task; log: BudgetLog }> {
    const task = await this.getTask(taskId);
    if (!task) {
      throw new Error("Task not found");
    }

    const previousAmount = task.estimatedCost;
    // CRITICAL FIX: Prevent NaN by adding fallbacks to parseFloat
    const prevValue = parseFloat(previousAmount) || 0;
    const nextValue = parseFloat(newAmount) || 0;
    const changeAmount = (nextValue - prevValue).toString();

    // Update task
    await db.update(tasks)
      .set({ estimatedCost: newAmount })
      .where(eq(tasks.id, taskId));

    // Create budget log
    const log = await this.createBudgetLog({
      taskId,
      previousAmount,
      newAmount,
      changeAmount,
      reason,
    }, changedById);

    const updatedTask = await this.getTask(taskId);
    return { task: updatedTask!, log };
  }
}

// Export the appropriate storage implementation
// Use DatabaseStorage if DATABASE_URL is set, otherwise use MemStorage for tests
export const storage = process.env.DATABASE_URL 
  ? new DatabaseStorage() 
  : new MemStorage();
