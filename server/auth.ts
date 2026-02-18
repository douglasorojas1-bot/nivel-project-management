import type { NextFunction, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { users, type User, type UserRole } from "@shared/schema";
import type { AuthenticatedUser } from "./types/request.types";
import { storage } from "./storage";

const VALID_ROLES: readonly UserRole[] = [
  "Admin",
  "Manager",
  "Contributor",
  "Viewer",
  "user",
];

const SESSION_INACTIVITY_TIMEOUT_MS = Number(
  process.env.SESSION_INACTIVITY_TIMEOUT_MS || 10 * 60 * 1000,
);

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
    if (req.path.startsWith("/auth/")) {
      return next();
    }

    const sessionRef = req.session as any;
    const userId = sessionRef?.userId;

    if (!userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const timeoutEnabled = sessionRef?.sessionTimeoutEnabled !== false;
    const nowMs = Date.now();
    const lastActivityAt = Number(sessionRef?.lastActivityAt ?? 0);
    if (
      timeoutEnabled &&
      Number.isFinite(lastActivityAt) &&
      lastActivityAt > 0 &&
      nowMs - lastActivityAt >= SESSION_INACTIVITY_TIMEOUT_MS
    ) {
      const currentSessionId = Number(sessionRef?.userSessionId ?? 0);
      if (Number.isFinite(currentSessionId) && currentSessionId > 0) {
        storage.terminateUserSession(currentSessionId).catch((error) => {
          console.error("Failed to terminate expired user session record:", error);
        });
      }
      req.session.destroy((destroyError) => {
        if (destroyError) {
          console.error("Session destroy error during inactivity timeout:", destroyError);
          return res.status(500).json({ message: "Authentication failed" });
        }
        res.clearCookie("connect.sid");
        return res
          .status(401)
          .json({
            message: "Session expired due to inactivity",
            reason: "inactive_timeout",
          });
      });
      return;
    }
    sessionRef.lastActivityAt = nowMs;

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
