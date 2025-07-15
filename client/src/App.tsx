import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ApiProvider } from "@/lib/api-context";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";

import Dashboard from "@/pages/dashboard";
import Projects from "@/pages/projects";
import Schedule from "@/pages/schedule";
import Reports from "@/pages/reports";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/projects" component={Projects} />
      <Route path="/schedule/:id?" component={Schedule} />
      <Route path="/reports/:id?" component={Reports} />
      <Route path="/project/:id" component={Dashboard} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppEventHandlers() {
  const { toast } = useToast();

  useEffect(() => {
    // Event Handlers: Add cache-error event listener in App root
    const handleCacheError = (event: CustomEvent) => {
      toast({
        title: "Cache Error",
        description: event.detail.message,
        variant: "destructive",
      });
    };

    const handleOfflineQueue = (event: CustomEvent) => {
      toast({
        title: "Offline Mode",
        description: "Changes saved locally. Will sync when online.",
        variant: "default",
      });
    };

    const handleOnlineRestore = (event: CustomEvent) => {
      toast({
        title: "Back Online",
        description: "Syncing offline changes...",
        variant: "default",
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
        <ThemeProvider>
          <TooltipProvider>
            <div className="min-h-screen bg-background text-foreground transition-colors duration-200">
              <Toaster />
              <AppEventHandlers />
              <Router />
            </div>
          </TooltipProvider>
        </ThemeProvider>
      </ApiProvider>
    </QueryClientProvider>
  );
}

export default App;
