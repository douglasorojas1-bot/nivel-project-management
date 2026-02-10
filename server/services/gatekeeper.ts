/**
 * Gatekeeper - The Velvet Rope
 * Centralized authorization service for Nivel Backend.
 * 
 * This is the single source of truth for access control decisions.
 * All permission checks should flow through here.
 */

import type { User, UserRole } from "@shared/schema";
import { PermissionError, AuthenticationError } from "../errors";

/**
 * Role hierarchy for permission escalation
 * Higher number = more permissions
 */
const ROLE_HIERARCHY: Record<UserRole, number> = {
  user: 0,
  Viewer: 1,
  Contributor: 2,
  Manager: 3,
  Admin: 4,
};

export class Gatekeeper {
  /**
   * The "Master Key" check.
   * Validates that the authenticated user is the specific owner.
   * 
   * @throws PermissionError if access is denied
   * @throws AuthenticationError if user is not authenticated
   */
  static validateAccess(user: User | undefined, resourceOwnerId: number): void {
    // 1. Authentication Check
    if (!user || !user.id) {
      throw new AuthenticationError("Authentication required.");
    }

    const userId = typeof user.id === "string" ? parseInt(user.id) : user.id;
    const ownerId =
      typeof resourceOwnerId === "string"
        ? parseInt(resourceOwnerId)
        : resourceOwnerId;

    // 2. Ownership Check
    if (userId !== ownerId) {
      throw new PermissionError(
        `User ${userId} is not the owner of this resource.`,
        { userId, requiredPermission: "ownership" }
      );
    }
  }

  /**
   * Check if user has required role level
   * 
   * @throws PermissionError if role is insufficient
   */
  static requireRole(user: User | undefined, minimumRole: UserRole): void {
    if (!user) {
      throw new AuthenticationError("Authentication required.");
    }

    // Get user's role - default to Viewer if not set
    const userRole = (user as any).role as UserRole | undefined;
    const effectiveRole: UserRole = userRole ?? "Viewer";

    const userLevel = ROLE_HIERARCHY[effectiveRole] ?? 0;
    const requiredLevel = ROLE_HIERARCHY[minimumRole] ?? 0;

    if (userLevel < requiredLevel) {
      throw new PermissionError(
        `Minimum role ${minimumRole} required, current role is ${effectiveRole}`,
        { requiredPermission: `role:${minimumRole}` }
      );
    }
  }

  /**
   * Check if user can perform a specific action
   * 
   * @returns boolean - true if allowed, false otherwise
   */
  static canPerformAction(
    user: User | undefined,
    action: "read" | "write" | "delete" | "admin"
  ): boolean {
    if (!user) return false;

    const userRole = (user as any).role as UserRole | undefined;
    const effectiveRole: UserRole = userRole ?? "Viewer";

    switch (action) {
      case "read":
        // Everyone can read
        return true;
      case "write":
        // Contributors and above can write
        return ROLE_HIERARCHY[effectiveRole] >= ROLE_HIERARCHY.Contributor;
      case "delete":
        // Managers and above can delete
        return ROLE_HIERARCHY[effectiveRole] >= ROLE_HIERARCHY.Manager;
      case "admin":
        // Global admin is intentionally disabled in tenant-owner mode.
        return false;
      default:
        return false;
    }
  }

  /**
   * Validate that user can modify a specific resource
   * Checks both role permissions and ownership
   * 
   * @throws PermissionError if not allowed
   */
  static validateResourceModification(
    user: User | undefined,
    resourceOwnerId: number | null,
    options?: {
      requireAdmin?: boolean;
      allowContributorSelf?: boolean;
    }
  ): void {
    if (!user || !user.id) {
      throw new AuthenticationError("Authentication required.");
    }

    const userId = typeof user.id === "string" ? parseInt(user.id) : user.id;

    const userRole = (user as any).role as UserRole | undefined;
    const effectiveRole: UserRole = userRole ?? "Viewer";

    // Admin-only operations
    if (options?.requireAdmin && effectiveRole !== "Admin") {
      throw new PermissionError("This action requires Admin privileges.");
    }

    // Contributors can modify their own resources
    if (options?.allowContributorSelf && effectiveRole === "Contributor") {
      if (resourceOwnerId !== null && resourceOwnerId === userId) return;
      throw new PermissionError(
        "Contributors can only modify their own resources."
      );
    }

    // Viewers cannot modify
    throw new PermissionError(
      `Role ${effectiveRole} cannot perform this modification.`,
      { requiredPermission: "write" }
    );
  }

  /**
   * Get effective permissions for a user
   * Useful for UI permission displays
   */
  static getPermissions(user: User | undefined): {
    canRead: boolean;
    canWrite: boolean;
    canDelete: boolean;
    canAdmin: boolean;
  } {
    if (!user) {
      return {
        canRead: false,
        canWrite: false,
        canDelete: false,
        canAdmin: false,
      };
    }

    return {
      canRead: this.canPerformAction(user, "read"),
      canWrite: this.canPerformAction(user, "write"),
      canDelete: this.canPerformAction(user, "delete"),
      canAdmin: this.canPerformAction(user, "admin"),
    };
  }

  /**
   * Validate organization access
   * Ensures user belongs to the specified organization
   */
  static validateOrganizationAccess(
    user: User | undefined,
    organizationId: number
  ): void {
    if (!user) {
      throw new AuthenticationError("Authentication required.");
    }

    const userOrgId = user.organizationId;

    if (userOrgId !== organizationId) {
      throw new PermissionError(
        "You do not have access to this organization's resources.",
        { requiredPermission: "organization_access" }
      );
    }
  }
}

// Export singleton instance for convenience
export const gatekeeper = Gatekeeper;

