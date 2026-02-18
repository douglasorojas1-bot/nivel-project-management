import type { Express, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { users } from "@shared/schema";
import { db } from "../db";
import { storage } from "../storage";
import { UserService, sendContactNotification } from "../services";
import { getCurrentUser } from "../lib/permission-middleware";
import { validateRequiredId } from "../lib/safe-parsing";
import { asyncHandler } from "../middleware";
import type { ServiceContext } from "../types";
import { seedSampleProjectForOrganization } from "../lib/sample-project-seed";

interface ServiceContextResult {
  context: ServiceContext;
}

interface UserAccountRouteDependencies {
  getServiceContext: (req: Request) => ServiceContextResult;
}

const ALLOWED_PREFERENCE_KEYS = new Set([
  "language",
  "dateFormat",
  "currency",
  "theme",
  "compactMode",
  "showTutorials",
  "autoSave",
  "emailDigest",
  "defaultView",
  "twoFactorEnabled",
  "emailNotifications",
  "loginAlerts",
  "sessionTimeout",
  "emailProjectUpdates",
  "emailTaskDeadlines",
  "emailBudgetAlerts",
  "emailSystemUpdates",
  "emailWeeklyReports",
  "emailMonthlyReports",
  "emailTeamInvites",
  "emailSecurityAlerts",
  "pushProjectUpdates",
  "pushTaskDeadlines",
  "pushBudgetAlerts",
  "pushSystemUpdates",
  "pushTeamInvites",
  "pushSecurityAlerts",
  "notificationFrequency",
  "reportFrequency",
]);

export function setupUserAccountRoutes(
  app: Express,
  deps: UserAccountRouteDependencies,
): void {
  const { getServiceContext } = deps;

  app.get(
    "/api/users",
    asyncHandler(async (_req: Request, res: Response) => {
      res.status(403).json({
        message: "Global user administration is disabled in tenant-owner mode",
      });
    }),
  );

  app.post(
    "/api/users",
    asyncHandler(async (_req: Request, res: Response) => {
      res.status(403).json({
        message: "Global user administration is disabled in tenant-owner mode",
      });
    }),
  );

  app.patch(
    "/api/users/:id",
    asyncHandler(async (req: Request, res: Response) => {
      const userId = validateRequiredId(req.params.id, "User ID");
      const { context } = getServiceContext(req);
      const existing = await UserService.getById(userId);
      if (!existing) {
        res.sendStatus(404);
        return;
      }
      const sameUser = (req.user as any)?.id === (existing as any).id;
      if (!sameUser) {
        res.sendStatus(403);
        return;
      }

      const sanitizedBody = { ...req.body };
      delete sanitizedBody.role;
      delete sanitizedBody.status;

      const user = await UserService.update(userId, sanitizedBody, context);
      res.json(user);
    }),
  );

  app.delete(
    "/api/users/:id",
    asyncHandler(async (_req: Request, res: Response) => {
      res.status(403).json({
        message: "Global user administration is disabled in tenant-owner mode",
      });
    }),
  );

  app.get("/api/roles", async (_req, res) => {
    res.status(403).json({
      message: "Global role management is disabled in tenant-owner mode",
    });
  });

  app.post("/api/roles", async (_req, res) => {
    res.status(403).json({
      message: "Global role management is disabled in tenant-owner mode",
    });
  });

  app.patch("/api/roles/:id", async (_req, res) => {
    res.status(403).json({
      message: "Global role management is disabled in tenant-owner mode",
    });
  });

  app.get(
    "/api/profile",
    asyncHandler(async (req: Request, res: Response) => {
      const currentUser = getCurrentUser(req);
      if (!currentUser?.id) {
        res.status(401).json({ message: "Unauthorized" });
        return;
      }
      const profile = await UserService.getById(currentUser.id);
      if (profile.organizationId) {
        try {
          await seedSampleProjectForOrganization(profile.organizationId);
        } catch (err) {
          console.error("[Profile] Sample project seed/backfill failed:", err);
        }
      }
      res.json(profile);
    }),
  );

  app.patch(
    "/api/profile",
    asyncHandler(async (req: Request, res: Response) => {
      const currentUser = getCurrentUser(req);
      if (!currentUser?.id) {
        res.status(401).json({ message: "Unauthorized" });
        return;
      }
      const { context } = getServiceContext(req);
      const updatedProfile = await UserService.updateProfile(
        currentUser.id,
        req.body,
        context,
      );
      res.json(updatedProfile);
    }),
  );

  app.get("/api/preferences", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const preferences = await storage.getUserPreferences(userId);

      if (!preferences) {
        const defaultPrefs = await storage.updateUserPreferences(userId, {});
        (req.session as any).sessionTimeoutEnabled =
          (defaultPrefs as any)?.sessionTimeout !== false;
        return res.json(defaultPrefs);
      }

      (req.session as any).sessionTimeoutEnabled =
        (preferences as any)?.sessionTimeout !== false;

      res.json(preferences);
    } catch (error) {
      console.error("Failed to fetch preferences:", error);
      res.status(500).json({ error: "Failed to fetch preferences" });
    }
  });

  app.patch("/api/preferences", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const sanitizedPreferences = Object.fromEntries(
        Object.entries(req.body ?? {}).filter(([key]) =>
          ALLOWED_PREFERENCE_KEYS.has(key),
        ),
      );
      const normalizedPreferences = { ...sanitizedPreferences } as Record<
        string,
        unknown
      >;
      if ("language" in normalizedPreferences) {
        const language = normalizedPreferences.language;
        normalizedPreferences.language =
          language === "en" || language === "es" ? language : "en";
      }
      const updatedPreferences = await storage.updateUserPreferences(
        userId,
        normalizedPreferences as any,
      );
      if ("sessionTimeout" in normalizedPreferences) {
        (req.session as any).sessionTimeoutEnabled =
          normalizedPreferences.sessionTimeout !== false;
      }
      res.json(updatedPreferences);
    } catch (error) {
      console.error("Failed to update preferences:", error);
      res.status(500).json({ error: "Failed to update preferences" });
    }
  });

  app.post("/api/change-password", async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const currentUser = getCurrentUser(req);

      if (!currentPassword || !newPassword) {
        return res
          .status(400)
          .json({ message: "Current password and new password are required" });
      }

      if (newPassword.length < 8) {
        return res
          .status(400)
          .json({ message: "Password must be at least 8 characters long" });
      }

      if (
        !/[a-z]/.test(newPassword) ||
        !/[A-Z]/.test(newPassword) ||
        !/\d/.test(newPassword) ||
        !/[^A-Za-z0-9]/.test(newPassword)
      ) {
        return res.status(400).json({
          message:
            "Password must include uppercase, lowercase, number, and symbol",
        });
      }

      if (currentPassword === newPassword) {
        return res
          .status(400)
          .json({ message: "New password must be different from current password" });
      }

      const userRecord = await db.query.users.findFirst({
        where: eq(users.id, currentUser.id),
      });

      if (!userRecord) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      if (!userRecord.passwordHash) {
        return res.status(400).json({
          message:
            "Password changes are unavailable for this account. Contact support.",
        });
      }

      const passwordMatches = await bcrypt.compare(
        currentPassword,
        userRecord.passwordHash,
      );

      if (!passwordMatches) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      await db
        .update(users)
        .set({ passwordHash, lastActive: new Date() })
        .where(eq(users.id, currentUser.id));

      res.json({ message: "Password changed successfully" });
    } catch (error) {
      console.error("Error changing password:", error);
      res.status(500).json({ message: "Failed to change password" });
    }
  });

  app.get("/api/sessions", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const sessions = await storage.getUserSessions(userId);
      const currentSessionId = Number((req.session as any)?.userSessionId);
      const sessionsWithCurrentFlag = sessions.map((session) => ({
        ...session,
        isCurrent:
          Number.isFinite(currentSessionId) && session.id === currentSessionId,
      }));
      res.json(sessionsWithCurrentFlag);
    } catch (error) {
      console.error("Error fetching sessions:", error);
      res.status(500).json({ message: "Failed to fetch sessions" });
    }
  });

  app.post("/api/sessions/:id/terminate", async (req, res) => {
    try {
      const sessionId = parseInt(req.params.id, 10);
      if (isNaN(sessionId)) {
        return res.status(400).json({ message: "Invalid session ID" });
      }
      const userId = getCurrentUser(req).id;
      const userSessions = await storage.getUserSessions(userId);
      const ownsSession = userSessions.some((s) => s.id === sessionId);
      if (!ownsSession) {
        return res
          .status(403)
          .json({ message: "Not authorized to terminate this session" });
      }
      await storage.terminateUserSession(sessionId);
      res.json({ message: "Session terminated successfully" });
    } catch (error) {
      console.error("Error terminating session:", error);
      res.status(500).json({ message: "Failed to terminate session" });
    }
  });

  app.post("/api/sessions/terminate-others", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const requestedCurrentSessionId = Number(req.body?.currentSessionId);
      const fallbackCurrentSessionId = Number((req.session as any)?.userSessionId);
      const currentSessionId =
        Number.isFinite(requestedCurrentSessionId) && requestedCurrentSessionId > 0
          ? requestedCurrentSessionId
          : fallbackCurrentSessionId;
      if (!Number.isFinite(currentSessionId) || currentSessionId <= 0) {
        return res.status(400).json({
          message:
            "currentSessionId is required and must be a positive integer",
        });
      }
      const userSessions = await storage.getUserSessions(userId);
      const ownsCurrentSession = userSessions.some((s) => s.id === currentSessionId);
      if (!ownsCurrentSession) {
        return res.status(403).json({
          message: "Not authorized to terminate sessions for this account",
        });
      }
      await storage.terminateAllUserSessionsExcept(userId, currentSessionId);
      res.json({ message: "All other sessions terminated successfully" });
    } catch (error) {
      console.error("Error terminating sessions:", error);
      res.status(500).json({ message: "Failed to terminate other sessions" });
    }
  });

  app.get("/api/notifications", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const notifications = await storage.getNotificationHistory(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.patch("/api/notifications/:id/read", async (req, res) => {
    try {
      const notificationId = parseInt(req.params.id, 10);
      if (isNaN(notificationId)) {
        return res.status(400).json({ message: "Invalid notification ID" });
      }
      const userId = getCurrentUser(req).id;
      const userNotifications = await storage.getNotificationHistory(userId);
      const ownsNotification = userNotifications.some((n) => n.id === notificationId);
      if (!ownsNotification) {
        return res.status(403).json({ message: "Not authorized" });
      }
      const updatedNotification = await storage.markNotificationAsRead(notificationId);
      if (!updatedNotification) {
        return res.status(404).json({ message: "Notification not found" });
      }
      res.json(updatedNotification);
    } catch (error) {
      console.error("Error marking notification as read:", error);
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  app.post("/api/notifications/mark-all-read", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      await storage.markAllNotificationsAsRead(userId);
      res.json({ message: "All notifications marked as read" });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      res.status(500).json({ message: "Failed to mark all notifications as read" });
    }
  });

  app.get("/api/support-tickets", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const tickets = await storage.getSupportTicketsByUser(userId);
      res.json(tickets);
    } catch (error) {
      console.error("Failed to fetch support tickets:", error);
      res.status(500).json({ error: "Failed to fetch support tickets" });
    }
  });

  app.post("/api/support-tickets", async (req, res) => {
    try {
      const userId = getCurrentUser(req).id;
      const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
      const ticketData = {
        ...req.body,
        userId,
      };
      const ticket = await storage.createSupportTicket(ticketData);

      sendContactNotification({
        name: user?.name || "Unknown User",
        email: user?.email || "",
        message: req.body.message || "",
        category: req.body.category || "general",
        priority: req.body.priority || "normal",
        subject: req.body.subject || "Support Request",
        userId,
        ticketId: ticket.id,
      }).catch((err) =>
        console.error("[Email] Support ticket notification failed:", err),
      );

      res.status(201).json(ticket);
    } catch (error) {
      console.error("Failed to create support ticket:", error);
      res.status(500).json({ error: "Failed to create support ticket" });
    }
  });

  app.post("/api/contact-support", async (req, res) => {
    try {
      const { name, email, message, category, priority, subject } = req.body;

      if (!message || !message.trim()) {
        return res.status(400).json({ error: "Message is required" });
      }

      let userId: number | undefined;
      try {
        userId = getCurrentUser(req).id;
      } catch {
        // Not authenticated; allowed for contact form.
      }

      const allowedCategories = [
        "technical",
        "billing",
        "feature",
        "account",
        "general",
      ];
      const allowedPriorities = ["low", "normal", "high", "urgent"];
      const normalizedCategory =
        typeof category === "string" && allowedCategories.includes(category)
          ? category
          : "general";
      const normalizedPriority =
        typeof priority === "string" && allowedPriorities.includes(priority)
          ? priority
          : "normal";
      const normalizedSubject =
        typeof subject === "string" && subject.trim()
          ? subject.trim().slice(0, 255)
          : `Contact form: ${(name || "Anonymous").slice(0, 80)}`;

      const ticket = await storage.createSupportTicket({
        userId: userId ?? null,
        category: normalizedCategory,
        subject: normalizedSubject,
        message: message.trim(),
        priority: normalizedPriority,
        status: "open",
      } as any);

      sendContactNotification({
        name: name || "Anonymous",
        email: email || "",
        message: message.trim(),
        category: normalizedCategory,
        priority: normalizedPriority,
        subject: normalizedSubject,
        userId,
        ticketId: ticket.id,
      }).catch((err) => console.error("[Email] Contact notification failed:", err));

      res.status(201).json({ success: true, ticketId: ticket.id });
    } catch (error) {
      console.error("Failed to process contact form:", error);
      res.status(500).json({ error: "Failed to submit message" });
    }
  });
}
