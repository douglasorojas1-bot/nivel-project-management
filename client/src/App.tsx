import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiProvider } from "@/lib/api-context";
import { UserProvider } from "@/contexts/user-context";
// Removed: SyncStatusIndicator - consolidating AI functionality
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState, lazy, Suspense, ReactNode } from "react";
import { Button } from "@/components/ui/button";

import Projects from "@/pages/projects";
import Schedule from "@/pages/schedule";
import Reports from "@/pages/reports";
import ReportsExport from "@/pages/reports-export";
import Login from "@/pages/login";
import Register from "@/pages/register";
import Profile from "@/pages/profile";
import Account from "@/pages/account";
import Security from "@/pages/security";
import Notifications from "@/pages/notifications";
import Billing from "@/pages/billing";
import Help from "@/pages/help";
import NotFound from "@/pages/not-found";
import DashboardV2 from "@/pages/dashboard-v2";
import HomeTool from "@/pages/home-tool";
import Terms from "@/pages/terms";
import Privacy from "@/pages/privacy";
import Disclaimer from "@/pages/disclaimer";
import { LegalFooter } from "@/components/legal-footer";

// Dev-only imports (lazy-loaded in development only)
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

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomeTool} />
      <Route path="/v2" component={HomeTool} />
      <Route path="/dashboard" component={DashboardV2} />
      <Route path="/projects" component={Projects} />
      <Route path="/schedule" component={Schedule} />
      <Route path="/schedule/:id" component={Schedule} />
      <Route path="/reports/export" component={ReportsExport} />
      <Route path="/reports" component={Reports} />
      <Route path="/reports/:id" component={Reports} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/profile" component={Profile} />
      <Route path="/account" component={Account} />
      <Route path="/security" component={Security} />
      <Route path="/notifications" component={Notifications} />
      <Route path="/billing" component={Billing} />
      <Route path="/help" component={Help} />
      <Route path="/terms" component={Terms} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/disclaimer" component={Disclaimer} />
      <Route path="/project/:id" component={DashboardV2} />
      <Route path="/dashboard-v2" component={DashboardV2} />

      {/* Dev-only routes - only available in development mode */}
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
          <AuthGate>
            <TooltipProvider>
              <SkipToMainContent />
              <div
                id="main-content"
                className="min-h-screen flex flex-col bg-background text-foreground transition-colors duration-200"
              >
                <Toaster />
                <OnboardingTour />
                <AppEventHandlers />
                <div className="flex-1">
                  <Router />
                </div>
                <LegalFooter />
              </div>
            </TooltipProvider>
          </AuthGate>
        </UserProvider>
      </ApiProvider>
    </QueryClientProvider>
  );
}

type FetchError = Error & { status?: number };

const fetchCurrentUser = async () => {
  const response = await fetch("/api/profile", {
    credentials: "include",
  });

  if (response.status === 401) {
    const error = new Error("Unauthorized") as FetchError;
    error.status = 401;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(await response.text()) as FetchError;
    error.status = response.status;
    throw error;
  }

  return response.json();
};

function AuthGate({ children }: { children: ReactNode }) {
  const { isLoading, isError, error } = useQuery({
    queryKey: ["current-user"],
    queryFn: fetchCurrentUser,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
        Checking session…
      </div>
    );
  }

  const status = (error as FetchError | undefined)?.status;
  if (isError && status === 401) {
    return <LoginScreen />;
  }

  if (isError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-center bg-background text-foreground">
        <div className="text-xl font-semibold">Something went wrong</div>
        <p className="text-muted-foreground max-w-md">
          We couldn&apos;t verify your session ({status ?? "unknown"}). Please
          try refreshing the page.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}

function LoginScreen() {
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const handleLogin = () => {
    if (!agreedToTerms) return;
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <div className="flex-1 flex flex-col items-center justify-center gap-6 px-4">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold">Login Required</h1>
          <p className="text-muted-foreground max-w-md">
            Connect your Replit account to continue to the dashboard.
          </p>
        </div>
        
        <div className="flex items-start gap-3 max-w-md">
          <input
            type="checkbox"
            id="terms-checkbox"
            checked={agreedToTerms}
            onChange={(e) => setAgreedToTerms(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
          />
          <label htmlFor="terms-checkbox" className="text-sm text-muted-foreground cursor-pointer">
            I agree to the{" "}
            <a href="/terms" className="text-primary hover:underline">Terms of Service</a>
            {" "}and{" "}
            <a href="/privacy" className="text-primary hover:underline">Privacy Policy</a>
          </label>
        </div>

        <Button 
          size="lg" 
          onClick={handleLogin}
          disabled={!agreedToTerms}
          className={!agreedToTerms ? "opacity-50 cursor-not-allowed" : ""}
        >
          Log in with Replit
        </Button>
      </div>
      <footer className="py-6 px-4 border-t">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} Nivel. All rights reserved.</p>
          <div className="flex gap-4">
            <a href="/terms" className="hover:text-foreground transition-colors">Terms</a>
            <a href="/privacy" className="hover:text-foreground transition-colors">Privacy</a>
            <a href="/disclaimer" className="hover:text-foreground transition-colors">Disclaimer</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
