import { projects, tasks, progressUpdates, users, roles, chatMessages, scenarios, auditLog, type Project, type Task, type ProgressUpdate, type User, type Role, type ChatMessage, type Scenario, type AuditLog, type InsertProject, type InsertTask, type InsertProgressUpdate, type InsertUser, type InsertRole, type InsertChatMessage, type InsertScenario, type InsertAuditLog } from "@shared/schema";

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
  updateTask(id: number, task: Partial<InsertTask>): Promise<Task | undefined>;

  // Progress Updates
  getProgressUpdate(id: number): Promise<ProgressUpdate | undefined>;
  getProgressUpdatesByTask(taskId: number): Promise<ProgressUpdate[]>;
  createProgressUpdate(update: InsertProgressUpdate): Promise<ProgressUpdate>;

  // Dashboard Data
  getProjectDashboard(projectId: number): Promise<{ project: Project; tasks: Task[] } | undefined>;

  // NEW: Users Management
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<InsertUser>): Promise<User | undefined>;
  deleteUser(id: number): Promise<void>;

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
}

export class MemStorage implements IStorage {
  private projects: Map<number, Project>;
  private tasks: Map<number, Task>;
  private progressUpdates: Map<number, ProgressUpdate>;
  private users: Map<number, User>;
  private roles: Map<number, Role>;
  private chatMessages: Map<number, ChatMessage>;
  private scenarios: Map<number, Scenario>;
  private auditLogs: Map<number, AuditLog>;
  private currentProjectId: number;
  private currentTaskId: number;
  private currentProgressUpdateId: number;
  private currentUserId: number;
  private currentRoleId: number;
  private currentChatMessageId: number;
  private currentScenarioId: number;
  private currentAuditLogId: number;
  
  // Add locks to prevent race conditions in concurrent operations
  private operationLocks: Map<string, Promise<any>> = new Map();
  
  // Add baselines property for in-memory storage
  public baselines: any[] = [];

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
    this.users = new Map();
    this.roles = new Map();
    this.chatMessages = new Map();
    this.scenarios = new Map();
    this.auditLogs = new Map();
    this.currentProjectId = 1;
    this.currentTaskId = 1;
    this.currentProgressUpdateId = 1;
    this.currentUserId = 1;
    this.currentRoleId = 1;
    this.currentChatMessageId = 1;
    this.currentScenarioId = 1;
    this.currentAuditLogId = 1;

    // Initialize with sample project
    this.initializeSampleData();
    this.initializeSampleUsersAndRoles();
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
        dependencies: "",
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
        dependencies: "1",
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
        dependencies: "2",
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
        dependencies: "3",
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
        dependencies: "4",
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
        dependencies: "",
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
        dependencies: "6",
        createdAt: new Date(),
      },

    ];

    const allTasks = [...sampleTasks, ...additionalTasks];
    allTasks.forEach(task => {
      this.tasks.set(task.id, task);
    });
    this.currentTaskId = 8;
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
      };
      this.tasks.set(id, task);
      return task;
    });
  }

  async updateTask(id: number, updateData: Partial<InsertTask>): Promise<Task | undefined> {
    const task = this.tasks.get(id);
    if (!task) return undefined;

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
    
    this.tasks.set(id, updatedTask);
    return updatedTask;
  }

  // Progress Updates
  async getProgressUpdate(id: number): Promise<ProgressUpdate | undefined> {
    return this.progressUpdates.get(id);
  }

  async getProgressUpdatesByTask(taskId: number): Promise<ProgressUpdate[]> {
    return Array.from(this.progressUpdates.values()).filter(update => update.taskId === taskId);
  }

  async createProgressUpdate(insertUpdate: InsertProgressUpdate): Promise<ProgressUpdate> {
    const id = this.currentProgressUpdateId++;
    const update: ProgressUpdate = {
      ...insertUpdate,
      notes: insertUpdate.notes || null,
      id,
      updatedAt: new Date(),
    };
    this.progressUpdates.set(id, update);

    // Update the task's progress and actual cost
    const task = this.tasks.get(insertUpdate.taskId);
    if (task) {
      const updatedTask = {
        ...task,
        progressPercent: insertUpdate.progressPercent,
        actualCost: insertUpdate.actualCost || task.actualCost,
      };
      this.tasks.set(task.id, updatedTask);
    }

    return update;
  }

  // Dashboard Data
  async getProjectDashboard(projectId: number): Promise<{ project: Project; tasks: Task[] } | undefined> {
    const project = await this.getProject(projectId);
    if (!project) return undefined;
    
    const tasks = await this.getTasksByProject(projectId);
    return { project, tasks };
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
      ...userData,
      roleId: userData.roleId || null,
      lastActive: new Date(),
      createdAt: new Date(),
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
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async deleteUser(id: number): Promise<void> {
    this.users.delete(id);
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
      },
      {
        id: 2,
        name: "Mike Rodriguez",
        email: "mike.rodriguez@company.com", 
        roleId: 2,
        status: "active",
        lastActive: new Date(),
        createdAt: new Date(),
      },
      {
        id: 3,
        name: "Emma Wilson",
        email: "emma.wilson@company.com",
        roleId: 3,
        status: "active",
        lastActive: new Date(),
        createdAt: new Date(),
      },
      {
        id: 4,
        name: "David Park",
        email: "david.park@company.com",
        roleId: 2,
        status: "inactive",
        lastActive: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
        createdAt: new Date(),
      },
    ];

    // Store sample data
    sampleRoles.forEach(role => this.roles.set(role.id, role));
    sampleUsers.forEach(user => this.users.set(user.id, user));

    // Update counters
    this.currentRoleId = Math.max(...sampleRoles.map(r => r.id)) + 1;
    this.currentUserId = Math.max(...sampleUsers.map(u => u.id)) + 1;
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
}

export const storage = new MemStorage();
