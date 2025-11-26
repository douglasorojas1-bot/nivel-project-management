import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiProvider } from "@/lib/api-context";
import { UserProvider } from "@/contexts/user-context";
// Removed: SyncStatusIndicator - consolidating AI functionality
import { useToast } from "@/hooks/use-toast";
import { useEffect, lazy, Suspense } from "react";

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
import HomeV2 from "@/pages/home-v2";

// Dev-only imports (lazy-loaded in development only)
const isDev = import.meta.env.DEV;

// Lazy load dev-only pages (only imported in dev mode)
const DemoHomepage = isDev ? lazy(() => import("@/pages/demo-homepage")) : null;
const DemoAppInterface = isDev ? lazy(() => import("@/pages/demo-app-interface")) : null;
const DashboardDraft = isDev ? lazy(() => import("@/pages/dashboard-draft")) : null;
const DashboardExecMock = isDev ? lazy(() => import("@/pages/dashboard-exec-mock")) : null;
const TaskDrawerPreview = isDev ? lazy(() => import("@/pages/task-drawer-preview")) : null;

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
      <Route path="/" component={HomeV2} />
      <Route path="/v2" component={HomeV2} />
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
        description: event.detail.message || "An error occurred with local storage",
        variant: event.detail.type === 'error' ? 'destructive' : 'default',
      });
    };

    const handleOfflineQueue = (event: CustomEvent) => {
      toast({
        title: "Offline Mode",
        description: event.detail.message || "Changes saved locally. Will sync when online.",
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

    window.addEventListener('cache-error', handleCacheError as EventListener);
    window.addEventListener('offline-queue', handleOfflineQueue as EventListener);
    window.addEventListener('online-restore', handleOnlineRestore as EventListener);

    return () => {
      window.removeEventListener('cache-error', handleCacheError as EventListener);
      window.removeEventListener('offline-queue', handleOfflineQueue as EventListener);
      window.removeEventListener('online-restore', handleOnlineRestore as EventListener);
    };
  }, [toast]);

  return null;
}

import { OnboardingTour } from "@/components/onboarding-tour";

// Skip to main content link for keyboard/screen reader users
function SkipToMainContent() {
  return (
    <a
      href="#main-content"
      className="skip-to-main-content"
    >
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
            <div id="main-content" className="min-h-screen bg-background text-foreground transition-colors duration-200">
              <Toaster />
              <OnboardingTour />
              <AppEventHandlers />
              <Router />
            </div>
          </TooltipProvider>
        </UserProvider>
      </ApiProvider>
    </QueryClientProvider>
  );
}

export default App;
