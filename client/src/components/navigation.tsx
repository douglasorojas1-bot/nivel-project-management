import { Link } from "wouter";
import { ThemeToggle } from "@/components/theme-toggle";

interface NavigationProps {
  currentPage: "dashboard" | "projects" | "schedule" | "reports" | "permissions";
  projectId?: number;
}

export function Navigation({ currentPage, projectId = 1 }: NavigationProps) {
  const getNavItemClass = (page: string) => {
    if (page === currentPage) {
      return "text-primary border-b-2 border-primary px-1 pb-4 text-sm font-ui nav-link-dark active";
    }
    return "text-muted-foreground hover:text-foreground px-1 pb-4 text-sm font-ui nav-link-dark transition-all duration-200";
  };

  return (
    <div className="flex items-center space-x-6">
      <nav className="hidden md:ml-8 md:flex md:space-x-8">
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
        <Link href="/permissions" className={getNavItemClass("permissions")}>
          Permissions
        </Link>
      </nav>
      <ThemeToggle />
    </div>
  );
}