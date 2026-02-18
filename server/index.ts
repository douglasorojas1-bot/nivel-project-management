import express, { type Request, Response, NextFunction } from "express";
import { randomBytes } from "node:crypto";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { registerRoutes } from "./routes/index";
import { setupVite, serveStatic, log } from "./vite";
import { storage } from "./storage";
import { performBackup } from "./services/backup.service";
import authLocalRouter from "./auth-local";
import { getSSEStats } from "./lib/sse";

// Global error handlers for process stability
process.on("uncaughtException", (error) => {
  log(`❌ Uncaught Exception: ${error.message}`);
  console.error("Uncaught Exception:", error);
  // Gracefully shut down the server
  process.exit(1);
});

process.on("unhandledRejection", (reason, promise) => {
  log(`❌ Unhandled Promise Rejection at: ${promise}, reason: ${reason}`);
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
  // Close server gracefully
  process.exit(1);
});

const app = express();
app.set("trust proxy", 1);
const isDev = app.get("env") === "development";

const cspDirectives = {
  defaultSrc: ["'self'"],
  // 'unsafe-inline' is required because Vite's production build injects small
  // inline scripts for module preloading. Without it the React app fails to
  // bootstrap and the OAuth login redirect lands on a blank page.
  // 'unsafe-eval' is still excluded to maintain strong CSP guarantees.
  scriptSrc: ["'self'", "'unsafe-inline'", "https://www.googletagmanager.com"],
  connectSrc: [
    "'self'",
    "wss:",
    "https:",
    "https://www.google-analytics.com",
    "https://region1.google-analytics.com",
  ],
  styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
  imgSrc: [
    "'self'",
    "data:",
    "blob:",
    "https://www.google-analytics.com",
    "https://region1.google-analytics.com",
  ],
};
const REQUEST_LIMIT = process.env.EXPORT_HTML_LIMIT || "25mb";
const RATE_LIMIT_WINDOW_MS = Number(
  process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000,
);
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 600);
const AUTH_RATE_LIMIT_WINDOW_MS = Number(
  process.env.AUTH_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000,
);
const AUTH_RATE_LIMIT_MAX = Number(process.env.AUTH_RATE_LIMIT_MAX || 10);

