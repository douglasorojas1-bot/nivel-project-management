import { projects, tasks, progressUpdates, type Project, type Task, type ProgressUpdate, type InsertProject, type InsertTask, type InsertProgressUpdate } from "@shared/schema";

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
}

export class MemStorage implements IStorage {
  private projects: Map<number, Project>;
  private tasks: Map<number, Task>;
  private progressUpdates: Map<number, ProgressUpdate>;
  private currentProjectId: number;
  private currentTaskId: number;
  private currentProgressUpdateId: number;

  constructor() {
    this.projects = new Map();
    this.tasks = new Map();
    this.progressUpdates = new Map();
    this.currentProjectId = 1;
    this.currentTaskId = 1;
    this.currentProgressUpdateId = 1;

    // Initialize with sample project
    this.initializeSampleData();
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
      {
        id: 3,
        name: "Queens Warehouse Facility",
        description: "Industrial warehouse and distribution center in Queens",
        location: "Long Island City, Queens",
        startDate: new Date('2025-02-15'),
        endDate: new Date('2025-09-30'),
        totalBudget: "1650000",
        createdAt: new Date(),
      },
      {
        id: 4,
        name: "Bronx Mixed-Use Development",
        description: "Mixed-use residential and retail development in the Bronx",
        location: "South Bronx, NYC",
        startDate: new Date('2025-04-01'),
        endDate: new Date('2026-01-31'),
        totalBudget: "3200000",
        createdAt: new Date(),
      }
    ];

    sampleProjects.forEach(project => {
      this.projects.set(project.id, project);
    });
    this.currentProjectId = 5;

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
      // Project 3: Queens Warehouse
      {
        id: 8,
        projectId: 3,
        name: "Design & Engineering",
        description: "Architectural and engineering design completion",
        startDate: new Date('2025-02-15'),
        endDate: new Date('2025-04-01'),
        baselineStartDate: new Date('2025-02-15'),
        baselineEndDate: new Date('2025-03-30'),
        estimatedCost: "120000",
        actualCost: "118000",
        progressPercent: 95,
        status: "active",
        dependencies: "",
        createdAt: new Date(),
      },
      {
        id: 9,
        projectId: 3,
        name: "Warehouse Construction",
        description: "Main warehouse structure and systems installation",
        startDate: new Date('2025-04-02'),
        endDate: new Date('2025-08-15'),
        baselineStartDate: new Date('2025-03-31'),
        baselineEndDate: new Date('2025-08-01'),
        estimatedCost: "580000",
        actualCost: "0",
        progressPercent: 0,
        status: "scheduled",
        dependencies: "8",
        createdAt: new Date(),
      },
      // Project 4: Bronx Mixed-Use
      {
        id: 10,
        projectId: 4,
        name: "Permits & Zoning",
        description: "Municipal permits and zoning approvals",
        startDate: new Date('2025-04-01'),
        endDate: new Date('2025-06-15'),
        baselineStartDate: new Date('2025-04-01'),
        baselineEndDate: new Date('2025-06-01'),
        estimatedCost: "75000",
        actualCost: "0",
        progressPercent: 0,
        status: "scheduled",
        dependencies: "",
        createdAt: new Date(),
      }
    ];

    const allTasks = [...sampleTasks, ...additionalTasks];
    allTasks.forEach(task => {
      this.tasks.set(task.id, task);
    });
    this.currentTaskId = 11;
  }

  // Projects
  async getProject(id: number): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async getAllProjects(): Promise<Project[]> {
    return Array.from(this.projects.values());
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const id = this.currentProjectId++;
    const project: Project = {
      ...insertProject,
      id,
      createdAt: new Date(),
    };
    this.projects.set(id, project);
    return project;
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
    const id = this.currentTaskId++;
    const task: Task = {
      ...insertTask,
      id,
      createdAt: new Date(),
    };
    this.tasks.set(id, task);
    return task;
  }

  async updateTask(id: number, updateData: Partial<InsertTask>): Promise<Task | undefined> {
    const task = this.tasks.get(id);
    if (!task) return undefined;

    const updatedTask = { ...task, ...updateData };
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
}

export const storage = new MemStorage();
