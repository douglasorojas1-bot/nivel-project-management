import type { Request, Response, NextFunction } from "express";
import { UserRole, ROLE_PERMISSIONS } from "@shared/schema";

// Simple user context for MVP - in production this would come from JWT/session
interface UserContext {
  id: number;
  role: UserRole;
  name: string;
  organizationId?: number | null;
}

export const getCurrentUser = (req: Request): UserContext => {
  const existingUser = (req as any).user as UserContext | undefined;
  if (existingUser) {
    return existingUser;
  }

  if (process.env.NODE_ENV !== "production") {
    console.warn("⚠️  SECURITY WARNING: Using default admin user in development mode");
    const devUser: UserContext = {
      id: 1,
      role: "Admin",
      name: "Development Admin",
      organizationId: 1,
    };
    (req as any).user = devUser;
    return devUser;
  }

  throw new Error("Authenticated user context is missing");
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
  
  // Admin and Manager can modify anything
  if (user.role === 'Admin' || user.role === 'Manager') {
    return true;
  }
  
  // Contributors can only modify tasks assigned to them (simplified for MVP)
  if (user.role === 'Contributor' && resourceType === 'Task') {
    // In production, check task assignment table
    return true; // Simplified for MVP
  }
  
  return false;
};