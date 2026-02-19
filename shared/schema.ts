import { pgTable, text, serial, integer, boolean, timestamp, decimal, check, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { relations } from "drizzle-orm";

const coerceEmptyStringToNull = (value: unknown) => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  return value;
};

const coerceEmptyStringToUndefined = (value: unknown) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
  }
  return value;
};

const coerceDate = (val: unknown) => {
  if (!val) return undefined;
  const d = new Date(val as any);
  return isNaN(d.getTime()) ? undefined : d;
};

const coerceEmptyToNull = (val: unknown) => {
  if (typeof val === "string" && val.trim() === "") return null;
  return val;
};

const MAX_PROGRESS_UPDATE_NOTES_LENGTH = 1000;
const MAX_CHAT_CONTEXT_LENGTH = 4000;

export const organizations = pgTable("organizations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(), // Changed: NOT NULL for data integrity
  location: text("location").notNull(), // Changed: NOT NULL for data integrity
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  totalBudget: decimal("total_budget", { precision: 12, scale: 2 }).notNull(),
  status: text("status").notNull().default("active"), // active, completed, archived
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  // Database-level constraints for data integrity
  validBudget: check("valid_budget", sql`${table.totalBudget} > 0`),
  validDateRange: check("valid_date_range", sql`${table.endDate} > ${table.startDate}`),
  validName: check("valid_name", sql`length(${table.name}) > 0`),
  validProjectStatus: check("valid_project_status", sql`${table.status} IN ('active', 'completed', 'archived')`),
}));

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description").notNull(),
  permissions: text("permissions").notNull(), // JSON string of permissions array
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  email: text("email").unique(),
  passwordHash: text("password_hash"),
  googleId: text("google_id").unique(),
  replitId: text("replit_id").unique(),
  role: text("role").default("user").notNull(),
  lastActive: timestamp("last_active").defaultNow(),
  status: text("status").notNull().default("active"), // active, inactive, suspended
  // Profile Information
  firstName: text("first_name"),
  lastName: text("last_name"),
  phone: text("phone"),
  title: text("title"),
  department: text("department"),
  location: text("location"),
  bio: text("bio"),
  timezone: text("timezone").default("America/New_York"),
  avatar: text("avatar"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  validEmail: check("valid_email", sql`${table.email} LIKE '%@%'`),
  validStatus: check("valid_status", sql`${table.status} IN ('active', 'inactive', 'suspended')`),
}));

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(), // Changed: NOT NULL for data integrity
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  baselineStartDate: timestamp("baseline_start_date"),
  baselineEndDate: timestamp("baseline_end_date"),
  estimatedCost: decimal("estimated_cost", { precision: 12, scale: 2 }).notNull(),
  actualCost: decimal("actual_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  progressPercent: integer("progress_percent").notNull().default(0),
  status: text("status").notNull().default("scheduled"), // scheduled, active, complete, at-risk
  // Optional manual override for status; when present, UI may prioritize this
  statusOverride: text("status_override"), // scheduled, active, complete, at-risk (nullable)
  dependencies: text("dependencies"), // comma-separated task IDs
  phase: text("phase").notNull().default("Other"), // project phase: Planning, Demolition, Structural, MEP, Finishes, Other
  contractor: text("contractor"), // Prime or managing contractor responsible for the task
  subcontractor: text("subcontractor"), // Trade partner executing the work
  assigneeId: integer("assignee_id").references(() => users.id, { onDelete: "set null" }),
  lastModifiedById: integer("last_modified_by_id").references(() => users.id, { onDelete: "set null" }),
  lastModifiedAt: timestamp("last_modified_at"), // When the task was last modified
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  // Database-level constraints for data integrity
  validProgress: check("valid_progress", sql`${table.progressPercent} >= 0 AND ${table.progressPercent} <= 100`),
  validCosts: check("valid_costs", sql`${table.estimatedCost} >= 0 AND ${table.actualCost} >= 0`),
  validStatus: check("valid_status", sql`${table.status} IN ('scheduled', 'active', 'complete', 'at-risk')`),
  validStatusOverride: check("valid_status_override", sql`${table.statusOverride} IS NULL OR ${table.statusOverride} IN ('scheduled', 'active', 'complete', 'at-risk')`),
  validPhase: check("valid_phase", sql`${table.phase} IN ('Planning', 'Demolition', 'Structural', 'MEP', 'Finishes', 'Other')`),
  validDateRange: check("valid_date_range", sql`${table.endDate} >= ${table.startDate}`),
  validName: check("valid_name", sql`length(${table.name}) > 0`),
  tasksProjectIdIdx: index("tasks_project_id_idx").on(table.projectId),
  tasksStatusIdx: index("tasks_status_idx").on(table.status),
  tasksAssigneeIdx: index("tasks_assignee_idx").on(table.assigneeId),
}));

