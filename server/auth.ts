import type { NextFunction, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { users, type User, type UserRole } from "@shared/schema";
import type { AuthenticatedUser } from "./types/request.types";

const GOD_MODE_USERNAME = (
  process.env.REPLIT_ADMIN_USERNAME ??
  process.env.REPLIT_USERNAME ??
  ""
).toLowerCase();

const isProduction = () => process.env.NODE_ENV === "production";

const VALID_ROLES: readonly UserRole[] = [
  "Admin",
  "Manager",
  "Contributor",
  "Viewer",
  "user",
];

const normalizeRole = (value?: string | null): UserRole => {
  if (!value) {
    return "user";
  }
  const match = VALID_ROLES.find(
    (role) => role.toLowerCase() === value.toLowerCase(),
  );
  return match ?? "user";
};

const findUserById = async (id: number) =>
  db.query.users.findFirst({
    where: eq(users.id, id),
  });

const findUserByReplitId = async (replitId: string) =>
  db.query.users.findFirst({
    where: eq(users.replitId, replitId),
  });

const createUserFromReplit = async (replitId: string, replitName?: string) => {
  const name = replitName?.trim() || "Replit User";
  const [created] = await db
    .insert(users)
    .values({
      name,
      replitId,
      organizationId: 1,
      role: "user",
      status: "active",
    })
    .returning();
  return created;
};

const hydrateRole = (user: User): AuthenticatedUser => {
  const roleValue =
    (user as any).role !== undefined ? (user as any).role : undefined;
  return { ...user, role: normalizeRole(roleValue) };
};

const attachUser = (req: Request, user: User): AuthenticatedUser => {
  const hydrated = hydrateRole(user);
  (req as any).user = hydrated;
  return hydrated;
};

const handleDevMode = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const adminUser = await findUserById(1);
  if (!adminUser) {
    console.error("Admin user with ID 1 not found in development mode");
    return res.status(500).json({ message: "Admin user missing" });
  }
  attachUser(req, adminUser);
  next();
};

const linkGodModeUser = async (replitUserId: string) => {
  await db
    .update(users)
    .set({ replitId: replitUserId })
    .where(eq(users.id, 1));
  return findUserById(1);
};

export const replitAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    if (!isProduction()) {
      return handleDevMode(req, res, next);
    }

    // Check for OAuth session first (new Replit Auth)
    const oauthUser = (req as any).user as { claims?: Record<string, any> } | undefined;
    // Fix #2: In production, ONLY trust the OAuth session claim.
    // The x-replit-user-id header is client-spoofable and must never be
    // trusted as a sole authentication source in production.
    const replitUserId = oauthUser?.claims?.sub
      || (!isProduction() ? req.header("x-replit-user-id") : undefined);

    if (!replitUserId) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    let user = await findUserByReplitId(replitUserId);
    if (!user) {
      // Get name from OAuth claims or headers
      const rawName = oauthUser?.claims?.first_name 
        ? `${oauthUser.claims.first_name} ${oauthUser.claims.last_name || ""}`.trim()
        : req.header("x-replit-user-name") || "";
      const replitName = rawName.toLowerCase();
      // Fix #2: God Mode must never activate in production
      const godModeEnabled = !isProduction() && GOD_MODE_USERNAME && replitName;
      if (godModeEnabled && replitName === GOD_MODE_USERNAME) {
        user = await linkGodModeUser(replitUserId);
        if (user) {
          console.info("🔐 GOD MODE activated for Replit admin user");
        }
      } else {
        user = await createUserFromReplit(replitUserId, rawName);
      }
    }

    if (!user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    attachUser(req, user);
    next();
  } catch (error) {
    console.error("Authentication error:", error);
    res.status(500).json({ message: "Authentication failed" });
  }
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

