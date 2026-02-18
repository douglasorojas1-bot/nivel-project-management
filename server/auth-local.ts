import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { organizations, users } from "@shared/schema";
import { z } from "zod";
import { storage } from "./storage";
import { sendWelcomeEmail, sendPasswordResetEmail, sendAccountDeletedEmail } from "./services/email.service";
import { seedSampleProjectForOrganization } from "./lib/sample-project-seed";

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

const passwordResetRequestSchema = z.object({
  email: z.string().email("Valid email is required"),
});

const passwordResetConfirmSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
});

const emailVerificationRequestSchema = z.object({
  email: z.string().email("Valid email is required").optional(),
});

const emailVerificationConfirmSchema = z.object({
  token: z.string().min(16),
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

type TokenRecord = {
  userId: number;
  expiresAt: number;
};

const passwordResetTokens = new Map<string, TokenRecord>();
const emailVerificationTokens = new Map<string, TokenRecord>();

const createExpiringToken = (
  store: Map<string, TokenRecord>,
  userId: number,
  ttlMs: number,
): string => {
  const token = randomBytes(24).toString("hex");
  store.set(token, {
    userId,
    expiresAt: Date.now() + ttlMs,
  });
  return token;
};

const consumeValidToken = (
  store: Map<string, TokenRecord>,
  token: string,
): TokenRecord | null => {
  const record = store.get(token);
  if (!record) return null;
  store.delete(token);
  if (record.expiresAt < Date.now()) {
    return null;
  }
  return record;
};

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "workspace";

const createOrganizationForSignup = async (displayName: string): Promise<number> => {
  const baseSlug = `${slugify(displayName)}-workspace`;
  let slug = baseSlug;

  // Avoid check-then-insert races by always attempting insert first and retrying
  // with a new slug when the unique constraint is hit under concurrent signups.
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      const [org] = await db
        .insert(organizations)
        .values({
          name: `${displayName}'s Workspace`,
          slug,
        })
        .returning();
      return org.id;
    } catch (error: any) {
      if (error?.code === "23505") {
        slug = `${baseSlug}-${Math.random().toString(36).slice(2, 8)}`;
        continue;
      }
      throw error;
    }
  }

  throw new Error("Unable to allocate organization slug");
};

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

    const organizationId = await createOrganizationForSignup(name);

    const [newUser] = await db
      .insert(users)
      .values({
        name,
        email,
        passwordHash,
        firstName: name.split(" ")[0] || name,
        lastName: name.split(" ").slice(1).join(" ") || undefined,
        organizationId,
        role: "user",
        status: "active",
      })
      .returning();

    try {
      await seedSampleProjectForOrganization(organizationId);
    } catch (sampleError) {
      console.error(
        "[Auth] Failed to seed sample project during registration:",
        sampleError,
      );
    }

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

    sendWelcomeEmail(name, email).catch((err) =>
      console.error("[Email] Welcome email failed:", err),
    );

    const { passwordHash: _, ...safeUser } = newUser;
    await new Promise<void>((resolve, reject) => {
      req.session.save((err) => (err ? reject(err) : resolve()));
    });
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

    let user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (!user || !user.passwordHash) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // Backfill org for legacy users created before org isolation.
    if (!user.organizationId) {
      const fallbackName = user.name || user.email?.split("@")[0] || `User-${user.id}`;
      const organizationId = await createOrganizationForSignup(fallbackName);
      const [updatedUser] = await db
        .update(users)
        .set({ organizationId })
        .where(eq(users.id, user.id))
        .returning();
      if (updatedUser) {
        user = updatedUser;
      }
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

    // Ensure sample project exists (and legacy sample metrics are backfilled) before UI loads.
    if (user.organizationId) {
      try {
        await seedSampleProjectForOrganization(user.organizationId);
      } catch (err) {
        console.error("[Login] Sample project seed/backfill failed:", err);
      }
    }

    const { passwordHash: _, ...safeUser } = user;
    await new Promise<void>((resolve, reject) => {
      req.session.save((err) => (err ? reject(err) : resolve()));
    });
    return res.json(safeUser);
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ message: "Login failed" });
  }
});

router.post("/api/auth/password-reset/request", async (req: Request, res: Response) => {
  try {
    const parsed = passwordResetRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { email } = parsed.data;
    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    // Always return generic success to avoid account enumeration.
    if (!user) {
      return res.json({
        message: "If the account exists, a password reset link has been sent.",
      });
    }

    const token = createExpiringToken(passwordResetTokens, user.id, 1000 * 60 * 15);

    sendPasswordResetEmail(user.name || "User", email, token).catch((err) =>
      console.error("[Email] Password reset email failed:", err),
    );

    return res.json({
      message: "If the account exists, a password reset link has been sent.",
    });
  } catch (error) {
    console.error("Password reset request error:", error);
    return res.status(500).json({ message: "Failed to process password reset request" });
  }
});

