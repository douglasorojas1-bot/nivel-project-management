import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiProvider } from "@/lib/api-context";
import { UserProvider, useUser } from "@/contexts/user-context";
// Removed: SyncStatusIndicator - consolidating AI functionality
import ContactSupportButton from "@/components/contact-support-button";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, lazy, Suspense, ReactNode, useRef } from "react";
import { MessageCircle, X } from "lucide-react";
import { useProjectPermissionHeartbeat } from "@/hooks/use-project-permission-heartbeat";

import Login from "@/pages/login";
import Register from "@/pages/register";
import ForgotPassword from "@/pages/forgot-password";
import ResetPassword from "@/pages/reset-password";
import NotFound from "@/pages/not-found";
import HomeTool from "@/pages/home-tool";
import Terms from "@/pages/terms";
import Privacy from "@/pages/privacy";
import Disclaimer from "@/pages/disclaimer";
import About from "@/pages/about";
import { LegalFooter } from "@/components/legal-footer";
const DashboardV2 = lazy(() => import("@/pages/dashboard-v2"));
const Projects = lazy(() => import("@/pages/projects"));
const Schedule = lazy(() => import("@/pages/schedule"));
const Reports = lazy(() => import("@/pages/reports"));
const ReportsExport = lazy(() => import("@/pages/reports-export"));
const Profile = lazy(() => import("@/pages/profile"));
const Account = lazy(() => import("@/pages/account"));
const Security = lazy(() => import("@/pages/security"));
const Notifications = lazy(() => import("@/pages/notifications"));
const Billing = lazy(() => import("@/pages/billing"));
const Help = lazy(() => import("@/pages/help"));

// Dev-only imports (lazy-loaded in development only).
// These routes intentionally use mock/static data for UI exploration and should
// never be treated as production KPI or reporting sources.
const isDev = import.meta.env.DEV;

// Lazy load dev-only pages (only imported in dev mode)
const DemoHomepage = isDev ? lazy(() => import("@/pages/demo-homepage")) : null;
const DemoAppInterface = isDev
  ? lazy(() => import("@/pages/demo-app-interface"))
  : null;
const DashboardDraft = isDev
  ? lazy(() => import("@/pages/dashboard-draft"))
  : null;
const DashboardExecMock = isDev
  ? lazy(() => import("@/pages/dashboard-exec-mock"))
  : null;
const TaskDrawerPreview = isDev
  ? lazy(() => import("@/pages/task-drawer-preview"))
  : null;

// Loading fallback for lazy-loaded dev routes
function DevPageLoading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-muted-foreground">Loading dev page...</div>
    </div>
  );
}

function RoutePageLoading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-muted-foreground">Loading page...</div>
    </div>
  );
}

