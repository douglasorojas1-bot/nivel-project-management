/**
 * User Service
 * Encapsulates all business logic for user operations.
 */

import type {
  User,
  InsertUser,
  Role,
  UserPreferences,
  UserRole,
} from "@shared/schema";
import { storage } from "../storage";
import { Gatekeeper } from "./gatekeeper";
import { NotFoundError, ValidationError, PermissionError, ConflictError } from "../errors";
import { AuditService } from "../lib/audit-service";
import type { ServiceContext } from "../types";

/**
 * Input for creating a user
 */
export interface CreateUserInput {
  name: string;
  email: string;
  role?: UserRole;
  status?: "active" | "inactive" | "suspended";
  firstName?: string;
  lastName?: string;
  phone?: string;
  title?: string;
  department?: string;
  location?: string;
  bio?: string;
  timezone?: string;
  avatar?: string;
}

/**
 * Input for updating a user
 */
export interface UpdateUserInput {
  name?: string;
  email?: string;
  role?: UserRole;
  status?: "active" | "inactive" | "suspended";
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  title?: string | null;
  department?: string | null;
  location?: string | null;
  bio?: string | null;
  timezone?: string | null;
  avatar?: string | null;
}

export class UserService {
  /**
   * Get a user by ID (via email lookup for now)
   */
  static async getById(userId: number): Promise<User> {
    this.validateId(userId, "User ID");

    const users = await storage.getAllUsers();
    const user = users.find((u) => u.id === userId);
    if (!user) {
      throw new NotFoundError("User", userId);
    }

    return user;
  }

  /**
   * Get a user by email
   */
  static async getByEmail(email: string): Promise<User | undefined> {
    return storage.getUserByEmail(email);
  }

  /**
   * Get all users
   */
  static async getAll(): Promise<User[]> {
    return storage.getAllUsers();
  }

  /**
   * Get all roles
   */
  static async getAllRoles(): Promise<Role[]> {
    return storage.getAllRoles();
  }

  /**
   * Create a new user
   */
  static async create(
    input: CreateUserInput,
    context: ServiceContext
  ): Promise<User> {
    // 1. Validate email format
    if (!this.isValidEmail(input.email)) {
      throw new ValidationError("Invalid email format");
    }

    // 2. Check for duplicate email
    const existingUser = await this.getByEmail(input.email);
    if (existingUser) {
      throw new ConflictError(
        "A user with this email already exists",
        "DUPLICATE_EMAIL"
      );
    }

    // 3. Sanitize input
    const userData = this.sanitizeCreateInput(input);

    // 4. Create user
    const user = await storage.createUser(userData, context.organizationId);

    // 5. Audit logging
    this.logAuditSafe("USER_CREATE", user.id.toString(), context.userId, {
      name: user.name,
      email: user.email,
    });

    return user;
  }

  /**
   * Update a user
   */
  static async update(
    userId: number,
    input: UpdateUserInput,
    context: ServiceContext
  ): Promise<User> {
    // 1. Get existing user
    const existingUser = await this.getById(userId);

    // 2. Check permissions (users can update themselves, admins can update anyone)
    this.checkUpdatePermission(userId, context);

    // 3. If email is changing, check for duplicates
    if (input.email && input.email !== existingUser.email) {
      if (!this.isValidEmail(input.email)) {
        throw new ValidationError("Invalid email format");
      }
      const duplicateUser = await this.getByEmail(input.email);
      if (duplicateUser) {
        throw new ConflictError(
          "A user with this email already exists",
          "DUPLICATE_EMAIL"
        );
      }
    }

    // 4. Sanitize update data
    const updateData = this.sanitizeUpdateInput(input);

    // 5. Execute update
    const updatedUser = await storage.updateUser(userId, updateData);
    if (!updatedUser) {
      throw new NotFoundError("User", userId);
    }

    // 6. Audit logging
    this.logAuditSafe(
      "USER_UPDATE",
      userId.toString(),
      context.userId,
      existingUser,
      updatedUser
    );

    return updatedUser;
  }

  /**
   * Update the authenticated user's profile fields
   */
  static async updateProfile(
    userId: number,
    input: Pick<
      UpdateUserInput,
      | "firstName"
      | "lastName"
      | "phone"
      | "title"
      | "department"
      | "location"
      | "bio"
      | "timezone"
      | "avatar"
    >,
    context: ServiceContext
  ): Promise<User> {
    // Derive a composite `name` from firstName + lastName so the display
    // name stays in sync with the editable profile fields.
    const firstName = input.firstName?.trim() || "";
    const lastName = input.lastName?.trim() || "";
    const derivedName = [firstName, lastName].filter(Boolean).join(" ");

    const profileData: UpdateUserInput = {
      ...(derivedName ? { name: derivedName } : {}),
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      title: input.title,
      department: input.department,
      location: input.location,
      bio: input.bio,
      timezone: input.timezone,
      avatar: input.avatar,
    };

    return this.update(userId, profileData, context);
  }

