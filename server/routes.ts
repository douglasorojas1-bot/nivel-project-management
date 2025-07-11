import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertProjectSchema, insertTaskSchema, insertProgressUpdateSchema } from "@shared/schema";

// Helper functions for schedule metrics
function calculateTotalFloat(tasks: any[]): number {
  if (!tasks || tasks.length === 0) return 0;
  
  let totalFloat = 0;
  const currentDate = new Date();
  
  tasks.forEach(task => {
    const startDate = new Date(task.startDate);
    const endDate = new Date(task.endDate);
    const progress = task.progressPercent || 0;
    
    // Calculate float based on schedule flexibility
    if (progress < 100) {
      const totalDuration = endDate.getTime() - startDate.getTime();
      const remainingDuration = totalDuration * (1 - progress / 100);
      const scheduledEndTime = endDate.getTime();
      const currentTime = currentDate.getTime();
      
      // Simple float calculation: time remaining vs scheduled
      const float = Math.max(0, Math.floor((scheduledEndTime - currentTime) / (1000 * 60 * 60 * 24)));
      totalFloat += float;
    }
  });
  
  return totalFloat;
}

function calculateResourceEfficiency(tasks: any[]): number {
  if (!tasks || tasks.length === 0) return 0;
  
  const activeTasks = tasks.filter(task => {
    const progress = task.progressPercent || 0;
    return progress > 0 && progress < 100;
  }).length;
  
  const totalTasks = tasks.length;
  return totalTasks > 0 ? Math.round((activeTasks / totalTasks) * 100) : 0;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Projects
  app.get("/api/projects", async (req, res) => {
    try {
      const projects = await storage.getAllProjects();
      res.json(projects);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.get("/api/projects/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const project = await storage.getProject(id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  app.post("/api/projects", async (req, res) => {
    try {
      // Transform the request data to match schema expectations
      const projectData = {
        ...req.body,
        startDate: new Date(req.body.startDate),
        endDate: new Date(req.body.endDate),
        totalBudget: req.body.totalBudget.toString(),
      };
      
      const result = insertProjectSchema.safeParse(projectData);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid project data", errors: result.error.errors });
      }

      const project = await storage.createProject(result.data);
      res.status(201).json(project);
    } catch (error) {
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  app.patch("/api/projects/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      // Transform the request data to match schema expectations
      const projectData: any = { ...req.body };
      if (req.body.startDate) {
        projectData.startDate = new Date(req.body.startDate);
      }
      if (req.body.endDate) {
        projectData.endDate = new Date(req.body.endDate);
      }
      if (req.body.totalBudget) {
        projectData.totalBudget = req.body.totalBudget.toString();
      }
      
      const project = await storage.updateProject(id, projectData);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      res.json(project);
    } catch (error) {
      res.status(500).json({ message: "Failed to update project" });
    }
  });

  // Tasks
  app.get("/api/projects/:projectId/tasks", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const tasks = await storage.getTasksByProject(projectId);
      res.json(tasks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.post("/api/projects/:projectId/tasks", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      
      // Transform the request data to match schema expectations
      const taskData = {
        ...req.body,
        projectId,
        startDate: new Date(req.body.startDate),
        endDate: new Date(req.body.endDate),
        estimatedCost: req.body.estimatedCost.toString(),
        actualCost: req.body.actualCost?.toString() || "0",
      };
      
      const result = insertTaskSchema.safeParse(taskData);
      
      if (!result.success) {
        return res.status(400).json({ message: "Invalid task data", errors: result.error.errors });
      }

      const task = await storage.createTask(result.data);
      res.status(201).json(task);
    } catch (error) {
      res.status(500).json({ message: "Failed to create task" });
    }
  });

  app.patch("/api/tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const task = await storage.updateTask(id, req.body);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      res.status(500).json({ message: "Failed to update task" });
    }
  });

  // Progress Updates
  app.post("/api/tasks/:taskId/progress", async (req, res) => {
    try {
      const taskId = parseInt(req.params.taskId);
      const result = insertProgressUpdateSchema.safeParse({
        ...req.body,
        taskId,
      });
      
      if (!result.success) {
        return res.status(400).json({ message: "Invalid progress data", errors: result.error.errors });
      }

      const update = await storage.createProgressUpdate(result.data);
      res.status(201).json(update);
    } catch (error) {
      res.status(500).json({ message: "Failed to create progress update" });
    }
  });

  // Project Dashboard Data
  app.get("/api/projects/:id/dashboard", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const project = await storage.getProject(id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const tasks = await storage.getTasksByProject(id);
      
      res.json({
        project,
        tasks,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch dashboard data" });
    }
  });

  // AI Analysis Route
  app.post("/api/ai/analyze", async (req, res) => {
    try {
      const { projectData, question } = req.body;
      
      if (!projectData || !question) {
        return res.status(400).json({ message: "Missing project data or question" });
      }

      if (!process.env.ANTHROPIC_API_KEY) {
        return res.status(500).json({ message: 'ANTHROPIC_API_KEY is not configured. Please add your API key to enable AI analysis.' });
      }

      // Calculate metrics using centralized server-side calculation
      const { calculateEarnedValueMetrics } = await import('./lib/earned-value-calculations');
      const earnedValueMetrics = calculateEarnedValueMetrics(projectData.tasks);

      const analysisData = {
        ...projectData,
        earnedValueMetrics,
      };

      // Use centralized AI service
      const { analyzeProjectWithQuestion } = await import('./lib/ai-services');
      const analysis = await analyzeProjectWithQuestion(analysisData, question);
      
      res.json({ analysis });
    } catch (error: any) {
      console.error('AI Analysis Error:', error);
      res.status(500).json({ 
        message: error.message || "Failed to analyze project data"
      });
    }
  });

  // AI Validation Route
  app.post("/api/ai/validate-dashboard", async (req, res) => {
    try {
      const { project, tasks, currentPage } = req.body;
      
      if (!project || !tasks) {
        return res.status(400).json({ message: "Missing required project or task data" });
      }

      if (!process.env.ANTHROPIC_API_KEY) {
        return res.status(500).json({ message: 'ANTHROPIC_API_KEY is not configured. Please add your API key to enable AI analysis.' });
      }

      console.log('🤖 Claude AI Validation Request:', {
        project: project.name,
        tasks: tasks.length,
        currentPage: currentPage || 'dashboard'
      });

      // Calculate metrics using centralized server-side calculation
      const { calculateEarnedValueMetrics } = await import('./lib/earned-value-calculations');
      const earnedValueMetrics = calculateEarnedValueMetrics(tasks);

      // Calculate the true, cost-weighted Percent Complete using EV/Budget (industry standard)
      const projectBudget = parseFloat(project.totalBudget || "0");
      const percentComplete = projectBudget > 0 ? (earnedValueMetrics.earnedValue / projectBudget) * 100 : 0;
      const budgetUtilization = projectBudget > 0 ? (earnedValueMetrics.actualCost / projectBudget) * 100 : 0;

      // Create enriched data object with calculated metrics
      const enrichedData = {
        project,
        tasks,
        currentPage: currentPage || 'dashboard',
        earnedValueMetrics: {
          pv: earnedValueMetrics.plannedValue,
          ev: earnedValueMetrics.earnedValue,
          ac: earnedValueMetrics.actualCost,
          spi: earnedValueMetrics.schedulePerformanceIndex,
          cpi: earnedValueMetrics.costPerformanceIndex,
          scheduleVariance: earnedValueMetrics.scheduleVariance,
          costVariance: earnedValueMetrics.costVariance
        },
        healthMetrics: {
          percentComplete, // Industry-standard cost-weighted metric (EV/Budget)
          budgetUtilization,
          scheduleVariance: earnedValueMetrics.scheduleVariance,
          costVariance: earnedValueMetrics.costVariance
        },
        scheduleMetrics: {
          criticalPathTasks: tasks.filter(t => (t.progressPercent || 0) < 100).length,
          totalFloat: calculateTotalFloat(tasks),
          resourceEfficiency: calculateResourceEfficiency(tasks)
        },
        validationResults: []
      };

      console.log('🔍 Debug: Sending to Claude AI:', {
        projectName: project.name,
        taskCount: tasks.length,
        spi: earnedValueMetrics.schedulePerformanceIndex.toFixed(3),
        cpi: earnedValueMetrics.costPerformanceIndex.toFixed(3),
        budgetUtilization: budgetUtilization.toFixed(1) + '%'
      });

      // Use centralized AI service
      const { validateDashboard } = await import('./lib/ai-services');
      const analysis = await validateDashboard(enrichedData);
      
      res.json({ analysis });
    } catch (error: any) {
      console.error('AI Validation Error:', error);
      res.status(500).json({ 
        message: error.message || "Failed to validate dashboard data"
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