export const changeOrders = pgTable("change_orders", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id, { onDelete: "cascade" }).notNull(),
  taskId: integer("task_id").references(() => tasks.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  reference: text("reference"),
  status: text("status").notNull().default("pending"),
  type: text("type").notNull().default("scope"),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  submittedDate: timestamp("submitted_date").defaultNow(),
  decisionDate: timestamp("decision_date"),
  requestedBy: text("requested_by"),
  ownerId: integer("owner_id").references(() => users.id, { onDelete: "set null" }),
  approvedById: integer("approved_by_id").references(() => users.id, { onDelete: "set null" }),
  approvalDate: timestamp("approval_date"),
  riskLevel: text("risk_level").default("medium"),
  scheduleImpactDays: integer("schedule_impact_days").default(0),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  validStatus: check("valid_co_status", sql`${table.status} IN ('draft', 'pending', 'approved', 'rejected')`),
  validType: check("valid_co_type", sql`${table.type} IN ('scope', 'allowance', 'credit', 'contingency')`),
  validRisk: check("valid_co_risk", sql`${table.riskLevel} IN ('low', 'medium', 'high')`),
  changeOrdersProjectIdIdx: index("change_orders_project_id_idx").on(table.projectId),
}));

export const progressUpdates = pgTable("progress_updates", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").references(() => tasks.id, { onDelete: "cascade" }).notNull(),
  progressPercent: integer("progress_percent").notNull(),
  actualCost: decimal("actual_cost", { precision: 12, scale: 2 }).notNull(),
  notes: text("notes"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  // Database-level constraints for data integrity
  validProgress: check("valid_progress", sql`${table.progressPercent} >= 0 AND ${table.progressPercent} <= 100`),
  validCost: check("valid_cost", sql`${table.actualCost} >= 0`),
  progressUpdatesTaskIdIdx: index("progress_updates_task_id_idx").on(table.taskId),
}));

export const budgetLogs = pgTable("budget_logs", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").references(() => tasks.id, { onDelete: "cascade" }).notNull(),
  previousAmount: decimal("previous_amount", { precision: 12, scale: 2 }).notNull(),
  newAmount: decimal("new_amount", { precision: 12, scale: 2 }).notNull(),
  changeAmount: decimal("change_amount", { precision: 12, scale: 2 }).notNull(),
  reason: text("reason"),
  changedById: integer("changed_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Base schema (shape only, no refinements)
export const projectBaseSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  organizationId: true, // Backend injects this - client should NOT send it
}).extend({
  name: z.string().min(1, "Project name is required").max(255, "Project name too long"),
  description: z.string().min(1, "Project description is required").max(1000, "Description too long"),
  location: z.string().min(1, "Project location is required").max(255, "Location too long"),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  totalBudget: z.string(),
  status: z.enum(["active", "completed", "archived"]).default("active"),
});

// Enforced schema with refinements
export const insertProjectSchema = projectBaseSchema
  .refine((data) => data.endDate > data.startDate, {
    message: "End date must be after start date",
    path: ["endDate"],
  })
  .refine((data) => {
    const num = parseFloat(data.totalBudget);
    return !isNaN(num) && num > 0 && num <= 10000000;
  }, {
    message: "Budget must be a positive number up to $10M",
    path: ["totalBudget"],
  });

// PATCH schema: partial updates should validate only provided fields.
// Avoids destructive defaults by not forcing missing fields.
export const updateProjectSchema = projectBaseSchema
  .partial()
  .refine((data) => {
    if (data.startDate === undefined || data.endDate === undefined) {
      return true;
    }
    return data.endDate > data.startDate;
  }, {
    message: "End date must be after start date",
    path: ["endDate"],
  })
  .refine((data) => {
    if (data.totalBudget === undefined) {
      return true;
    }
    const num = parseFloat(data.totalBudget);
    return !isNaN(num) && num > 0 && num <= 10000000;
  }, {
    message: "Budget must be a positive number up to $10M",
    path: ["totalBudget"],
  });

