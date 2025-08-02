import type { Request, Response, NextFunction } from "express";
import { UserRole, ROLE_PERMISSIONS } from "@shared/schema";

// Simple user context for MVP - in production this would come from JWT/session
interface UserContext {
  id: number;
  role: UserRole;
  name: string;
}

// For MVP, we'll simulate current user - in production this comes from authentication
export const getCurrentUser = (req: Request): UserContext => {
  // SECURITY WARNING: This is a development-only implementation
  // In production, this MUST be replaced with proper JWT/session authentication
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Authentication not implemented for production use');
  }
  
  // MVP: Default to Admin user for development only
  console.warn('⚠️  SECURITY WARNING: Using default admin user in development mode');
  return {
    id: 1,
    role: 'Admin',
    name: 'Development Admin'
  };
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
    'Viewer': 1,
    'Contributor': 2,
    'Manager': 3,
    'Admin': 4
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