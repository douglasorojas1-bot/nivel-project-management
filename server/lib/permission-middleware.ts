import type { Request, Response, NextFunction } from "express";
import { UserRole, ROLE_PERMISSIONS } from "@shared/schema";

// Simple user context for MVP - in production this would come from JWT/session
interface UserContext {
  id: number;
  role: UserRole;
  name: string;
  organizationId?: number | null;
}

// Cached database user to avoid repeated lookups
interface CachedUserContext extends UserContext {
  _cached: boolean;
}

export const getCurrentUser = (req: Request): UserContext => {
  const cachedUser = (req as any)._resolvedUser as CachedUserContext | undefined;
  if (cachedUser?._cached) {
    return cachedUser;
  }

  const sessionUser = (req as any).user;
  if (sessionUser?.id) {
    const userCtx: UserContext = {
      id: sessionUser.id,
      role: sessionUser.role || "user",
      name: sessionUser.name || "User",
      organizationId: sessionUser.organizationId || null,
    };
    (req as any)._resolvedUser = { ...userCtx, _cached: true };
    return userCtx;
  }

  throw new Error("Authenticated user context is missing");
};

// Set the resolved user context on the request (called by auth middleware)
export const setResolvedUser = (req: Request, user: UserContext): void => {
  (req as any)._resolvedUser = { ...user, _cached: true };
};

export const requirePermission = (permission: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = getCurrentUser(req);
    const userPermissions = ROLE_PERMISSIONS[user.role];
    
    if (!userPermissions.includes(permission as any)) {
      return res.status(403).json({
        error: 'Insufficient permissions',
        required: permission,
        userRole: user.role,
        message: `${user.role} role cannot perform ${permission} operations`
      });
    }
    
    // Add user context to request for downstream use
    (req as any).user = user;
    next();
  };
};

export const requireAnyPermission = (permissions: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = getCurrentUser(req);
    const userPermissions = ROLE_PERMISSIONS[user.role];
    const hasPermission = permissions.some((permission) =>
      userPermissions.includes(permission as any),
    );

    if (!hasPermission) {
      return res.status(403).json({
        error: "Insufficient permissions",
        requiredAny: permissions,
        userRole: user.role,
        message: `${user.role} role cannot perform this operation`,
      });
    }

    (req as any).user = user;
    next();
  };
};

export const requireRole = (minRole: UserRole) => {
  const roleHierarchy: Record<UserRole, number> = {
    user: 0,
    Viewer: 1,
    Contributor: 2,
    Manager: 3,
    Admin: 4,
  };

  return (req: Request, res: Response, next: NextFunction) => {
    const user = getCurrentUser(req);
    
    if (roleHierarchy[user.role] < roleHierarchy[minRole]) {
      return res.status(403).json({
        error: 'Insufficient role level',
        required: minRole,
        current: user.role,
        message: `Minimum role ${minRole} required, current role is ${user.role}`
      });
    }
    
    (req as any).user = user;
    next();
  };
};

// Check if user can modify specific resource (for Contributors)
export const canModifyResource = (req: Request, resourceType: string, resourceId: string): boolean => {
  const user = getCurrentUser(req);

  // Role hierarchy fallback for privileged users.
  if (user.role === "Admin" || user.role === "Manager") {
    return true;
  }

  // Contributors can only modify tasks assigned to them
  if (user.role === "Contributor" && resourceType === "Task") {
    const normalizedResourceId = Number(resourceId);
    if (!Number.isFinite(normalizedResourceId) || normalizedResourceId <= 0) {
      return false;
    }

    const assignedTaskIds = (req as any).assignedTaskIds;
    if (Array.isArray(assignedTaskIds)) {
      return assignedTaskIds
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id))
        .includes(normalizedResourceId);
    }

    // TODO: Query assignment table once assignment subsystem is available.
    return false;
  }
  
  return false;
};