export const taskBaseSchema = createInsertSchema(tasks).omit({
  id: true,
  createdAt: true,
  lastModifiedById: true,
  lastModifiedAt: true,
}).extend({
  // Text
  name: z.string().min(1).max(255),
  description: z.string().min(1, "Task description is required").max(1000),

  // Coerce Dates (Handle "2023-01-01" string -> Date object)
  startDate: z.preprocess(coerceDate, z.date()),
  endDate: z.preprocess(coerceDate, z.date()),
  baselineStartDate: z.preprocess(coerceDate, z.date().optional().nullable()),
  baselineEndDate: z.preprocess(coerceDate, z.date().optional().nullable()),

  // Coerce Money/Numbers (Handle "5000" -> "5000" string for Decimal)
  estimatedCost: z.union([z.string(), z.number()])
    .transform(val => {
      if (typeof val === "number") return val.toString();
      return val === "" ? "0" : val;
    })
    .refine(val => {
      const num = parseFloat(val);
      return !isNaN(num) && num >= 0;
    }, "Cost must be positive"),
  actualCost: z.union([z.string(), z.number()])
    .transform(val => {
      if (typeof val === "number") return val.toString();
      return val === "" ? "0" : val;
    })
    .refine(val => {
      const num = parseFloat(val);
      return !isNaN(num) && num >= 0;
    }, "Cost must be positive"),

  // Coerce Progress (Handle "50" string -> 50 number)
  progressPercent: z.coerce.number().int().min(0).max(100).catch(0).default(0),

  // Enums & Nullables
  status: z.enum(["scheduled", "active", "complete", "at-risk"]).default("scheduled"),
  statusOverride: z.enum(["scheduled", "active", "complete", "at-risk"]).optional(),
  phase: z.enum(["Planning", "Demolition", "Structural", "MEP", "Finishes", "Other"]).default("Other"),
  
  // Handle empty strings -> null
  dependencies: z.preprocess(coerceEmptyToNull, z.string().nullable().optional()),
  contractor: z.preprocess(coerceEmptyToNull, z.string().nullable().optional()),
  subcontractor: z.preprocess(coerceEmptyToNull, z.string().nullable().optional()),
  assigneeId: z.preprocess(
    (val) => {
      if (val === undefined || val === null || val === "") return undefined;
      const num = Number(val);
      return Number.isFinite(num) ? num : undefined;
    },
    z.number().int().positive().optional()
  ),
});

export const insertTaskSchema = taskBaseSchema
  .refine((data) => {
    if (!data.endDate || !data.startDate) return true;
    return data.endDate >= data.startDate;
  }, {
    message: "End date must be after start date",
    path: ["endDate"],
  })
  .refine((data) => {
    if (!data.baselineEndDate || !data.baselineStartDate) return true;
    return data.baselineEndDate >= data.baselineStartDate;
  }, {
    message: "Baseline end date must be after baseline start date",
    path: ["baselineEndDate"],
  });

export const insertProgressUpdateSchema = createInsertSchema(progressUpdates).omit({
  id: true,
  updatedAt: true,
}).extend({
  // CRITICAL FIX: Sanitize taskId to prevent NaN from reaching PostgreSQL
  taskId: z.preprocess(
    (val) => {
      const num = Number(val);
      if (isNaN(num) || val === null || val === undefined || val === "") return undefined;
      return Math.floor(num); // Ensure integer
    },
    z.number().int().positive("Task ID must be a positive integer")
  ),
  
  // Validate progressPercent: coerce to number, handle NaN safely
  progressPercent: z.preprocess(
    (val) => {
      // CRITICAL FIX: Return 0 for NaN instead of throwing - prevents "invalid input syntax for type integer: NaN"
      const num = Number(val);
      if (isNaN(num) || val === null || val === undefined || val === "") return 0;
      return Math.max(0, Math.min(100, Math.floor(num))); // Clamp and ensure integer
    },
    z.number().int().min(0).max(100)
  ).default(0), 
  
  // Ensure actualCost still handles strings/numbers
  actualCost: z.union([z.string(), z.number()])
    .transform(val => {
      if (typeof val === "number") return val.toString();
      return val === "" ? "0" : val;
    }),
  notes: z.string().max(
    MAX_PROGRESS_UPDATE_NOTES_LENGTH,
    `Notes must be ${MAX_PROGRESS_UPDATE_NOTES_LENGTH} characters or fewer`,
  ).optional(),
});

