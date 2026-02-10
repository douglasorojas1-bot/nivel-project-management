import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { users } from "@shared/schema";
import { z } from "zod";
import { storage } from "./storage";

const router = Router();

const registerSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  email: z.string().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const loginSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

const getClientIp = (req: Request): string | null => {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]?.trim() || null;
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return String(forwarded[0]);
  }
  return req.socket.remoteAddress || null;
};

const getDeviceInfo = (req: Request): string =>
  req.get("user-agent")?.slice(0, 255) || "Unknown device";

router.post("/api/auth/register", async (req: Request, res: Response) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { name, email, password } = parsed.data;

    const existing = await db.query.users.findFirst({
      where: eq(users.email, email),
    });
    if (existing) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [newUser] = await db
      .insert(users)
      .values({
        name,
        email,
        passwordHash,
        firstName: name.split(" ")[0] || name,
        lastName: name.split(" ").slice(1).join(" ") || undefined,
        organizationId: 1,
        role: "user",
        status: "active",
      })
      .returning();

    (req.session as any).userId = newUser.id;
    try {
      const sessionRecord = await storage.createUserSession({
        userId: newUser.id,
        deviceInfo: getDeviceInfo(req),
        ipAddress: getClientIp(req),
        location: null,
        isActive: true,
      } as any);
      (req.session as any).userSessionId = sessionRecord.id;
    } catch (sessionError) {
      console.error("Failed to create user session record:", sessionError);
    }

    const { passwordHash: _, ...safeUser } = newUser;
    return res.status(201).json(safeUser);
  } catch (error) {
    console.error("Registration error:", error);
    return res.status(500).json({ message: "Registration failed" });
  }
});

router.post("/api/auth/login", async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { email, password } = parsed.data;

    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (!user || !user.passwordHash) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    (req.session as any).userId = user.id;
    try {
      const sessionRecord = await storage.createUserSession({
        userId: user.id,
        deviceInfo: getDeviceInfo(req),
        ipAddress: getClientIp(req),
        location: null,
        isActive: true,
      } as any);
      (req.session as any).userSessionId = sessionRecord.id;
    } catch (sessionError) {
      console.error("Failed to create user session record:", sessionError);
    }

    await db
      .update(users)
      .set({ lastActive: new Date() })
      .where(eq(users.id, user.id));

    const { passwordHash: _, ...safeUser } = user;
    return res.json(safeUser);
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ message: "Login failed" });
  }
});

router.post("/api/auth/logout", (req: Request, res: Response) => {
  const currentUserSessionId = (req.session as any)?.userSessionId;
  if (currentUserSessionId) {
    storage.terminateUserSession(Number(currentUserSessionId)).catch((error) => {
      console.error("Failed to terminate current session record:", error);
    });
  }
  req.session.destroy((err) => {
    if (err) {
      console.error("Logout error:", err);
      return res.status(500).json({ message: "Logout failed" });
    }
    res.clearCookie("connect.sid");
    return res.json({ message: "Logged out" });
  });
});

router.delete("/api/auth/account", async (req: Request, res: Response) => {
  const userId = (req.session as any)?.userId;
  const currentUserSessionId = (req.session as any)?.userSessionId;
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });

    if (!user) {
      return res.status(404).json({ message: "Account not found" });
    }

    await db.delete(users).where(eq(users.id, userId));
    if (currentUserSessionId) {
      await storage.terminateUserSession(Number(currentUserSessionId));
    }

    req.session.destroy((err) => {
      if (err) {
        console.error("Session destroy error during account deletion:", err);
      }
      res.clearCookie("connect.sid");
      return res.json({ message: "Account deleted successfully" });
    });
  } catch (error) {
    console.error("Account deletion error:", error);
    return res.status(500).json({ message: "Failed to delete account" });
  }
});

router.get("/api/auth/user", async (req: Request, res: Response) => {
  const userId = (req.session as any)?.userId;
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });

    if (!user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { passwordHash: _, ...safeUser } = user;
    return res.json(safeUser);
  } catch (error) {
    console.error("Get user error:", error);
    return res.status(500).json({ message: "Failed to fetch user" });
  }
});

export default router;
