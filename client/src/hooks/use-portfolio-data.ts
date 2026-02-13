import { useQuery } from '@tanstack/react-query';
import { Project } from '@shared/schema';
import { getUnifiedRiskLevel } from '@/lib/risk';

export interface PortfolioMetrics {
  totalProjects: number;
  activeProjects: number;
  highRiskCount: number;
  averageSPI: number;
  averageCPI: number;
  averageProgress: number;
  totalBudget: number;
  projects: PortfolioProject[];
}

export interface PortfolioProject {
  id: number;
  name: string;
  spi: number;
  cpi: number;
  progressPercent: number;
  budget: number;
  riskLevel: 'low' | 'medium' | 'high';
  status: 'Planning' | 'Active' | 'Complete';
}

type ChangeOrderInsightsSummary = {
  pendingTotal?: number;
  pendingCount?: number;
  approvedTotal?: number;
  approvedCount?: number;
  rejectedCount?: number;
};

type PortfolioProjectApi = Project & {
  currentApprovedBudget?: number;
  changeOrderInsights?: ChangeOrderInsightsSummary;
};

export function usePortfolioData() {
  const query = useQuery({
    queryKey: ['/api/portfolio-metrics'],
    staleTime: 1000 * 10,
    refetchInterval: 1000 * 15,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    queryFn: async (): Promise<PortfolioMetrics | null> => {
      const projectsRes = await fetch('/api/projects', { credentials: 'include' });
      if (!projectsRes.ok) {
        throw new Error(`Failed to load projects: ${projectsRes.status}`);
      }

      const projects: PortfolioProjectApi[] = await projectsRes.json();

      if (!projects.length) {
        return calculatePortfolioMetrics([]);
      }

      const dashboards = await Promise.all(
        projects.map(async (project) => {
          try {
            const dashboardRes = await fetch(`/api/projects/${project.id}/dashboard`, { credentials: 'include' });
            if (!dashboardRes.ok) {
              throw new Error(`Failed to load project dashboard: ${dashboardRes.status}`);
            }

            const dashboard = await dashboardRes.json();
            return { project, dashboard } as DashboardEntry;
          } catch (error) {
            console.error('Portfolio metrics dashboard fetch failed', error);
            return { project, dashboard: null } as DashboardEntry;
          }
        })
      );

      return calculatePortfolioMetrics(dashboards);
    },
  });

  return {
    portfolioMetrics: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

type DashboardEntry = {
  project: PortfolioProjectApi;
  dashboard: any;
};

const parseBudgetValue = (value: unknown): number => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.replace(/[$,]/g, '').trim();
    if (!normalized) return 0;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

function calculatePortfolioMetrics(entries: DashboardEntry[]): PortfolioMetrics {
  if (!entries.length) {
    return {
      totalProjects: 0,
      activeProjects: 0,
      highRiskCount: 0,
      averageSPI: 0,
      averageCPI: 0,
      averageProgress: 0,
      totalBudget: 0,
      projects: [],
    };
  }

  const now = new Date();

  const projects = entries.map(({ project, dashboard }) => {
    const start = new Date(project.startDate);
    const end = new Date(project.endDate);
    const status = now < start ? 'Planning' : now > end ? 'Complete' : 'Active';

    const originalBudget = parseBudgetValue((project.totalBudget as unknown) ?? (project as any).budget);
    const changeOrderInsights = project.changeOrderInsights;
    const approvedChangeOrders = parseBudgetValue(changeOrderInsights?.approvedTotal ?? 0);
    const currentApprovedBudget =
      typeof project.currentApprovedBudget === 'number' && Number.isFinite(project.currentApprovedBudget)
        ? project.currentApprovedBudget
        : originalBudget + approvedChangeOrders;
    const budget = Math.max(0, currentApprovedBudget);
    const metrics = dashboard?.earnedValueMetrics ?? {};
    const spiRaw = typeof metrics.spi === 'number' ? metrics.spi : 1;
    const cpiRaw = typeof metrics.cpi === 'number' ? metrics.cpi : 1;
    const ev = typeof metrics.ev === 'number' ? metrics.ev : 0;
    const progressPercent = budget > 0 ? Math.min(100, Math.max(0, (ev / budget) * 100)) : 0;

    return {
      id: project.id,
      name: project.name,
      spi: Math.round(spiRaw * 100) / 100,
      cpi: Math.round(cpiRaw * 100) / 100,
      progressPercent: Math.round(progressPercent),
      budget,
      riskLevel: getRiskLevel(spiRaw, cpiRaw),
      status,
    } satisfies PortfolioProject;
  });

  const totalBudget = projects.reduce((sum, p) => sum + p.budget, 0);
  const averageSPI = projects.reduce((sum, p) => sum + p.spi, 0) / projects.length;
  const averageCPI = projects.reduce((sum, p) => sum + p.cpi, 0) / projects.length;
  const weightedProgress = totalBudget > 0
    ? projects.reduce((sum, p) => sum + p.progressPercent * p.budget, 0) / totalBudget
    : projects.reduce((sum, p) => sum + p.progressPercent, 0) / projects.length;

  return {
    totalProjects: projects.length,
    activeProjects: projects.filter((p) => p.status === 'Active').length,
    highRiskCount: projects.filter((p) => p.riskLevel === 'high').length,
    averageSPI: Math.round(averageSPI * 100) / 100,
    averageCPI: Math.round(averageCPI * 100) / 100,
    averageProgress: Math.round(weightedProgress),
    totalBudget,
    projects,
  };
}

function getRiskLevel(spi: number, cpi: number): PortfolioProject['riskLevel'] {
  const level = getUnifiedRiskLevel(spi, cpi).level;
  if (level === 'CRITICAL' || level === 'HIGH') return 'high';
  if (level === 'MEDIUM') return 'medium';
  return 'low';
}