export const insertChangeOrderSchema = createInsertSchema(changeOrders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  ownerId: true, // Backend injects this - client should NOT send it
  approvedById: true, // Backend injects this - client should NOT send it
  approvalDate: true, // Backend manages this - client should NOT send it
}).extend({
  projectId: z.number().int().positive(),
  taskId: z.number().int().positive().optional(),
  title: z.string().min(1, "Title is required").max(255, "Title too long"),
  reference: z.string().max(50, "Reference too long").optional(),
  status: z.enum(["draft", "pending", "approved", "rejected"]).default("pending"),
  type: z.enum(["scope", "allowance", "credit", "contingency"]).default("scope"),
  amount: z.union([z.string().min(1), z.number()]).transform((value) => {
    return typeof value === "number" ? value.toString() : value;
  }).refine(val => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= 0 && num <= 1000000;
  }, "Amount must be a positive number up to $1M"),
  submittedDate: z.coerce.date().optional(),
  decisionDate: z.coerce.date().optional(),
  requestedBy: z.string().max(120, "Requested by too long").optional(),
  riskLevel: z.enum(["low", "medium", "high"]).default("medium"),
  scheduleImpactDays: z.preprocess(
    (value) => {
      // CRITICAL FIX: Default empty/missing strings to 0
      if (value === undefined || value === null || value === "") return 0; 
      const parsed = Number(value);
      // CRITICAL FIX: If parsing results in NaN, force it to 0
      return Number.isFinite(parsed) ? parsed : 0; 
    },
    z.number().int().min(-60).max(120).default(0)
  ),
  description: z.string().max(2000, "Description too long").optional(),
});

export const insertBudgetLogSchema = createInsertSchema(budgetLogs).omit({
  id: true,
  createdAt: true,
  changedById: true, // Backend injects this - client should NOT send it
}).extend({
  taskId: z.number().int().positive(),
  previousAmount: z.string().refine(val => !isNaN(parseFloat(val)), "Invalid amount"),
  newAmount: z.string().refine(val => !isNaN(parseFloat(val)), "Invalid amount"),
  changeAmount: z.string().refine(val => !isNaN(parseFloat(val)), "Invalid amount"),
  reason: z.string().max(500, "Reason too long").optional(),
});

// Data integrity validation functions
export const validateTaskDependencies = (dependencies: string, existingTaskIds: number[]): boolean => {
  if (!dependencies || dependencies.trim() === "") return true;
  
  const depIds = dependencies.split(",").map(id => parseInt(id.trim())).filter(id => !isNaN(id));
  return depIds.every(id => existingTaskIds.includes(id));
};

export const validateProjectBudgetAllocation = (tasks: Task[], projectBudget: number): boolean => {
  const totalEstimatedCost = tasks.reduce((sum, task) => {
    const cost = parseFloat(task.estimatedCost);
    return sum + (isNaN(cost) ? 0 : cost);
  }, 0);
  return totalEstimatedCost <= projectBudget;
};

export const validateTaskProgressConsistency = (progressPercent: number, actualCost: number, estimatedCost: number): boolean => {
  // Validate inputs to prevent division by zero and NaN
  if (!Number.isFinite(progressPercent) || !Number.isFinite(actualCost) || !Number.isFinite(estimatedCost)) {
    return false;
  }
  
  // Prevent division by zero
  if (estimatedCost <= 0) {
    return progressPercent === 0 && actualCost === 0;
  }
  
  // Progress should be roughly proportional to cost incurred
  const expectedCostRatio = progressPercent / 100;
  const actualCostRatio = actualCost / estimatedCost;
  
  // Allow some variance but flag major inconsistencies
  return Math.abs(expectedCostRatio - actualCostRatio) <= 0.5;
};

// NEW: Dynamic Chat Message Persistence
export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  message: text("message").notNull(),
  role: text("role").notNull(), // user, assistant, system
  context: text("context"), // JSON string for additional context
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  validRole: check("valid_role", sql`${table.role} IN ('user', 'assistant', 'system')`),
}));

