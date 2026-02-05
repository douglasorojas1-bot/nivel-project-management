import type { Express, Request, Response, NextFunction } from "express";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";

// Middleware to resolve Replit Auth user to database user
export async function resolveUserContext(req: Request, res: Response, next: NextFunction) {
  try {
    const oauthUser = (req as any).user as { claims?: { sub?: string } } | undefined;
    const isProduction = process.env.NODE_ENV === "production" || process.env.REPL_DEPLOYMENT === "1";
    
    if (isProduction) {
      console.log(`[Auth] Path: ${req.path}, isAuthenticated: ${(req as any).isAuthenticated?.()}, hasUser: ${!!oauthUser}, hasClaims: ${!!oauthUser?.claims}`);
    }
    
    if (oauthUser?.claims?.sub) {
      // Get the database user by Replit ID
      const dbUser = await authStorage.getUserByReplitId(oauthUser.claims.sub);
      
      if (isProduction) {
        console.log(`[Auth] Replit ID: ${oauthUser.claims.sub}, DB User found: ${!!dbUser}`);
      }
      
      if (dbUser) {
        // Set the resolved user context
        (req as any)._resolvedUser = {
          id: dbUser.id,
          role: dbUser.role || "user",
          name: dbUser.name || "User",
          organizationId: dbUser.organizationId,
          _cached: true,
        };
      }
    }
    
    next();
  } catch (error) {
    console.error("Error resolving user context:", error);
    next();
  }
}

// Register auth-specific routes
export function registerAuthRoutes(app: Express): void {
  // Apply user resolution middleware to all API routes
  app.use("/api", resolveUserContext);
  
  // Get current authenticated user
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const replitId = req.user.claims.sub;
      const user = await authStorage.getUserByReplitId(replitId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });
}
