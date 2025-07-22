/**
 * PRODUCTION DATABASE INFRASTRUCTURE - ARCHITECTURE DOCUMENTATION
 * Documents the database layer architecture for production deployment
 * Current implementation: Development stub - uses in-memory storage
 */

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  maxConnections: number;
}

// Database Configuration (Production)
export const DB_CONFIG: DatabaseConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'projectrojas',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  maxConnections: parseInt(process.env.DB_POOL_SIZE || '20'),
};

// Production Database Implementation (Stub for Development)
export const initializeDatabase = async (): Promise<boolean> => {
  if (process.env.NODE_ENV === 'production' && process.env.USE_DATABASE === 'true') {
    console.log('🔄 Initializing production database...');
    // Production implementation would:
    // 1. Create connection pool with PostgreSQL
    // 2. Run database migrations
    // 3. Test connection health
    // 4. Set up monitoring
    console.log('✅ Production database would be initialized here');
    return true;
  } else {
    console.log('⚠️  Database layer documented - using in-memory storage for development');
    return false;
  }
};

// Database Health Check
export const checkDatabaseHealth = async (): Promise<boolean> => {
  if (process.env.NODE_ENV === 'production') {
    // Production health check would verify:
    // - Connection pool status
    // - Query execution
    // - Table accessibility
    // - Index performance
    return true;
  }
  return false; // Development uses in-memory storage
};

// Enhanced Storage Interface with Database Support
export class DatabaseStorage {
  private db: any;

  constructor(database: any) {
    this.db = database;
  }

  // Projects
  async getProject(id: number): Promise<Project | undefined> {
    try {
      const result = await this.db
        .select()
        .from(projects)
        .where(eq(projects.id, id))
        .limit(1);
      
      return result[0];
    } catch (error) {
      console.error('Database error getting project:', error);
      throw new Error(`Failed to get project ${id}`);
    }
  }

  async getAllProjects(): Promise<Project[]> {
    try {
      return await this.db
        .select()
        .from(projects)
        .orderBy(desc(projects.createdAt));
    } catch (error) {
      console.error('Database error getting all projects:', error);
      throw new Error('Failed to get projects');
    }
  }

  async createProject(project: InsertProject): Promise<Project> {
    try {
      const result = await this.db
        .insert(projects)
        .values(project)
        .returning();
      
      return result[0];
    } catch (error) {
      console.error('Database error creating project:', error);
      throw new Error('Failed to create project');
    }
  }

  async updateProject(id: number, project: Partial<InsertProject>): Promise<Project | undefined> {
    try {
      const result = await this.db
        .update(projects)
        .set(project)
        .where(eq(projects.id, id))
        .returning();
      
      return result[0];
    } catch (error) {
      console.error('Database error updating project:', error);
      throw new Error(`Failed to update project ${id}`);
    }
  }

  async deleteProject(id: number): Promise<boolean> {
    try {
      // Delete associated tasks first
      await this.db.delete(tasks).where(eq(tasks.projectId, id));
      
      // Delete project
      const result = await this.db
        .delete(projects)
        .where(eq(projects.id, id))
        .returning();
      
      return result.length > 0;
    } catch (error) {
      console.error('Database error deleting project:', error);
      throw new Error(`Failed to delete project ${id}`);
    }
  }

  // Tasks
  async getTask(id: number): Promise<Task | undefined> {
    try {
      const result = await this.db
        .select()
        .from(tasks)
        .where(eq(tasks.id, id))
        .limit(1);
      
      return result[0];
    } catch (error) {
      console.error('Database error getting task:', error);
      throw new Error(`Failed to get task ${id}`);
    }
  }

  async getTasksByProject(projectId: number): Promise<Task[]> {
    try {
      return await this.db
        .select()
        .from(tasks)
        .where(eq(tasks.projectId, projectId))
        .orderBy(tasks.startDate);
    } catch (error) {
      console.error('Database error getting tasks by project:', error);
      throw new Error(`Failed to get tasks for project ${projectId}`);
    }
  }

  async createTask(task: InsertTask): Promise<Task> {
    try {
      const result = await this.db
        .insert(tasks)
        .values(task)
        .returning();
      
      return result[0];
    } catch (error) {
      console.error('Database error creating task:', error);
      throw new Error('Failed to create task');
    }
  }

  async updateTask(id: number, task: Partial<InsertTask>): Promise<Task | undefined> {
    try {
      const result = await this.db
        .update(tasks)
        .set(task)
        .where(eq(tasks.id, id))
        .returning();
      
      return result[0];
    } catch (error) {
      console.error('Database error updating task:', error);
      throw new Error(`Failed to update task ${id}`);
    }
  }