// NEW: Dynamic Scenario Analysis Persistence
export const scenarios = pgTable("scenarios", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id, { onDelete: "cascade" }).notNull(),
  taskId: integer("task_id").references(() => tasks.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  parameters: text("parameters").notNull(), // JSON string of scenario parameters
  results: text("results").notNull(), // JSON string of calculated impacts
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// MVP AUDIT TRAIL TABLE - lean and focused
// User Preferences and Settings
export const userPreferences = pgTable("user_preferences", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  // Account Settings
  language: text("language").default("en"),
  dateFormat: text("date_format").default("MM/dd/yyyy"),
  currency: text("currency").default("USD"),
  theme: text("theme").default("system"), // light, dark, system
  compactMode: boolean("compact_mode").default(false),
  showTutorials: boolean("show_tutorials").default(true),
  autoSave: boolean("auto_save").default(true),
  emailDigest: text("email_digest").default("weekly"), // daily, weekly, monthly, never
  defaultView: text("default_view").default("dashboard"),
  // Security Settings
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  emailNotifications: boolean("email_notifications").default(true),
  loginAlerts: boolean("login_alerts").default(true),
  sessionTimeout: boolean("session_timeout").default(true),
  // Notification Preferences
  emailProjectUpdates: boolean("email_project_updates").default(true),
  emailTaskDeadlines: boolean("email_task_deadlines").default(true),
  emailBudgetAlerts: boolean("email_budget_alerts").default(false),
  emailSystemUpdates: boolean("email_system_updates").default(true),
  emailWeeklyReports: boolean("email_weekly_reports").default(true),
  emailMonthlyReports: boolean("email_monthly_reports").default(false),
  emailTeamInvites: boolean("email_team_invites").default(true),
  emailSecurityAlerts: boolean("email_security_alerts").default(true),
  pushProjectUpdates: boolean("push_project_updates").default(false),
  pushTaskDeadlines: boolean("push_task_deadlines").default(true),
  pushBudgetAlerts: boolean("push_budget_alerts").default(true),
  pushSystemUpdates: boolean("push_system_updates").default(false),
  pushTeamInvites: boolean("push_team_invites").default(true),
  pushSecurityAlerts: boolean("push_security_alerts").default(true),
  notificationFrequency: text("notification_frequency").default("realtime"), // realtime, hourly, daily, weekly
  reportFrequency: text("report_frequency").default("weekly"), // daily, weekly, monthly, never
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  validTheme: check("valid_theme", sql`${table.theme} IN ('light', 'dark', 'system')`),
  validDigest: check("valid_digest", sql`${table.emailDigest} IN ('daily', 'weekly', 'monthly', 'never')`),
  validDefaultView: check("valid_default_view", sql`${table.defaultView} IN ('dashboard', 'projects', 'schedule', 'reports')`),
}));

// Support Tickets for Help & Support functionality
export const supportTickets = pgTable("support_tickets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  category: text("category").notNull(), // technical, billing, feature, account, general
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  priority: text("priority").notNull().default("normal"), // low, normal, high, urgent
  status: text("status").notNull().default("open"), // open, in_progress, resolved, closed
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  validCategory: check("valid_category", sql`${table.category} IN ('technical', 'billing', 'feature', 'account', 'general')`),
  validPriority: check("valid_priority", sql`${table.priority} IN ('low', 'normal', 'high', 'urgent')`),
  validStatus: check("valid_status", sql`${table.status} IN ('open', 'in_progress', 'resolved', 'closed')`),
}));

// User Sessions
export const userSessions = pgTable("user_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  deviceInfo: text("device_info").notNull(),
  location: text("location"),
  ipAddress: text("ip_address"),
  isActive: boolean("is_active").default(true),
  lastActivity: timestamp("last_activity").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Notification History
export const notificationHistory = pgTable("notification_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // project, task, budget, system, team, security
  title: text("title").notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  validType: check("valid_type", sql`${table.type} IN ('project', 'task', 'budget', 'system', 'team', 'security')`),
}));

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(), // TASK_UPDATE, PROJECT_CREATE, USER_DELETE, etc.
  entityType: text("entity_type").notNull(), // Task, Project, User, etc.
  entityId: text("entity_id").notNull(), // Can be string for flexibility
  oldValue: text("old_value"), // JSON string of previous state
  newValue: text("new_value"), // JSON string of new state
  prevHash: text("prev_hash"),
  entryHash: text("entry_hash"),
  chainVersion: integer("chain_version"),
}, (table) => ({
  validEntityType: check("valid_entity_type", sql`${table.entityType} IN ('Task', 'Project', 'User', 'Role', 'ChangeOrder')`),
}));