router.post("/api/auth/password-reset/confirm", async (req: Request, res: Response) => {
  try {
    const parsed = passwordResetConfirmSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { token, newPassword } = parsed.data;
    const tokenData = consumeValidToken(passwordResetTokens, token);
    if (!tokenData) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await db
      .update(users)
      .set({ passwordHash, lastActive: new Date() })
      .where(eq(users.id, tokenData.userId));

    return res.json({ message: "Password reset successful" });
  } catch (error) {
    console.error("Password reset confirm error:", error);
    return res.status(500).json({ message: "Failed to reset password" });
  }
});

router.post("/api/auth/email-verification/request", async (req: Request, res: Response) => {
  try {
    const parsed = emailVerificationRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const sessionUserId = Number((req.session as any)?.userId ?? 0);
    const targetEmail = parsed.data.email;
    const user = sessionUserId
      ? await db.query.users.findFirst({ where: eq(users.id, sessionUserId) })
      : targetEmail
        ? await db.query.users.findFirst({ where: eq(users.email, targetEmail) })
        : undefined;

    if (!user) {
      return res.json({
        message: "If the account exists, a verification link has been sent.",
      });
    }

    const token = createExpiringToken(emailVerificationTokens, user.id, 1000 * 60 * 60 * 24);
    return res.json({
      message: "If the account exists, a verification link has been sent.",
      ...(process.env.NODE_ENV !== "production" ? { verificationToken: token } : {}),
    });
  } catch (error) {
    console.error("Email verification request error:", error);
    return res.status(500).json({ message: "Failed to process verification request" });
  }
});

router.post("/api/auth/email-verification/confirm", async (req: Request, res: Response) => {
  try {
    const parsed = emailVerificationConfirmSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const tokenData = consumeValidToken(emailVerificationTokens, parsed.data.token);
    if (!tokenData) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    await db
      .update(users)
      .set({ lastActive: new Date() })
      .where(eq(users.id, tokenData.userId));

    return res.json({ message: "Email verification successful" });
  } catch (error) {
    console.error("Email verification confirm error:", error);
    return res.status(500).json({ message: "Failed to verify email" });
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

    const userName = user.name || "User";
    const userEmail = user.email || "";

    await db.delete(users).where(eq(users.id, userId));
    if (currentUserSessionId) {
      await storage.terminateUserSession(Number(currentUserSessionId));
    }

    if (userEmail) {
      sendAccountDeletedEmail(userName, userEmail).catch((err) =>
        console.error("[Email] Account deletion email failed:", err),
      );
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

    // Ensure sample project exists for this user's org before returning session user.
    if (user.organizationId) {
      try {
        await seedSampleProjectForOrganization(user.organizationId);
      } catch (err) {
        console.error("[Session] Sample project seed/backfill failed:", err);
      }
    }

    const { passwordHash: _, ...safeUser } = user;
    return res.json(safeUser);
  } catch (error) {
    console.error("Get user error:", error);
    return res.status(500).json({ message: "Failed to fetch user" });
  }
});

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const GOOGLE_REDIRECT_DEFAULT_HOST = "nivelpm.app";
const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL;
const GOOGLE_REDIRECT_ALLOWED_HOSTS = new Set(
  (process.env.GOOGLE_REDIRECT_ALLOWED_HOSTS || "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean),
);

const normalizeOrigin = (value: string): string | null => {
  try {
    const url = new URL(
      value.startsWith("http://") || value.startsWith("https://")
        ? value
        : `https://${value}`,
    );
    return url.origin;
  } catch {
    return null;
  }
};

const pickAllowedHost = (req: Request): string => {
  const forwardedHost = req.headers["x-forwarded-host"];
  const hostHeader = req.headers["host"];
  const hostValue = Array.isArray(forwardedHost)
    ? forwardedHost[0]
    : typeof forwardedHost === "string" && forwardedHost.length > 0
      ? forwardedHost
      : Array.isArray(hostHeader)
        ? hostHeader[0]
        : typeof hostHeader === "string"
          ? hostHeader
          : "";
  const normalizedHost = hostValue.split(",")[0]?.trim().toLowerCase();
  if (normalizedHost && GOOGLE_REDIRECT_ALLOWED_HOSTS.has(normalizedHost)) {
    return normalizedHost;
  }
  return GOOGLE_REDIRECT_DEFAULT_HOST;
};

const getSingleQueryParam = (value: unknown): string | null => {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return null;
};

const getGoogleRedirectUri = (req: Request): string => {
  const envOrigin = PUBLIC_BASE_URL ? normalizeOrigin(PUBLIC_BASE_URL) : null;
  if (envOrigin) {
    return `${envOrigin}/api/auth/google/callback`;
  }

  const forwardedProto = req.headers["x-forwarded-proto"];
  const forwardedHost = req.headers["x-forwarded-host"];
  if (forwardedProto && forwardedHost) {
    const proto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
    const host = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost).split(",")[0]?.trim().toLowerCase();
    if (host && GOOGLE_REDIRECT_ALLOWED_HOSTS.has(host)) {
      return `${proto}://${host}/api/auth/google/callback`;
    }
  }

  if (process.env.NODE_ENV !== "production") {
    const port = Number(process.env.PORT || 5000);
    return `http://localhost:${port}/api/auth/google/callback`;
  }

  const safeHost = pickAllowedHost(req);
  return `https://${safeHost}/api/auth/google/callback`;
};

router.get("/api/auth/google", (req: Request, res: Response) => {
  if (!GOOGLE_CLIENT_ID) {
    return res.status(500).json({ message: "Google OAuth not configured" });
  }

  const mode = getSingleQueryParam(req.query.mode);
  const googleOAuthMode = mode === "register" ? "register" : "login";

  const state = randomBytes(24).toString("hex");
  (req.session as any).googleOAuthState = state;
  (req.session as any).googleOAuthStateExpiresAt =
    Date.now() + GOOGLE_OAUTH_STATE_TTL_MS;
  (req.session as any).googleOAuthMode = googleOAuthMode;

  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: getGoogleRedirectUri(req),
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "select_account",
    state,
  });

  req.session.save((saveError) => {
    if (saveError) {
      console.error("[Google OAuth] Failed to persist OAuth state:", saveError);
      return res.status(500).json({ message: "Google OAuth initialization failed" });
    }
    return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  });
});