  /**
   * Delete a user
   */
  static async delete(userId: number, context: ServiceContext): Promise<void> {
    // 1. Get user for audit
    const user = await this.getById(userId);

    // 2. Prevent self-deletion
    if (context.userId === userId) {
      throw new PermissionError("You cannot delete your own account");
    }

    // 3. Execute deletion
    await storage.deleteUser(userId);

    // 4. Audit logging
    this.logAuditSafe("USER_DELETE", userId.toString(), context.userId, {
      name: user.name,
      email: user.email,
    });
  }

  /**
   * Get user preferences
   */
  static async getPreferences(userId: number): Promise<UserPreferences | undefined> {
    return storage.getUserPreferences(userId);
  }

  /**
   * Update user preferences
   */
  static async updatePreferences(
    userId: number,
    preferences: Partial<UserPreferences>,
    context: ServiceContext
  ): Promise<UserPreferences> {
    // Users can only update their own preferences
    if (context.userId !== userId && context.userRole !== "Admin") {
      throw new PermissionError("You can only update your own preferences");
    }

    return storage.updateUserPreferences(userId, preferences as any);
  }

  /**
   * Change user status
   */
  static async changeStatus(
    userId: number,
    status: "active" | "inactive" | "suspended",
    context: ServiceContext
  ): Promise<User> {
    return this.update(userId, { status }, context);
  }

  // =========================================================================
  // Private Helper Methods
  // =========================================================================

  /**
   * Validate ID is a positive integer
   */
  private static validateId(id: number, fieldName: string): void {
    if (isNaN(id) || id <= 0) {
      throw new ValidationError(`Invalid ${fieldName}`);
    }
  }

  /**
   * Validate email format
   */
  private static isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  /**
   * Check if user can update the target user
   */
  private static checkUpdatePermission(
    targetUserId: number,
    context: ServiceContext
  ): void {
    // Users can update themselves
    if (context.userId === targetUserId) return;

    // Admin can update anyone
    if (context.userRole === "Admin" || context.userRole === "admin") return;

    // System users bypass
    if (context.userId === 0 || context.userId === 1) return;

    throw new PermissionError("You do not have permission to update this user");
  }

  /**
   * Sanitize create input
   */
  private static sanitizeCreateInput(input: CreateUserInput): InsertUser {
    return {
      name: String(input.name || "").trim(),
      email: String(input.email || "").trim().toLowerCase(),
      role: this.normalizeRole(input.role),
      status: input.status || "active",
      firstName: input.firstName?.trim(),
      lastName: input.lastName?.trim(),
      phone: input.phone?.trim(),
      title: input.title?.trim(),
      department: input.department?.trim(),
      location: input.location?.trim(),
      bio: input.bio?.trim(),
      timezone: input.timezone || "America/New_York",
      avatar: input.avatar?.trim(),
    };
  }

  /**
   * Sanitize update input
   */
  private static sanitizeUpdateInput(
    input: UpdateUserInput
  ): Partial<InsertUser> {
    const updateData: Partial<InsertUser> = {};

    if (input.name !== undefined) {
      updateData.name = String(input.name).trim();
    }
    if (input.email !== undefined) {
      updateData.email = String(input.email).trim().toLowerCase();
    }
    if (input.role !== undefined) {
      updateData.role = this.normalizeRole(input.role);
    }
    if (input.status !== undefined) {
      updateData.status = input.status;
    }
    if (input.firstName !== undefined) {
      updateData.firstName = input.firstName?.trim();
    }
    if (input.lastName !== undefined) {
      updateData.lastName = input.lastName?.trim();
    }
    if (input.phone !== undefined) {
      updateData.phone = input.phone?.trim();
    }
    if (input.title !== undefined) {
      updateData.title = input.title?.trim();
    }
    if (input.department !== undefined) {
      updateData.department = input.department?.trim();
    }
    if (input.location !== undefined) {
      updateData.location = input.location?.trim();
    }
    if (input.bio !== undefined) {
      updateData.bio = input.bio?.trim();
    }
    if (input.timezone !== undefined) {
      updateData.timezone = input.timezone?.trim() || undefined;
    }
    if (input.avatar !== undefined) {
      updateData.avatar = input.avatar?.trim();
    }

    return updateData;
  }

  private static normalizeRole(role?: string | null): UserRole {
    const allowedRoles: UserRole[] = [
      "Admin",
      "Manager",
      "Contributor",
      "Viewer",
      "user",
    ];
    if (!role) {
      return "user";
    }
    const normalized = role.toLowerCase();
    const match = allowedRoles.find(
      (value) => value.toLowerCase() === normalized,
    );
    return match ?? "user";
  }

  /**
   * Safe audit logging (non-fatal)
   */
  private static logAuditSafe(
    action: string,
    entityId: string,
    userId: number | null,
    oldOrNewValue?: unknown,
    newValue?: unknown
  ): void {
    try {
      AuditService.logAction({
        userId: userId || 0,
        action,
        entityType: "User",
        entityId,
        ...(action.includes("DELETE") || action.includes("CREATE")
          ? { oldValue: JSON.stringify(oldOrNewValue) }
          : {
              oldValue: JSON.stringify(oldOrNewValue),
              newValue: JSON.stringify(newValue),
            }),
      });
    } catch (error) {
      console.warn("[UserService] Audit log failed (non-fatal):", error);
    }
  }
}

// Export singleton instance
export const userService = UserService;