// Baseline Snapshots (MVP persistence layer)
// Note: stored as JSON string to keep schema lean and avoid JSONB tooling differences.
export const baselineSnapshots = pgTable(
  "baseline_snapshots",
  {
    id: text("id").primaryKey(), // Keep string IDs for compatibility with existing API shape
    projectId: integer("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    scheduleVariance: decimal("schedule_variance", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    costVariance: decimal("cost_variance", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    spi: decimal("spi", { precision: 10, scale: 4 }).notNull().default("1"),
    cpi: decimal("cpi", { precision: 10, scale: 4 }).notNull().default("1"),
    progressPercent: integer("progress_percent").notNull().default(0),
    totalBudget: decimal("total_budget", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    isActive: boolean("is_active").notNull().default(false),
    snapshot: text("snapshot"), // JSON string of snapshot payload (optional)
  },
  (table) => ({
    baselineSnapshotsProjectIdIdx: index("baseline_snapshots_project_id_idx").on(
      table.projectId,
    ),
    baselineSnapshotsActiveIdx: index("baseline_snapshots_active_idx").on(
      table.projectId,
      table.isActive,
    ),
  }),
);

// NEW: Schema validation for dynamic entities
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  lastActive: true,
  passwordHash: true,
  organizationId: true,
}).extend({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  email: z.string().email("Valid email is required"),
  role: z.string().min(1, "Role is required").default("user"),
  replitId: z.string().max(200, "Replit ID too long").optional(),
  status: z.enum(["active", "inactive", "suspended"]).default("active"),
  firstName: z.string().max(50, "First name too long").optional(),
  lastName: z.string().max(50, "Last name too long").optional(),
  phone: z.string().max(20, "Phone number too long").optional(),
  title: z.string().max(100, "Title too long").optional(),
  department: z.string().max(100, "Department too long").optional(),
  location: z.string().max(100, "Location too long").optional(),
  bio: z.string().max(1000, "Bio too long").optional(),
  timezone: z.string().max(50, "Timezone too long").optional(),
  avatar: z.string().max(500, "Avatar URL too long").optional(),
});

export const insertRoleSchema = createInsertSchema(roles).omit({
  id: true,
  createdAt: true,
}).extend({
  name: z.string().min(1, "Role name is required").max(50, "Role name too long"),
  description: z.string().min(1, "Role description is required").max(200, "Description too long"),
  permissions: z.string().refine(val => {
    try {
      JSON.parse(val);
      return true;
    } catch {
      return false;
    }
  }, "Permissions must be valid JSON"),
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true,
}).extend({
  message: z.string().min(1, "Message is required").max(5000, "Message too long"),
  role: z.enum(["user", "assistant", "system"]),
  context: z.string().max(
    MAX_CHAT_CONTEXT_LENGTH,
    `Context must be ${MAX_CHAT_CONTEXT_LENGTH} characters or fewer`,
  ).optional(),
});

export const insertScenarioSchema = createInsertSchema(scenarios).omit({
  id: true,
  createdAt: true,
}).extend({
  name: z.string().min(1, "Scenario name is required").max(100, "Name too long"),
  description: z.string().max(500, "Description too long").optional(),
  parameters: z.string().refine(val => {
    try {
      JSON.parse(val);
      return true;
    } catch {
      return false;
    }
  }, "Parameters must be valid JSON"),
  results: z.string().refine(val => {
    try {
      JSON.parse(val);
      return true;
    } catch {
      return false;
    }
  }, "Results must be valid JSON"),
});

// Type for the input data (before transformation)
export type InsertProjectInput = {
  organizationId: number;
  name: string;
  description: string;
  location: string;
  startDate: string;
  endDate: string;
  totalBudget: string;
};

// Type for the output data (after transformation)
export type Organization = typeof organizations.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasks.$inferSelect;
export type InsertProgressUpdate = z.infer<typeof insertProgressUpdateSchema>;
export type ProgressUpdate = typeof progressUpdates.$inferSelect;
export type InsertChangeOrder = z.infer<typeof insertChangeOrderSchema>;
export type ChangeOrder = typeof changeOrders.$inferSelect;
export type InsertBudgetLog = z.infer<typeof insertBudgetLogSchema>;
export type BudgetLog = typeof budgetLogs.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertRole = z.infer<typeof insertRoleSchema>;
export type Role = typeof roles.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertScenario = z.infer<typeof insertScenarioSchema>;
export type Scenario = typeof scenarios.$inferSelect;
export type BaselineSnapshot = typeof baselineSnapshots.$inferSelect;
export type InsertBaselineSnapshot = typeof baselineSnapshots.$inferInsert;

