/**
 * Nivel Backend Services
 * 
 * Service Layer Architecture - The Professional Backend Pattern
 * 
 * This module exports all services for the Nivel backend.
 * Routes should be thin and call these services for business logic.
 * 
 * Architecture:
 * ┌─────────────┐
 * │   Routes    │  ← Thin: HTTP handling only
 * └─────┬───────┘
 *       │
 * ┌─────▼───────┐
 * │  Services   │  ← Business logic lives here
 * └─────┬───────┘
 *       │
 * ┌─────▼───────┐
 * │   Storage   │  ← Data access layer
 * └─────────────┘
 */

// Authorization
export { Gatekeeper, gatekeeper } from "./gatekeeper";

// Domain Services
export { 
  TaskService, 
  taskService,
  TASK_STATUS,
  TASK_PHASE,
  type TaskStatus,
  type TaskPhase,
  type CreateTaskInput,
  type UpdateTaskInput,
} from "./task.service";

export {
  ProjectService,
  projectService,
  type ProjectDashboard,
  type CreateProjectInput,
  type UpdateProjectInput,
} from "./project.service";

export {
  ChangeOrderService,
  changeOrderService,
  CO_STATUS,
  CO_TYPE,
  RISK_LEVEL,
  type ChangeOrderStatus,
  type ChangeOrderType,
  type RiskLevel,
  type CreateChangeOrderInput,
  type UpdateChangeOrderInput,
} from "./change-order.service";

export {
  UserService,
  userService,
  type CreateUserInput,
  type UpdateUserInput,
} from "./user.service";

export {
  sendWelcomeEmail,
  sendContactNotification,
  sendPasswordResetEmail,
  sendAccountDeletedEmail,
} from "./email.service";

