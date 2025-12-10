/**
 * Service Layer Types
 * Common types used across all services
 */

/**
 * Generic service result wrapper
 * Use for operations that might succeed or fail gracefully
 */
export type ServiceResult<T, E = Error> =
  | { success: true; data: T }
  | { success: false; error: E };

/**
 * Pagination parameters
 */
export interface PaginationParams {
  page?: number;
  limit?: number;
  offset?: number;
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

/**
 * Common filter options for list operations
 */
export interface FilterOptions {
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

/**
 * Context passed to service operations
 * Contains user info and request metadata
 */
export interface ServiceContext {
  userId: number | null;
  userName: string;
  userRole: string;
  role?: string;
  organizationId: number;
  requestId?: string;
}

/**
 * Creates a service context from authenticated user
 */
export function createServiceContext(
  user: { id: number; name: string; role: string; organizationId?: number } | null
): ServiceContext {
  return {
    userId: user?.id ?? null,
    userName: user?.name ?? "System",
    userRole: user?.role ?? "viewer",
    role: user?.role ?? "viewer",
    organizationId: user?.organizationId ?? 1,
  };
}

/**
 * Audit trail metadata for operations
 */
export interface AuditMetadata {
  action: string;
  entityType: string;
  entityId: string;
  oldValue?: unknown;
  newValue?: unknown;
  timestamp?: Date;
}

