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
import { useEffect, useState, useRef, lazy, Suspense, ReactNode } from "react";
import { Button } from "@/components/ui/button";

import Projects from "@/pages/projects";
import Schedule from "@/pages/schedule";
import Reports from "@/pages/reports";
import ReportsExport from "@/pages/reports-export";
// Login and Register pages removed from routing (fake auth).
// Replit OAuth via AuthGate/LoginScreen is the only auth flow.
// Files kept on disk for future custom-auth implementation.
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

// Public paths that render without authentication
const PUBLIC_PATHS = ["/", "/v2", "/terms", "/privacy", "/disclaimer"];

function PublicRouter() {
  return (
    <Switch>
      <Route path="/" component={HomeTool} />
      <Route path="/v2" component={HomeTool} />
      <Route path="/terms" component={Terms} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/disclaimer" component={Disclaimer} />
    </Switch>
  );
}

function ProtectedRouter() {
  return (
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
  const { login } = useUser();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["current-user"],
    queryFn: fetchCurrentUser,
    retry: false,
  });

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
  const [hasScrolledTerms, setHasScrolledTerms] = useState(false);
  const termsRef = useRef<HTMLDivElement>(null);

  const handleLogin = () => {
    if (!agreedToTerms) return;
    window.location.href = "/api/login";
  };

  const handleScroll = () => {
    if (termsRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = termsRef.current;
      if (scrollTop + clientHeight >= scrollHeight - 10) {
        setHasScrolledTerms(true);
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <div className="flex-1 flex flex-col items-center justify-center gap-6 px-4 py-8">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold">Welcome to Nivel</h1>
          <p className="text-muted-foreground max-w-md">
            Please read and accept our Terms of Service and Privacy Policy to continue.
          </p>
        </div>
        
        <div className="w-full max-w-2xl border rounded-lg bg-muted/30">
          <div className="p-3 border-b bg-muted/50 flex justify-between items-center">
            <span className="font-medium text-sm">Terms of Service & Privacy Policy</span>
            <div className="flex gap-2">
              <a 
                href="/terms" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline"
              >
                Open Terms ↗
              </a>
              <a 
                href="/privacy" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline"
              >
                Open Privacy ↗
              </a>
            </div>
          </div>
          <div 
            ref={termsRef}
            onScroll={handleScroll}
            className="h-64 overflow-y-auto p-4 text-sm text-muted-foreground space-y-4"
          >
            <div>
              <h3 className="font-semibold text-foreground mb-2">Terms of Service Summary</h3>
              <p className="mb-2"><strong>Beta Status:</strong> Nivel is currently in beta/MVP stage and is provided for educational and demonstration purposes. Features may change, data loss may occur, and service availability is not guaranteed.</p>
              <p className="mb-2"><strong>Acceptable Use:</strong> You agree not to use the Service to violate laws, infringe on rights, transmit harmful content, or interfere with the Service.</p>
              <p className="mb-2"><strong>Limitation of Liability:</strong> The Service is provided "AS IS" without warranties. We are not liable for indirect, incidental, or consequential damages. This does not apply to gross negligence or willful misconduct.</p>
              <p><strong>Governing Law:</strong> These terms are governed by the laws of the State of Delaware, USA.</p>
            </div>
            <div className="border-t pt-4">
              <h3 className="font-semibold text-foreground mb-2">Privacy Policy Summary</h3>
              <p className="mb-2"><strong>Data Collection:</strong> We collect account information from Replit, project data you enter, and usage analytics to provide and improve the Service.</p>
              <p className="mb-2"><strong>AI Processing:</strong> Your project data may be processed by AI services to generate insights and recommendations.</p>
              <p className="mb-2"><strong>Third Parties:</strong> We integrate with Replit (auth/hosting), Stripe (payments), and AI providers. We do not sell your data.</p>
              <p className="mb-2"><strong>Your Rights:</strong> EU/EEA residents have GDPR rights including data access, deletion, and portability. California residents have CCPA/CPRA rights.</p>
              <p><strong>Contact:</strong> Exercise your rights through the Help section of the application.</p>
            </div>
            <div className="border-t pt-4 text-center text-xs text-muted-foreground">
              ↓ Scroll to the bottom to enable the checkbox ↓
            </div>
          </div>
        </div>

        {!hasScrolledTerms && (
          <p className="text-sm text-amber-600 dark:text-amber-400">
            Please scroll through the terms above to enable the checkbox
          </p>
        )}
        
        <div className="flex items-start gap-3 max-w-md">
          <input
            type="checkbox"
            id="terms-checkbox"
            checked={agreedToTerms}
            onChange={(e) => setAgreedToTerms(e.target.checked)}
            disabled={!hasScrolledTerms}
            className={`mt-1 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary ${hasScrolledTerms ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
          />
          <label 
            htmlFor="terms-checkbox" 
            className={`text-sm ${hasScrolledTerms ? 'text-muted-foreground cursor-pointer' : 'text-muted-foreground/50 cursor-not-allowed'}`}
          >
            I have read and agree to the{" "}
            <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Terms of Service</a>
            {" "}and{" "}
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Privacy Policy</a>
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
            <a href="/terms" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Terms</a>
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Privacy</a>
            <a href="/disclaimer" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Disclaimer</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
