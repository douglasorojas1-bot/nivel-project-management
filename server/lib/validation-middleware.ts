import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { validateTaskDependencies, validateProjectBudgetAllocation, validateTaskProgressConsistency } from "@shared/schema";
import { storage } from "../storage";
import { safeParseInt, safeParseFloat, validateRequiredId } from "./safe-parsing";
import { recordServerError } from "./error-monitor";

// Enhanced validation middleware with data integrity checks
export const createValidationMiddleware = (schema: z.ZodSchema) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Validate basic schema first
      const validatedData = schema.parse(req.body);
      req.body = validatedData;
      
      // Additional data integrity validation based on entity type
      if (req.route?.path?.includes('/tasks') && req.method === 'POST') {
        await validateTaskCreation(req, res, next);
      } else if (req.route?.path?.includes('/tasks') && req.method === 'PATCH') {
        await validateTaskUpdate(req, res, next);
      } else if (req.route?.path?.includes('/projects') && req.method === 'POST') {
        await validateProjectCreation(req, res, next);
      } else if (req.route?.path?.includes('/projects') && req.method === 'PATCH') {
        await validateProjectUpdate(req, res, next);
      } else if (req.route?.path?.includes('/progress-updates') && req.method === 'POST') {
        await validateProgressUpdateCreation(req, res, next);
      } else {
        next();
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error('Zod validation error:', {
          requestBody: req.body,
          errors: error.errors
        });
        return res.status(400).json({
          error: "Data validation failed",
          details: error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message,
            code: err.code,
            received: err.code === 'invalid_type' ? (err as any).received : undefined,
            expected: err.code === 'invalid_type' ? (err as any).expected : undefined,
          })),
        });
      }
      
      return res.status(400).json({
        error: "Invalid request data",
        message: error instanceof Error ? error.message : "Unknown validation error",
      });
    }
  };
};