router.get("/api/auth/google/callback", async (req: Request, res: Response) => {
  const oauthMode = (req.session as any)?.googleOAuthMode || "login";
  const errorPage = oauthMode === "register" ? "/register" : "/login";
  try {
    const code = getSingleQueryParam(req.query.code);
    const error = getSingleQueryParam(req.query.error);
    const state = getSingleQueryParam(req.query.state);
    const sessionState = (req.session as any)?.googleOAuthState;
    const sessionStateExpiresAt = Number(
      (req.session as any)?.googleOAuthStateExpiresAt ?? 0,
    );
    delete (req.session as any).googleOAuthState;
    delete (req.session as any).googleOAuthStateExpiresAt;
    delete (req.session as any).googleOAuthMode;

    if (error || !code) {
      console.error("[Google OAuth] Error or missing code:", error);
      return res.redirect(`${errorPage}?error=google_denied`);
    }

    if (
      !state ||
      !sessionState ||
      state !== sessionState ||
      !Number.isFinite(sessionStateExpiresAt) ||
      sessionStateExpiresAt < Date.now()
    ) {
      console.error("[Google OAuth] Invalid or expired OAuth state");
      return res.redirect(`${errorPage}?error=google_state`);
    }

    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
      return res.redirect(`${errorPage}?error=google_config`);
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: String(code),
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: getGoogleRedirectUri(req),
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      console.error("[Google OAuth] Token exchange failed:", await tokenRes.text());
      return res.redirect(`${errorPage}?error=google_token`);
    }

    const tokenData = await tokenRes.json();

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userInfoRes.ok) {
      console.error("[Google OAuth] User info failed:", await userInfoRes.text());
      return res.redirect(`${errorPage}?error=google_profile`);
    }

    const profile = await userInfoRes.json();
    const googleId = String(profile.id);
    const googleEmail = profile.email as string;
    const googleName = (profile.name as string) || googleEmail?.split("@")[0];
    const googleEmailVerified = profile.verified_email === true;

    if (!googleEmail || !googleEmailVerified) {
      console.error("[Google OAuth] Missing or unverified Google email");
      return res.redirect(`${errorPage}?error=google_unverified_email`);
    }

    let user = await db.query.users.findFirst({
      where: eq(users.googleId, googleId),
    });

    if (!user && googleEmail) {
      user = await db.query.users.findFirst({
        where: eq(users.email, googleEmail),
      });

      if (user) {
        await db.update(users).set({ googleId }).where(eq(users.id, user.id));
      }
    }

    if (oauthMode === "login" && !user) {
      return res.redirect("/login?error=google_no_account");
    }

    if (oauthMode === "register" && user) {
      return res.redirect("/register?error=google_account_exists");
    }

    if (!user) {
      const organizationId = await createOrganizationForSignup(googleName);

      const [newUser] = await db
        .insert(users)
        .values({
          name: googleName,
          email: googleEmail,
          googleId,
          firstName: profile.given_name || googleName.split(" ")[0],
          lastName: profile.family_name || googleName.split(" ").slice(1).join(" ") || undefined,
          organizationId,
          role: "user",
          status: "active",
          avatar: profile.picture || undefined,
        })
        .returning();

      try {
        await seedSampleProjectForOrganization(organizationId);
      } catch (sampleError) {
        console.error(
          "[Google OAuth] Failed to seed sample project for new user:",
          sampleError,
        );
      }

      user = newUser;

      sendWelcomeEmail(googleName, googleEmail).catch((err) =>
        console.error("[Email] Welcome email failed:", err),
      );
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

    await new Promise<void>((resolve, reject) => {
      req.session.save((err) => (err ? reject(err) : resolve()));
    });
    res.redirect("/dashboard");
  } catch (error) {
    console.error("[Google OAuth] Callback error:", error);
    res.redirect(`${errorPage}?error=google_failed`);
  }
});

export default router;
