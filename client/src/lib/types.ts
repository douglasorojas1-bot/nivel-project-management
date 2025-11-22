/**
 * Frontend Type Extensions
 * 
 * These types extend the base schema types to include hydrated user objects
 * that are populated by the backend API when joining related user data.
 */

import type { Task, ChangeOrder, BudgetLog } from "@shared/schema";

// User object that gets hydrated by the backend
export interface HydratedUser {
  id: number;
  name: string;
  avatar: string | null;
  email: string;
}

// Extended types with hydrated user objects
// These match what the API actually returns after user hydration
export interface TaskWithUsers extends Task {
  lastModifiedBy?: HydratedUser | null;
}

export interface ChangeOrderWithUsers extends ChangeOrder {
  owner?: HydratedUser | null;
  approvedBy?: HydratedUser | null;
}

export interface BudgetLogWithUsers extends BudgetLog {
  changedBy?: HydratedUser | null;
}

// Re-export base types for convenience
export type { Task, ChangeOrder, BudgetLog } from "@shared/schema";

