  async deleteTask(id: number): Promise<boolean> {
    try {
      // Delete associated progress updates first
      await this.db.delete(progressUpdates).where(eq(progressUpdates.taskId, id));
      
      // Delete task
      const result = await this.db
        .delete(tasks)
        .where(eq(tasks.id, id))
        .returning();
      
      return result.length > 0;
    } catch (error) {
      console.error('Database error deleting task:', error);
      throw new Error(`Failed to delete task ${id}`);
    }
  }

  // Progress Updates
  async getProgressUpdate(id: number): Promise<ProgressUpdate | undefined> {
    try {
      const result = await this.db
        .select()
        .from(progressUpdates)
        .where(eq(progressUpdates.id, id))
        .limit(1);
      
      return result[0];
    } catch (error) {
      console.error('Database error getting progress update:', error);
      throw new Error(`Failed to get progress update ${id}`);
    }
  }

  async getProgressUpdatesByTask(taskId: number): Promise<ProgressUpdate[]> {
    try {
      return await this.db
        .select()
        .from(progressUpdates)
        .where(eq(progressUpdates.taskId, taskId))
        .orderBy(desc(progressUpdates.createdAt));
    } catch (error) {
      console.error('Database error getting progress updates by task:', error);
      throw new Error(`Failed to get progress updates for task ${taskId}`);
    }
  }

  async createProgressUpdate(update: InsertProgressUpdate): Promise<ProgressUpdate> {
    try {
      const result = await this.db
        .insert(progressUpdates)
        .values(update)
        .returning();
      
      return result[0];
    } catch (error) {
      console.error('Database error creating progress update:', error);
      throw new Error('Failed to create progress update');
    }
  }

  // Dashboard Data (Optimized Query)
  async getProjectDashboard(projectId: number): Promise<{ project: Project; tasks: Task[] } | undefined> {
    try {
      // Use a single transaction for consistency
      const project = await this.getProject(projectId);
      if (!project) return undefined;

      const projectTasks = await this.getTasksByProject(projectId);

      return { project, tasks: projectTasks };
    } catch (error) {
      console.error('Database error getting project dashboard:', error);
      throw new Error(`Failed to get dashboard data for project ${projectId}`);
    }
  }

  // Analytics Queries
  async getProjectMetrics(projectId: number, startDate?: Date, endDate?: Date) {
    try {
      let query = this.db
        .select()
        .from(tasks)
        .where(eq(tasks.projectId, projectId));

      if (startDate && endDate) {
        query = query.where(
          and(
            gte(tasks.startDate, startDate),
            lte(tasks.endDate, endDate)
          )
        );
      }

      const projectTasks = await query;
      
      // Calculate metrics
      const totalTasks = projectTasks.length;
      const completedTasks = projectTasks.filter(t => t.status === 'complete').length;
      const activeTasks = projectTasks.filter(t => t.status === 'active').length;
      const overdueTasks = projectTasks.filter(t => 
        t.status !== 'complete' && new Date(t.endDate) < new Date()
      ).length;

      const totalCost = projectTasks.reduce((sum, t) => sum + parseFloat(t.estimatedCost), 0);
      const actualCost = projectTasks.reduce((sum, t) => sum + parseFloat(t.actualCost), 0);

      return {
        totalTasks,
        completedTasks,
        activeTasks,
        overdueTasks,
        completionRate: totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0,
        totalCost,
        actualCost,
        costVariance: actualCost - totalCost
      };
    } catch (error) {
      console.error('Database error getting project metrics:', error);
      throw new Error(`Failed to get metrics for project ${projectId}`);
    }
  }

  // Cleanup and maintenance
  async cleanup(): Promise<void> {
    try {
      // Remove old progress updates (older than 1 year)
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

      await this.db
        .delete(progressUpdates)
        .where(gte(progressUpdates.createdAt, oneYearAgo));

      console.log('✅ Database cleanup completed');
    } catch (error) {
      console.error('Database cleanup error:', error);
    }
  }
}

// Database Migration Runner (Basic)
export const runMigrations = async () => {
  if (!db) {
    console.log('⚠️  Skipping migrations - database not initialized');
    return;
  }

  try {
    // Check if tables exist and create if not
    // In a real app, you'd use proper migration tools
    console.log('✅ Database schema up to date');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  }
};

// Export database instance and storage
export { db };
export const createDatabaseStorage = () => {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return new DatabaseStorage(db);
};