// Task creation validation
async function validateTaskCreation(req: Request, res: Response, next: NextFunction) {
  try {
    const taskData = req.body;
    const projectId = parseInt(req.params.projectId);
    
    // Validate project exists
    const project = await storage.getProject(projectId);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }
    
    // Validate task dates are within project timeline
    const taskStart = new Date(taskData.startDate);
    const taskEnd = new Date(taskData.endDate);
    const projectStart = new Date(project.startDate);
    const projectEnd = new Date(project.endDate);
    
    if (taskStart < projectStart || taskEnd > projectEnd) {
      return res.status(400).json({
        error: "Task dates must be within project timeline",
        details: {
          taskStart: taskStart.toISOString(),
          taskEnd: taskEnd.toISOString(),
          projectStart: projectStart.toISOString(),
          projectEnd: projectEnd.toISOString(),
        },
      });
    }
    
    // Validate task dependencies
    if (taskData.dependencies) {
      const projectTasks = await storage.getTasksByProject(projectId);
      const existingTaskIds = projectTasks.map(task => task.id);
      
      if (!validateTaskDependencies(taskData.dependencies, existingTaskIds)) {
        return res.status(400).json({
          error: "Invalid task dependencies",
          details: "One or more dependency task IDs do not exist in this project",
        });
      }
    }
    
    // Validate budget allocation
    const projectTasks = await storage.getTasksByProject(projectId);
    const totalEstimatedCost = projectTasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost), 0) + parseFloat(taskData.estimatedCost);
    const projectBudget = parseFloat(project.totalBudget);
    
    if (totalEstimatedCost > projectBudget) {
      return res.status(400).json({
        error: "Budget allocation exceeded",
        details: {
          totalEstimatedCost,
          projectBudget,
          excess: totalEstimatedCost - projectBudget,
        },
      });
    }
    
    next();
  } catch (error) {
    return res.status(500).json({
      error: "Validation error",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

// Task update validation
async function validateTaskUpdate(req: Request, res: Response, next: NextFunction) {
  try {
    const taskData = req.body;
    const taskId = validateRequiredId(req.params.taskId, "Task ID");
    
    // Validate task exists
    const existingTask = await storage.getTask(taskId);
    if (!existingTask) {
      return res.status(404).json({ error: "Task not found" });
    }
    
    // Validate progress consistency
    if (taskData.progressPercent !== undefined && taskData.actualCost !== undefined) {
      const progressPercent = taskData.progressPercent;
      const actualCost = parseFloat(taskData.actualCost);
      const estimatedCost = parseFloat(taskData.estimatedCost || existingTask.estimatedCost);
      
      if (!validateTaskProgressConsistency(progressPercent, actualCost, estimatedCost)) {
        return res.status(400).json({
          error: "Progress and cost inconsistency detected",
          details: {
            progressPercent,
            actualCost,
            estimatedCost,
            suggestion: "Progress percentage should be roughly proportional to cost incurred",
          },
        });
      }
    }
    
    // Validate status transitions
    if (taskData.status && taskData.status !== existingTask.status) {
      const validTransitions: Record<string, string[]> = {
        scheduled: ['active', 'at-risk'],
        active: ['complete', 'at-risk'],
        'at-risk': ['active', 'complete'],
        complete: [], // Complete tasks cannot be changed
      };
      
      const allowedTransitions = validTransitions[existingTask.status] || [];
      if (!allowedTransitions.includes(taskData.status)) {
        return res.status(400).json({
          error: "Invalid status transition",
          details: {
            currentStatus: existingTask.status,
            requestedStatus: taskData.status,
            allowedTransitions,
          },
        });
      }
    }
    
    next();
  } catch (error) {
    return res.status(500).json({
      error: "Validation error",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

// Project creation validation
async function validateProjectCreation(req: Request, res: Response, next: NextFunction) {
  try {
    const projectData = req.body;
    
    // Validate project name uniqueness
    const existingProjects = await storage.getAllProjects();
    const nameExists = existingProjects.some(project => 
      project.name.toLowerCase() === projectData.name.toLowerCase()
    );
    
    if (nameExists) {
      return res.status(400).json({
        error: "Project name already exists",
        details: "Project names must be unique",
      });
    }
    
    next();
  } catch (error) {
    return res.status(500).json({
      error: "Validation error",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

// Project update validation
async function validateProjectUpdate(req: Request, res: Response, next: NextFunction) {
  try {
    const projectData = req.body;
    const projectId = safeParseInt(req.params.projectId ?? req.params.id);
    if (projectId <= 0) {
      return res.status(400).json({ error: "Invalid project ID" });
    }
    
    // Validate project exists
    const existingProject = await storage.getProject(projectId);
    if (!existingProject) {
      return res.status(404).json({ error: "Project not found" });
    }
    
    // Validate budget changes don't break existing task allocations
    if (projectData.totalBudget !== undefined) {
      const projectTasks = await storage.getTasksByProject(projectId);
      const newBudget = safeParseFloat(projectData.totalBudget);
      
      if (!validateProjectBudgetAllocation(projectTasks, newBudget)) {
        return res.status(400).json({
          error: "Budget reduction would exceed existing task allocations",
          details: {
            newBudget,
            totalTaskCost: projectTasks.reduce((sum, task) => sum + safeParseFloat(task.estimatedCost), 0),
          },
        });
      }
    }
    
    next();
  } catch (error) {
    return res.status(500).json({
      error: "Validation error",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

// Progress update validation
async function validateProgressUpdateCreation(req: Request, res: Response, next: NextFunction) {
  try {
    const updateData = req.body;
    const taskId = validateRequiredId(req.params.taskId, "Task ID");
    
    // Validate task exists
    const task = await storage.getTask(taskId);
    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }
    
    // Validate progress doesn't go backwards
    if (updateData.progressPercent < task.progressPercent) {
      return res.status(400).json({
        error: "Progress cannot go backwards",
        details: {
          currentProgress: task.progressPercent,
          requestedProgress: updateData.progressPercent,
        },
      });
    }
    
    // Validate progress consistency
    if (updateData.actualCost) {
      const actualCost = parseFloat(updateData.actualCost);
      const estimatedCost = parseFloat(task.estimatedCost);
      
      if (!validateTaskProgressConsistency(updateData.progressPercent, actualCost, estimatedCost)) {
        return res.status(400).json({
          error: "Progress and cost inconsistency detected",
          details: {
            progressPercent: updateData.progressPercent,
            actualCost,
            estimatedCost,
            suggestion: "Progress percentage should be roughly proportional to cost incurred",
          },
        });
      }
    }
    
    next();
  } catch (error) {
    return res.status(500).json({
      error: "Validation error",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

// Error handling middleware
export const errorHandler = (error: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('🔥 API Error:', error);

  const maybePayloadTooLarge = (error as any)?.type === 'entity.too.large';
  if (maybePayloadTooLarge) {
    const limit = process.env.EXPORT_HTML_LIMIT || '25mb';
    return res.status(413).json({
      error: "Request entity too large",
      message: `Payload exceeded limit (${limit}). Reduce HTML size or raise EXPORT_HTML_LIMIT.`,
    });
  }
  
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      error: "Data validation failed",
      message: error.message,
    });
  }
  
  if (error.name === 'DatabaseError') {
    return res.status(500).json({
      error: "Database operation failed",
      message: "Please check your data and try again",
    });
  }
  
  const isProduction = (process.env.NODE_ENV || 'development') === 'production';
  const errorId = recordServerError({
    error,
    path: req.path,
    meta: {
      method: req.method,
      query: req.query,
    },
  });
  const payload: Record<string, unknown> = {
    error: "Internal server error",
    message: error.message || "An unexpected error occurred",
    errorId,
  };

  if (!isProduction) {
    payload.stack = error.stack?.split('\n').slice(0, 5).join('\n');
  }
  payload.path = req.path;

  return res.status(500).json(payload);
};