function EarlyUserBanner() {
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem("nivel-early-banner-dismissed") === "1"; } catch { return false; }
  });

  if (dismissed) return null;

  return (
    <div className="w-full bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 border-b border-amber-200/60 dark:border-amber-800/40">
      <div className="max-w-screen-xl mx-auto px-4 py-2 flex items-center justify-between gap-3">
        <button
          onClick={() => {
            window.dispatchEvent(new CustomEvent("open-support-compose"));
          }}
          className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-200 hover:text-amber-900 dark:hover:text-amber-100 transition-colors"
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
          <span>You're one of Nivel's first users — <span className="underline underline-offset-2 font-medium">share a thought</span></span>
        </button>
        <button
          onClick={() => {
            setDismissed(true);
            try { localStorage.setItem("nivel-early-banner-dismissed", "1"); } catch {}
          }}
          className="text-amber-400 hover:text-amber-600 dark:text-amber-600 dark:hover:text-amber-400 transition-colors shrink-0"
          aria-label="Dismiss banner"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// Public paths that render without authentication
const PUBLIC_PATHS = ["/", "/v2", "/about", "/terms", "/privacy", "/disclaimer", "/login", "/register", "/forgot-password", "/reset-password"];

function PublicRouter() {
  return (
    <Switch>
      <Route path="/" component={HomeTool} />
      <Route path="/v2" component={HomeTool} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/terms" component={Terms} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/disclaimer" component={Disclaimer} />
      <Route path="/about" component={About} />
    </Switch>
  );
}

function ProtectedRouter() {
  return (
    <Suspense fallback={<RoutePageLoading />}>
      <Switch>
        <Route path="/dashboard" component={DashboardV2} />
        <Route path="/projects" component={Projects} />
        <Route path="/schedule" component={Schedule} />
        <Route path="/schedule/:id" component={Schedule} />
        <Route path="/reports/export" component={ReportsExport} />
        <Route path="/reports" component={Reports} />
        <Route path="/reports/:id" component={Reports} />
        <Route path="/profile" component={Profile} />
        <Route path="/account" component={Account} />
        <Route path="/security" component={Security} />
        <Route path="/notifications" component={Notifications} />
        <Route path="/billing" component={Billing} />
        <Route path="/help" component={Help} />
        <Route path="/project/:id" component={DashboardV2} />
        <Route path="/dashboard-v2" component={DashboardV2} />

        {/* Dev-only routes (mock/static by design), available in development mode only */}
        {isDev && DemoHomepage && (
          <Route path="/demo-homepage">
            {() => (
              <Suspense fallback={<DevPageLoading />}>
                <DemoHomepage />
              </Suspense>
            )}
          </Route>
        )}
        {isDev && DemoAppInterface && (
          <Route path="/demo-app-interface">
            {() => (
              <Suspense fallback={<DevPageLoading />}>
                <DemoAppInterface />
              </Suspense>
            )}
          </Route>
        )}
        {isDev && DashboardDraft && (
          <Route path="/dashboard-draft">
            {() => (
              <Suspense fallback={<DevPageLoading />}>
                <DashboardDraft />
              </Suspense>
            )}
          </Route>
        )}
        {isDev && DashboardExecMock && (
          <Route path="/dashboard-exec-mock">
            {() => (
              <Suspense fallback={<DevPageLoading />}>
                <DashboardExecMock />
              </Suspense>
            )}
          </Route>
        )}
        {isDev && TaskDrawerPreview && (
          <Route path="/task-drawer-preview">
            {() => (
              <Suspense fallback={<DevPageLoading />}>
                <TaskDrawerPreview />
              </Suspense>
            )}
          </Route>
        )}

        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function PublicOrProtectedRouter() {
  const [location] = useLocation();
  const isPublic = PUBLIC_PATHS.includes(location);

  if (isPublic) {
    return (
      <div
        id="main-content"
        className="min-h-screen flex flex-col bg-background text-foreground transition-colors duration-200"
      >
        <div className="flex-1">
          <PublicRouter />
        </div>
        <LegalFooter />
      </div>
    );
  }

  return (
    <AuthGate>
      <div
        id="main-content"
        className="min-h-screen flex flex-col bg-background text-foreground transition-colors duration-200"
      >
        <ContactSupportButton />
        <OnboardingTour />
        <EarlyUserBanner />
        <div className="flex-1">
          <ProtectedRouter />
        </div>
        <LegalFooter />
      </div>
    </AuthGate>
  );
}

function AppEventHandlers() {
  const { toast } = useToast();

  useEffect(() => {
    // Event Robustness: Enhanced event handlers with proper variant handling
    const handleCacheError = (event: CustomEvent) => {
      toast({
        title: "Cache Error",
        description:
          event.detail.message || "An error occurred with local storage",
        variant: event.detail.type === "error" ? "destructive" : "default",
      });
    };

    const handleOfflineQueue = (event: CustomEvent) => {
      toast({
        title: "Offline Mode",
        description:
          event.detail.message ||
          "Changes saved locally. Will sync when online.",
        variant: event.detail.type || "default",
      });
    };

    const handleOnlineRestore = (event: CustomEvent) => {
      toast({
        title: "Back Online",
        description: event.detail.message || "Syncing offline changes...",
        variant: event.detail.type || "default",
      });
    };

    window.addEventListener("cache-error", handleCacheError as EventListener);
    window.addEventListener(
      "offline-queue",
      handleOfflineQueue as EventListener,
    );
    window.addEventListener(
      "online-restore",
      handleOnlineRestore as EventListener,
    );

    return () => {
      window.removeEventListener(
        "cache-error",
        handleCacheError as EventListener,
      );
      window.removeEventListener(
        "offline-queue",
        handleOfflineQueue as EventListener,
      );
      window.removeEventListener(
        "online-restore",
        handleOnlineRestore as EventListener,
      );
    };
  }, [toast]);

  return null;
}

import { OnboardingTour } from "@/components/onboarding-tour";

// Skip to main content link for keyboard/screen reader users
function SkipToMainContent() {
  return (
    <a href="#main-content" className="skip-to-main-content">
      Skip to main content
    </a>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ApiProvider>
        <UserProvider>
          <TooltipProvider>
            <SkipToMainContent />
            <Toaster />
            <AppEventHandlers />
            <PublicOrProtectedRouter />
          </TooltipProvider>
        </UserProvider>
      </ApiProvider>
    </QueryClientProvider>
  );
}

type FetchError = Error & { status?: number; reason?: string };
const IDLE_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

const fetchCurrentUser = async () => {
  const response = await fetch("/api/profile", {
    credentials: "include",
  });

  if (response.status === 401) {
    let reason: string | undefined;
    try {
      const payload = await response.clone().json();
      if (payload && typeof payload.reason === "string") {
        reason = payload.reason;
      }
    } catch {
      // no-op: reason is optional
    }
    const error = new Error("Unauthorized") as FetchError;
    error.status = 401;
    error.reason = reason;
    throw error;
  }

  if (!response.ok) {
    const error = new Error("Unable to verify session") as FetchError;
    error.status = response.status;
    throw error;
  }

  return response.json();
};

function AuthGate({ children }: { children: ReactNode }) {
  const { login, logout } = useUser();
  const { toast } = useToast();
  const idleTimerRef = useRef<number | null>(null);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["current-user"],
    queryFn: fetchCurrentUser,
    retry: false,
  });
  const { data: preferences } = useQuery({
    queryKey: ["/api/preferences"],
    enabled: Boolean(data),
    retry: false,
  });
  useProjectPermissionHeartbeat(Boolean(data));
  const sessionTimeoutEnabled =
    (preferences as { sessionTimeout?: boolean } | undefined)?.sessionTimeout !==
    false;

  // Bridge server-side auth data into UserContext so Navigation/Avatar work
  useEffect(() => {
    if (data && typeof data === "object") {
      const profile = data as Record<string, any>;
      const firstName = profile.firstName || "";
      const lastName = profile.lastName || "";
      const name =
        profile.name ||
        [firstName, lastName].filter(Boolean).join(" ") ||
        "User";
      const initials = name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase();

      login({
        id: String(profile.id ?? ""),
        name,
        email: profile.email || "",
        avatar: profile.avatar || undefined,
        initials,
        role: profile.role || "user",
      });
    }
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-logout after 10 minutes of user inactivity on protected pages.
  useEffect(() => {
    if (!data || typeof window === "undefined" || !sessionTimeoutEnabled) return;

    let timedOut = false;
    const clearIdleTimer = () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };

    const scheduleIdleTimeout = () => {
      clearIdleTimer();
      idleTimerRef.current = window.setTimeout(async () => {
        if (timedOut) return;
        timedOut = true;
        try {
          await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "include",
          });
        } catch {
          // no-op: local logout + redirect still protect the session UX
        } finally {
          logout();
          toast({
            title: "Session timed out",
            description: `You were logged out after ${Math.round(IDLE_TIMEOUT_MS / 60000)} minutes of inactivity.`,
          });
          window.location.href = "/login?reason=inactive";
        }
      }, IDLE_TIMEOUT_MS);
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    const onActivity = () => scheduleIdleTimeout();
    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, onActivity);
    });

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        scheduleIdleTimeout();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    scheduleIdleTimeout();

    return () => {
      clearIdleTimer();
      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, onActivity);
      });
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [data, logout, sessionTimeoutEnabled, toast]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
        Checking session…
      </div>
    );
  }

  const status = (error as FetchError | undefined)?.status;
  const reason = (error as FetchError | undefined)?.reason;
  if (isError && status === 401) {
    window.location.href =
      reason === "inactive_timeout" ? "/login?reason=inactive" : "/login";
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
        Redirecting to sign in…
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-center bg-background text-foreground">
        <div className="text-xl font-semibold">Something went wrong</div>
        <p className="text-muted-foreground max-w-md">
          We couldn&apos;t verify your session. Please try refreshing the page.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}


export default App;
