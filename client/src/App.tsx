import { Router, Route } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { ErrorBoundary } from "@/components/error-boundary";
import { ApiProvider } from "@/lib/api-context";
import { ThemeProvider } from "@/components/theme-provider";
import Dashboard from "./pages/dashboard";
import Projects from "./pages/projects";
import Reports from "./pages/reports";
import Schedule from "./pages/schedule";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes
    },
  },
});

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
                <Route path="/reports" component={Reports} />
              </ErrorBoundary>
              <ErrorBoundary level="page">
                <Route path="/schedule/:projectId?" component={Schedule} />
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