// MVP Audit types and validation
export const insertUserPreferencesSchema = createInsertSchema(userPreferences).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  userId: z.number().int().positive(),
  language: z.enum(["en", "es"]).optional(),
  dateFormat: z.string().max(20).optional(),
  currency: z.string().max(5).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  emailDigest: z.enum(["daily", "weekly", "monthly", "never"]).optional(),
  defaultView: z.enum(["dashboard", "projects", "schedule", "reports"]).optional(),
  notificationFrequency: z.enum(["realtime", "hourly", "daily", "weekly"]).optional(),
  reportFrequency: z.enum(["daily", "weekly", "monthly", "never"]).optional(),
});

export const insertSupportTicketSchema = createInsertSchema(supportTickets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  category: z.enum(["technical", "billing", "feature", "account", "general"]),
  subject: z.string().min(1, "Subject is required").max(255, "Subject too long"),
  message: z.string().min(1, "Message is required").max(5000, "Message too long"),
  priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
});

export const insertAuditLogSchema = createInsertSchema(auditLog).omit({
  id: true,
  timestamp: true,
}).extend({
  action: z.string().min(1, "Action is required"),
  entityType: z.enum(["Task", "Project", "User", "Role", "ChangeOrder"]),
  entityId: z.string().min(1, "Entity ID is required"),
  oldValue: z.string().optional(),
  newValue: z.string().optional(),
  prevHash: z.string().length(64).optional(),
  entryHash: z.string().length(64).optional(),
  chainVersion: z.number().int().positive().optional(),
});

export type InsertUserPreferences = z.infer<typeof insertUserPreferencesSchema>;
export type UserPreferences = typeof userPreferences.$inferSelect;
export type InsertSupportTicket = z.infer<typeof insertSupportTicketSchema>;
export type SupportTicket = typeof supportTickets.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLog.$inferSelect;

export type UserSession = typeof userSessions.$inferSelect;
export type InsertUserSession = typeof userSessions.$inferInsert;
export type NotificationHistory = typeof notificationHistory.$inferSelect;
export type InsertNotificationHistory = typeof notificationHistory.$inferInsert;

// Simple role hierarchy for MVP
export type UserRole = 'Admin' | 'Manager' | 'Contributor' | 'Viewer' | 'user';

export const ROLE_PERMISSIONS = {
  // Admin is intentionally neutralized to avoid global-admin bypasses.
  Admin: ['read', 'write'],
  Manager: ['read', 'write'],
  Contributor: ['read', 'write_own'], // Only tasks assigned to them
  Viewer: ['read'],
  user: ['read'],
} as const;

// ============================================================================
// DRIZZLE RELATIONS - Enable automatic joins for user hydration
// ============================================================================

export const tasksRelations = relations(tasks, ({ one }) => ({
  project: one(projects, {
    fields: [tasks.projectId],
    references: [projects.id],
  }),
  lastModifiedBy: one(users, {
    fields: [tasks.lastModifiedById],
    references: [users.id],
  }),
  assignee: one(users, {
    fields: [tasks.assigneeId],
    references: [users.id],
  }),
}));

export const changeOrdersRelations = relations(changeOrders, ({ one }) => ({
  project: one(projects, {
    fields: [changeOrders.projectId],
    references: [projects.id],
  }),
  task: one(tasks, {
    fields: [changeOrders.taskId],
    references: [tasks.id],
  }),
  owner: one(users, {
    fields: [changeOrders.ownerId],
    references: [users.id],
  }),
  approvedBy: one(users, {
    fields: [changeOrders.approvedById],
    references: [users.id],
  }),
}));

export const budgetLogsRelations = relations(budgetLogs, ({ one }) => ({
  task: one(tasks, {
    fields: [budgetLogs.taskId],
    references: [tasks.id],
  }),
  changedBy: one(users, {
    fields: [budgetLogs.changedById],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [users.organizationId],
    references: [organizations.id],
  }),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [projects.organizationId],
    references: [organizations.id],
  }),
  tasks: many(tasks),
  changeOrders: many(changeOrders),
}));

// Export sessions table for Replit Auth
export * from "./models/auth";
