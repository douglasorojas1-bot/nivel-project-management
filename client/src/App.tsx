import { Router, Route } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { ErrorBoundary } from "@/components/error-boundary";
import { ApiProvider } from "@/lib/api-context";
import { ThemeProvider } from "@/components/theme-provider";
import { queryClient } from "@/lib/queryClient";
import Dashboard from "./pages/dashboard";
import Projects from "./pages/projects";
import Reports from "./pages/reports";
import Schedule from "./pages/schedule";
import Settings from "./pages/settings";

function App() {
  return (
    <ErrorBoundary level="critical">
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultTheme="light" storageKey="projectrojas-ui-theme">
          <ApiProvider>
            <Router>
              <ErrorBoundary level="page">
                <Route path="/" component={Dashboard} />
              </ErrorBoundary>
              <ErrorBoundary level="page">
                <Route path="/projects" component={Projects} />
              </ErrorBoundary>
              <ErrorBoundary level="page">
                <Route path="/reports/:projectId?" component={Reports} />
              </ErrorBoundary>
              <ErrorBoundary level="page">
                <Route path="/schedule/:projectId?" component={Schedule} />
              </ErrorBoundary>
              <ErrorBoundary level="page">
                <Route path="/settings" component={Settings} />
              </ErrorBoundary>
            </Router>
            <Toaster />
          </ApiProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;