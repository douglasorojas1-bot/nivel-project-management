import { users } from "@shared/schema";
import { db } from "../../db";
import { eq } from "drizzle-orm";

// User type from existing schema
type User = typeof users.$inferSelect;
type InsertUser = typeof users.$inferInsert;

// Interface for auth storage operations using existing users table
export interface IAuthStorage {
  getUserByReplitId(replitId: string): Promise<User | undefined>;
  upsertUserByReplitId(replitId: string, userData: { email?: string; firstName?: string; lastName?: string; profileImageUrl?: string }): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  async getUserByReplitId(replitId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.replitId, replitId));
    return user;
  }

  async upsertUserByReplitId(
    replitId: string, 
    userData: { email?: string; firstName?: string; lastName?: string; profileImageUrl?: string }
  ): Promise<User> {
    // Check if user exists
    const existingUser = await this.getUserByReplitId(replitId);
    
    if (existingUser) {
      // Update existing user
      const [updated] = await db
        .update(users)
        .set({
          email: userData.email || existingUser.email,
          firstName: userData.firstName || existingUser.firstName,
          lastName: userData.lastName || existingUser.lastName,
          avatar: userData.profileImageUrl || existingUser.avatar,
          lastActive: new Date(),
        })
        .where(eq(users.replitId, replitId))
        .returning();
      return updated;
    }

    // Create new user linked to organization 1
    // Derive a readable display name: prefer first/last, fall back to email local part
    let name = [userData.firstName, userData.lastName].filter(Boolean).join(' ');
    if (!name && userData.email) {
      const localPart = userData.email.split('@')[0] || '';
      // Convert "john.doe" or "john_doe" to "John Doe"
      name = localPart
        .replace(/[._-]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .trim();
    }
    if (!name) {
      name = 'New User';
    }
    const [newUser] = await db
      .insert(users)
      .values({
        replitId,
        organizationId: 1,
        name,
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        avatar: userData.profileImageUrl,
        role: "user",
        status: "active",
      })
      .returning();
    return newUser;
  }
}

export const authStorage = new AuthStorage();
