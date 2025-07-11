import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertProjectSchema, insertTaskSchema, insertProgressUpdateSchema } from "@shared/schema";
import { analyzeProjectData } from "./anthropic";
import { analyzeProjectData as analyzeValidation, analyzeVisualConsistency } from "./ai-validation";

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

      // Calculate earned value metrics for AI analysis
      const tasks = projectData.tasks;
      let earnedValueMetrics = {
        plannedValue: 0,
        earnedValue: 0,
        actualCost: 0,
        scheduleVariance: 0,
        costVariance: 0,
        schedulePerformanceIndex: 0,
        costPerformanceIndex: 0,
      };

      if (tasks && tasks.length > 0) {
        const currentDate = new Date();
        let plannedValue = 0;
        let earnedValue = 0;
        let actualCost = 0;

        tasks.forEach((task: any) => {
          const startDate = new Date(task.startDate);
          const endDate = new Date(task.endDate);
          const estimatedCost = parseFloat(task.estimatedCost);
          const taskActualCost = parseFloat(task.actualCost || "0");
          const progress = (task.progressPercent || 0) / 100;

          // Calculate Planned Value (PV)
          if (currentDate >= endDate) {
            plannedValue += estimatedCost;
          } else if (currentDate >= startDate) {
            const totalDuration = endDate.getTime() - startDate.getTime();
            const elapsedDuration = currentDate.getTime() - startDate.getTime();
            const timeProgress = Math.min(elapsedDuration / totalDuration, 1);
            plannedValue += estimatedCost * timeProgress;
          }

          // Calculate Earned Value (EV)
          earnedValue += estimatedCost * progress;

          // Calculate Actual Cost (AC)
          actualCost += taskActualCost;
        });

        const scheduleVariance = earnedValue - plannedValue;
        const costVariance = earnedValue - actualCost;
        const schedulePerformanceIndex = plannedValue > 0 ? earnedValue / plannedValue : 0;
        const costPerformanceIndex = actualCost > 0 ? earnedValue / actualCost : 0;

        earnedValueMetrics = {
          plannedValue,
          earnedValue,
          actualCost,
          scheduleVariance,
          costVariance,
          schedulePerformanceIndex,
          costPerformanceIndex,
        };
      }

      const analysisData = {
        ...projectData,
        earnedValueMetrics,
      };

      const analysis = await analyzeProjectData(analysisData, question);
      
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

      console.log('🤖 Claude AI Validation Request:', {
        project: project.name,
        tasks: tasks.length,
        currentPage: currentPage || 'dashboard'
      });

      // Calculate earned value metrics from the incoming data
      const now = new Date();
      let pv = 0; // Planned Value
      let ev = 0; // Earned Value
      let ac = 0; // Actual Cost
      let totalCost = 0;
      let totalProgress = 0;

      // CORRECT PV CALCULATION: Task-by-task based on individual schedules
      tasks.forEach(task => {
        const taskStart = new Date(task.startDate);
        const taskEnd = new Date(task.endDate);
        const taskCost = task.estimatedCost || 0;
        totalCost += taskCost;
        
        // --- CORRECT PV CALCULATION ---
        const taskDuration = (taskEnd.getTime() - taskStart.getTime());
        if (now >= taskEnd) {
          // Task was scheduled to be finished by now, its entire cost is part of the PV
          pv += taskCost;
        } else if (now > taskStart && taskDuration > 0) {
          // Task is in progress, calculate the planned progress based on time elapsed
          const elapsedTaskTime = (now.getTime() - taskStart.getTime());
          const scheduledProgress = elapsedTaskTime / taskDuration;
          pv += taskCost * scheduledProgress;
        }
        // If task is scheduled for the future (now < taskStart), its PV contribution is 0

        // --- EV and AC Calculations (these were already correct) ---
        ev += taskCost * (task.progress / 100);
        ac += task.actualCost || 0;
        totalProgress += task.progress;
      });

      const overallProgress = tasks.length > 0 ? totalProgress / tasks.length : 0;
      const budgetUtilization = project.budget ? (ac / project.budget) * 100 : 0;
      const scheduleVariance = ev - pv;
      const costVariance = ev - ac;
      const spi = pv > 0 ? ev / pv : 1.0;
      const cpi = ac > 0 ? ev / ac : 1.0;

      // Create enriched data object with calculated metrics
      const enrichedData = {
        project,
        tasks,
        currentPage: currentPage || 'dashboard',
        earnedValueMetrics: {
          pv,
          ev,
          ac,
          spi,
          cpi,
          scheduleVariance,
          costVariance
        },
        healthMetrics: {
          overallProgress,
          budgetUtilization,
          scheduleVariance,
          costVariance
        },
        scheduleMetrics: {
          criticalPathTasks: tasks.filter(t => t.progress < 100).length,
          totalFloat: 0,
          resourceEfficiency: 87
        },
        validationResults: []
      };

      console.log('🔍 Debug: Sending to Claude AI:', {
        projectName: project.name,
        taskCount: tasks.length,
        spi: spi.toFixed(3),
        cpi: cpi.toFixed(3),
        budgetUtilization: budgetUtilization.toFixed(1) + '%'
      });
      
      const analysis = await analyzeProjectData(enrichedData);
      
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
