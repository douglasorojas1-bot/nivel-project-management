import { organizations, users } from "@shared/schema";
import { db } from "../../db";
import { eq } from "drizzle-orm";
import { seedSampleProjectForOrganization } from "../../lib/sample-project-seed";

// User type from existing schema
type User = typeof users.$inferSelect;
type InsertUser = typeof users.$inferInsert;

// Interface for auth storage operations using existing users table
export interface IAuthStorage {
  getUserByReplitId(replitId: string): Promise<User | undefined>;
  upsertUserByReplitId(replitId: string, userData: { email?: string; firstName?: string; lastName?: string; profileImageUrl?: string }): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  private slugify(value: string): string {
    return (
      value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "workspace"
    );
  }

  private async createOrganizationForUser(displayName: string): Promise<number> {
    const baseSlug = `${this.slugify(displayName)}-workspace`;
    let slug = baseSlug;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const existing = await db.query.organizations.findFirst({
        where: eq(organizations.slug, slug),
      });
      if (!existing) {
        const [org] = await db
          .insert(organizations)
          .values({
            name: `${displayName}'s Workspace`,
            slug,
          })
          .returning();
        return org.id;
      }
      slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
    }

    throw new Error("Unable to allocate organization slug");
  }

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

    // Create new user linked to a personal organization by default.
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
    const organizationId = await this.createOrganizationForUser(name);

    const [newUser] = await db
      .insert(users)
      .values({
        replitId,
        organizationId,
        name,
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        avatar: userData.profileImageUrl,
        role: "user",
        status: "active",
      })
      .returning();
    try {
      await seedSampleProjectForOrganization(organizationId);
    } catch (sampleError) {
      console.error(
        "[Replit Auth] Failed to seed sample project for new user:",
        sampleError,
      );
    }
    return newUser;
  }
}

export const authStorage = new AuthStorage();
