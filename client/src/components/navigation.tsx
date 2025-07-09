import { Link } from "wouter";
import { ThemeToggle } from "@/components/theme-toggle";

interface NavigationProps {
  currentPage: "dashboard" | "projects" | "schedule" | "reports";
  projectId?: number;
}

export function Navigation({ currentPage, projectId = 1 }: NavigationProps) {
  const getNavItemClass = (page: string) => {
    if (page === currentPage) {
      return "text-blue-600 border-b-2 border-blue-600 pb-4 text-sm font-ui";
    }
    return "text-muted-foreground hover:text-foreground pb-4 text-sm font-ui";
  };

  return (
    <div className="flex items-center space-x-6">
      <nav className="hidden md:ml-4 md:flex md:space-x-4">
        <Link href="/" className={getNavItemClass("dashboard")}>
          Dashboard
        </Link>
        <Link href="/projects" className={getNavItemClass("projects")}>
          Projects
        </Link>
        <Link href={`/schedule/${projectId}`} className={getNavItemClass("schedule")}>
          Schedule
        </Link>
        <Link href={`/reports/${projectId}`} className={getNavItemClass("reports")}>
          Reports
        </Link>
      </nav>
      <ThemeToggle />
    </div>
  );
}