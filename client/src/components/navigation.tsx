import { Link } from "wouter";

interface NavigationProps {
  currentPage: "dashboard" | "projects" | "schedule" | "reports";
  projectId?: number;
}

export function Navigation({ currentPage, projectId = 1 }: NavigationProps) {
  const getNavItemClass = (page: string) => {
    if (page === currentPage) {
      return "text-blue-600 border-b-2 border-blue-600 px-1 pb-4 text-sm font-medium";
    }
    return "text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium";
  };

  return (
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
    </nav>
  );
}