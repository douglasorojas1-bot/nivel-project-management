import type { NextFunction, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { users, type User, type UserRole } from "@shared/schema";
import type { AuthenticatedUser } from "./types/request.types";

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

export const sessionAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    if (req.path === "/api/auth/register" || req.path === "/api/auth/login" || req.path === "/api/auth/logout") {
      return next();
    }

    const userId = (req.session as any)?.userId;

    if (!isProduction() && !userId) {
      const adminUser = await findUserById(1);
      if (adminUser) {
        attachUser(req, adminUser);
        return next();
      }
    }

    if (!userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const user = await findUserById(userId);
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