app.use(
  helmet(
    isDev
      ? {
          contentSecurityPolicy: false,
          crossOriginEmbedderPolicy: false,
        }
      : {
          contentSecurityPolicy: { directives: cspDirectives },
          crossOriginEmbedderPolicy: false,
        },
  ),
);
app.use(
  rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    max: RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
app.use(
  "/api/auth/login",
  rateLimit({
    windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
    max: AUTH_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
app.use(
  "/api/auth/register",
  rateLimit({
    windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
    max: AUTH_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
app.use(express.json({ limit: REQUEST_LIMIT }));
app.use(express.urlencoded({ extended: false, limit: REQUEST_LIMIT }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  const shouldCaptureBody =
    path.startsWith("/api") &&
    !path.startsWith("/api/projects") &&
    !path.includes("/dashboard");
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    if (shouldCaptureBody) {
      capturedJsonResponse = bodyJson;
    }
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      const contentLength = res.getHeader("content-length");
      if (contentLength) {
        logLine += ` (${contentLength}b)`;
      }
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

const PERFORMANCE_LOG_INTERVAL_MS = Number(
  process.env.PERFORMANCE_LOG_INTERVAL_MS || 60_000,
);
setInterval(() => {
  const memory = process.memoryUsage();
  const toMb = (value: number) => (value / (1024 * 1024)).toFixed(1);
  log(
    `perf rss=${toMb(memory.rss)}MB heapUsed=${toMb(memory.heapUsed)}MB heapTotal=${toMb(memory.heapTotal)}MB ext=${toMb(memory.external)}MB`,
  );
}, PERFORMANCE_LOG_INTERVAL_MS).unref();

(async () => {
  // Initialize database before accepting any traffic
  // This ensures Organization #1 and default data exist
  if (process.env.DATABASE_URL) {
    log("🔧 Initializing database...");
    try {
      // Check if storage is DatabaseStorage and has initialize method
      if ("initialize" in storage && typeof storage.initialize === "function") {
        await storage.initialize();
        log("✅ Database initialized successfully");
      }
    } catch (error) {
      log(`❌ Database initialization failed: ${error}`);
      console.error("Database initialization error:", error);
      // Continue anyway - server might still work with MemStorage or existing data
    }
  }

  const isProductionEnv = process.env.NODE_ENV === "production" || process.env.REPL_DEPLOYMENT === "1";
  const configuredSessionSecret = process.env.SESSION_SECRET?.trim();
  const hasValidSessionSecret = Boolean(
    configuredSessionSecret && configuredSessionSecret.length >= 32,
  );

  if (!hasValidSessionSecret) {
    if (isProductionEnv) {
      log("❌ SESSION_SECRET must be set and at least 32 characters");
      process.exit(1);
    }
    log(
      "⚠️ SESSION_SECRET is missing/short; generated an ephemeral development secret. Sessions reset on restart.",
    );
  }
  const sessionSecret = hasValidSessionSecret
    ? configuredSessionSecret!
    : randomBytes(64).toString("hex");

  app.set("trust proxy", 1);

  const sessionTtl = 7 * 24 * 60 * 60 * 1000;
  const PgStore = connectPg(session);
  const sessionStore = new PgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });

  app.use(
    session({
      secret: sessionSecret,
      store: sessionStore,
      resave: false,
      saveUninitialized: false,
      proxy: true,
      cookie: {
        httpOnly: true,
        secure: isProductionEnv,
        sameSite: "lax",
        maxAge: sessionTtl,
      },
    })
  );

  app.use(authLocalRouter);

  const server = await registerRoutes(app);

  import("./lib/sample-project-seed")
    .then(({ backfillSampleProjectOwners }) => backfillSampleProjectOwners())
    .then((count) => {
      if (count > 0) log(`Backfilled ownership for ${count} sample project(s)`);
    })
    .catch((err) => log(`Sample project owner backfill failed: ${err}`));

  // 📅 Automated backup scheduler - runs daily at midnight
  import("node-cron").then(({ default: cron }) => {
    cron.schedule("0 0 * * *", () => {
      log("Scheduled backup job started");
      performBackup().catch((error) => log(`Backup failed: ${error}`));
    });
  });

  // Health check endpoint for Replit - BEFORE Vite setup to avoid catch-all routes
  app.get("/health", (req, res) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      env: process.env.NODE_ENV || "development",
    });
  });

  app.get("/health/perf", (req, res) => {
    const healthToken = process.env.HEALTH_TOKEN;
    if (
      healthToken &&
      req.get("x-health-token") !== healthToken &&
      req.query.token !== healthToken
    ) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const memory = process.memoryUsage();
    const uptimeSeconds = Math.round(process.uptime());
    return res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptimeSeconds,
      memory: {
        rss: memory.rss,
        heapUsed: memory.heapUsed,
        heapTotal: memory.heapTotal,
        external: memory.external,
      },
      sse: getSSEStats(),
    });
  });

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    log(`Error ${status}: ${message}`);
    // Don't throw after responding - this can cause uncaught exceptions
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Try to serve on configured port (default 5000) and fall back if it is occupied.
  // Force restart comment to clear memory
  const preferredPort = Number(process.env.PORT || 5000);
  const startServer = (port: number): Promise<void> => {
    return new Promise((resolve, reject) => {
      const handleListening = () => {
        server.off("error", handleError);
        log(`serving on port ${port}`);
        resolve();
      };

      const handleError = (err: NodeJS.ErrnoException) => {
        server.off("listening", handleListening);
        server.off("error", handleError);
        if (err.code === "EADDRINUSE") {
          log(`Port ${port} is in use, trying ${port + 1}...`);
          setImmediate(() => {
            startServer(port + 1)
              .then(resolve)
              .catch(reject);
          });
        } else {
          reject(err);
        }
      };

      server.once("listening", handleListening);
      server.once("error", handleError);
      server.listen({
        port,
        host: "0.0.0.0",
      });
    });
  };

  await startServer(preferredPort);
})();
