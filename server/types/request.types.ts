import type { Request } from "express";
import type { User, UserRole } from "@shared/schema";

/**
 * Authenticated User Context
 * Attached to requests after authentication middleware
 */
export interface AuthenticatedUser {
  id: number;
  role: UserRole;
  name: string;
  email?: string;
  organizationId: number;
}

/**
 * Extended Express Request with authenticated user
 */
export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}

/**
 * Type guard to check if request has authenticated user
 */
export function isAuthenticated(req: Request): req is AuthenticatedRequest {
  return !!(req as AuthenticatedRequest).user?.id;
}

/**
 * Get authenticated user from request, throws if not authenticated
 */
export function getAuthenticatedUser(req: Request): AuthenticatedUser {
  const authReq = req as AuthenticatedRequest;
  if (!authReq.user?.id) {
    throw new Error("Authentication required");
  }
  return authReq.user;
}

/**
 * Get authenticated user from request, returns undefined if not authenticated
 */
export function getOptionalUser(req: Request): AuthenticatedUser | undefined {
  const authReq = req as AuthenticatedRequest;
  return authReq.user?.id ? authReq.user : undefined;
}

