import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ApiProvider } from "@/lib/api-context";
import { UserProvider } from "@/contexts/user-context";
// Removed: SyncStatusIndicator - consolidating AI functionality
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";

import Home from "@/pages/home";
import Dashboard from "@/pages/dashboard";
import Projects from "@/pages/projects";
import Schedule from "@/pages/schedule";
import Reports from "@/pages/reports";
import Permissions from "@/pages/permissions";
import Login from "@/pages/login";
import Profile from "@/pages/profile";
import Account from "@/pages/account";
import Security from "@/pages/security";
import Notifications from "@/pages/notifications";
import Billing from "@/pages/billing";
import Help from "@/pages/help";
import NotFound from "@/pages/not-found";
import DemoHomepage from "@/pages/demo-homepage";
import DemoAppInterface from "@/pages/demo-app-interface";
import ShowcaseDashboard from "@/pages/showcase-dashboard";
import ShowcaseSchedule from "@/pages/showcase-schedule";
import ShowcaseReports from "@/pages/showcase-reports";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/projects" component={Projects} />
      <Route path="/schedule/:id?" component={Schedule} />
      <Route path="/reports/:id?" component={Reports} />
      <Route path="/permissions" component={Permissions} />
      <Route path="/login" component={Login} />
      <Route path="/profile" component={Profile} />
      <Route path="/account" component={Account} />
      <Route path="/security" component={Security} />
      <Route path="/notifications" component={Notifications} />
      <Route path="/billing" component={Billing} />
      <Route path="/help" component={Help} />
      <Route path="/project/:id" component={Dashboard} />
      <Route path="/demo-homepage" component={DemoHomepage} />
      <Route path="/demo-app-interface" component={DemoAppInterface} />
      <Route path="/showcase-dashboard" component={ShowcaseDashboard} />
      <Route path="/showcase-schedule" component={ShowcaseSchedule} />
      <Route path="/showcase-reports" component={ShowcaseReports} />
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

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ApiProvider>
        <UserProvider>
          <ThemeProvider>
            <TooltipProvider>
              <div className="min-h-screen bg-background text-foreground transition-colors duration-200">
                <Toaster />
                <AppEventHandlers />
                <Router />
              </div>
            </TooltipProvider>
          </ThemeProvider>
        </UserProvider>
      </ApiProvider>
    </QueryClientProvider>
  );
}

export default App;
