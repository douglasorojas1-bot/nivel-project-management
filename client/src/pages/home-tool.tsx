import { Link } from "wouter";
import { Fragment, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import HomeNavigation from "@/components/home-v2/home-navigation";
import NivelLogo from "@/components/nivel-logo";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Task, Project } from "@shared/schema";
import { EarnedValueDashboardStatic } from "@/components/home-v2/earned-value-dashboard-static";
import { GanttPreview } from "@/components/home-v2/gantt-preview";
import { PortfolioTeaser } from "@/components/home-v2/portfolio-teaser";
import { PerformanceAlertSystem } from "@/components/home-v2/performance-alert-system";
import { ExecutiveMetricsGrid } from "@/components/home-v2/executive-metrics-card";
import { 
  LineChart,
  CalendarClock,
  Banknote,
  Grid3X3,
  Layers,
  ShieldAlert,
  ArrowRight,
  Zap,
  Cpu,
  Activity,
  AlertTriangle,
  Search,
  Bell,
  ChevronDown,
  MoreHorizontal
} from "lucide-react";
import { useUser } from "@/contexts/user-context";
import { useQuery } from "@tanstack/react-query";
import { getTaskStatus } from "@/lib/task-status";

type HeroView = "dashboard" | "schedule" | "cost" | "risk";
const HOME_ICON_CLASS = "stroke-[2.2]";
const HOME_FEATURE_ICON_CLASS = `h-6 w-6 ${HOME_ICON_CLASS}`;

export default function HomeTool() {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [activeView, setActiveView] = useState<HeroView>("dashboard");
  const { isLoggedIn, user } = useUser();

  const toNumber = (value: unknown): number => {
    const parsed =
      typeof value === "number"
        ? value
        : typeof value === "string"
        ? Number.parseFloat(value)
        : Number.NaN;
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const { data: liveProjects = [] } = useQuery<any[]>({
    queryKey: ["/api/projects", "home-live-preview"],
    queryFn: async () => {
      const response = await fetch("/api/projects?limit=50&offset=0", {
        credentials: "include",
      });
      if (!response.ok) return [];
      const payload = await response.json();
      return Array.isArray(payload) ? payload : [];
    },
    enabled: isLoggedIn,
    staleTime: 10_000,
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  const previewProjectId = liveProjects[0]?.id as number | undefined;

  const { data: liveDashboard } = useQuery<any>({
    queryKey: [`/api/projects/${previewProjectId ?? "none"}/dashboard`, "home-live-preview"],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${previewProjectId}/dashboard`, {
        credentials: "include",
      });
      if (!response.ok) return null;
      return response.json();
    },
    enabled: isLoggedIn && Number.isFinite(previewProjectId),
    staleTime: 10_000,
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const userInitials = useMemo(() => {
    const fallback = (user?.name ?? "User")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
    return fallback || "U";
  }, [user]);

  useEffect(() => {
    document.title = "Nivel — Free CPM Scheduling & EVM Analytics for Construction";
    
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 50; // Sensitivity factor
      const y = (e.clientY / window.innerHeight) * 50; // Sensitivity factor
      setMousePosition({ x, y });
    };
    
    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  const features = [
    {
      icon: <LineChart className={`${HOME_FEATURE_ICON_CLASS} text-blue-700`} />,
      title: "Earned Value Tracking",
      description:
        "Automatic SPI, CPI, and variance calculations. See if you're over budget and behind schedule without a spreadsheet.",
      category: "Analytics"
    },
    {
      icon: <CalendarClock className={`${HOME_FEATURE_ICON_CLASS} text-indigo-600`} />,
      title: "Critical Path Analysis",
      description:
        "Forward/backward pass with ES, EF, LS, LF and float calculated automatically. See which activities drive your finish date.",
      category: "Scheduling"
    },
    {
      icon: <Banknote className={`${HOME_FEATURE_ICON_CLASS} text-emerald-700`} />,
      title: "Cash Flow & Budget Forecasting",
      description:
        "S-curve analysis, cost-to-complete projections, and EAC forecasting with best, expected, and worst case scenarios.",
      category: "Financial"
    },
    {
      icon: <ShieldAlert className={`${HOME_FEATURE_ICON_CLASS} text-amber-700`} />,
      title: "Risk Tracking",
      description: "Optional risk register visibility to support schedule and budget planning decisions.",
      category: "Optional"
    },
    {
      icon: <Cpu className={`${HOME_FEATURE_ICON_CLASS} text-slate-700`} />,
      title: "Trend Signals",
      description: "Optional trend indicators that help you spot schedule slippage earlier.",
      category: "Optional"
    },
    {
      icon: <Grid3X3 className={`${HOME_FEATURE_ICON_CLASS} text-violet-600`} />,
      title: "Portfolio Command",
      description: "Optional portfolio rollup for teams managing multiple active projects.",
      category: "Optional"
    }
  ];

  const demoPreviewProject = {
    id: -1,
    name: "Sample Project - Commercial Office",
    startDate: "2026-01-06",
    endDate: "2026-07-11",
    totalBudget: "945000.00",
    status: "active",
  };
  const demoPreviewTasks = [
    {
      id: -101,
      name: "Permits & Preconstruction",
      startDate: "2026-01-05",
      endDate: "2026-01-23",
      estimatedCost: "35000.00",
      actualCost: "38000.00",
      progressPercent: 100,
      status: "complete",
      phase: "Planning",
      contractor: "PMO",
    },
    {
      id: -102,
      name: "Site Preparation",
      startDate: "2026-01-26",
      endDate: "2026-02-06",
      estimatedCost: "60000.00",
      actualCost: "67000.00",
      progressPercent: 100,
      status: "complete",
      dependencies: "-101",
      phase: "Demolition",
      contractor: "Civil Team",
    },
    {
      id: -103,
      name: "Foundation & Slab",
      startDate: "2026-02-09",
      endDate: "2026-03-13",
      estimatedCost: "210000.00",
      actualCost: "20000.00",
      progressPercent: 5,
      status: "active",
      dependencies: "-102",
      phase: "Structural",
      contractor: "Concrete Crew",
    },
    {
      id: -104,
      name: "Structural Framing",
      startDate: "2026-03-16",
      endDate: "2026-05-01",
      estimatedCost: "180000.00",
      actualCost: "0.00",
      progressPercent: 0,
      status: "scheduled",
      dependencies: "-103",
      phase: "Structural",
      contractor: "Steel Contractor",
    },
    {
      id: -105,
      name: "MEP Rough-In",
      startDate: "2026-03-16",
      endDate: "2026-04-10",
      estimatedCost: "140000.00",
      actualCost: "0.00",
      progressPercent: 0,
      status: "scheduled",
      dependencies: "-103",
      phase: "MEP",
      contractor: "MEP Team",
    },
    {
      id: -106,
      name: "Exterior Envelope",
      startDate: "2026-05-04",
      endDate: "2026-06-05",
      estimatedCost: "165000.00",
      actualCost: "0.00",
      progressPercent: 0,
      status: "scheduled",
      dependencies: "-104",
      phase: "Enclosure",
      contractor: "Façade Team",
    },
  ] as unknown as Task[];
  const livePreviewProject = (liveDashboard?.project as Project | undefined) ?? null;
  const livePreviewTasks = (Array.isArray(liveDashboard?.tasks) ? (liveDashboard.tasks as Task[]) : []) as Task[];
  const hasLiveProjectData = isLoggedIn && !!livePreviewProject && livePreviewTasks.length > 0;
  const previewProject = hasLiveProjectData ? livePreviewProject : demoPreviewProject;
  const previewTasks = hasLiveProjectData ? livePreviewTasks : demoPreviewTasks;
  const hasLivePreview = previewTasks.length > 0;
  const isUsingDemoPreview = !hasLiveProjectData;
  const kpiPreviewMessage = isLoggedIn
    ? "Live KPI preview appears after project tasks are available."
    : "Sign in to preview live KPI graphs.";
  const schedulePreviewMessage = isLoggedIn
    ? "Live schedule preview appears after project tasks are available."
    : "Sign in to preview live schedule graph.";
  const earnedValueMetrics = ((hasLiveProjectData ? liveDashboard?.earnedValueMetrics : null) ?? {}) as Record<string, unknown>;
  const previewSpi = hasLiveProjectData
    ? toNumber(earnedValueMetrics.schedulePerformanceIndex ?? earnedValueMetrics.spi)
    : 0.94;
  const previewCpi = hasLiveProjectData
    ? toNumber(earnedValueMetrics.costPerformanceIndex ?? earnedValueMetrics.cpi)
    : 0.97;
  const previewPercentComplete =
    previewTasks.length > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              previewTasks.reduce((sum, task) => sum + toNumber((task as any).progressPercent), 0) /
                previewTasks.length,
            ),
          ),
        )
      : 0;
  const previewTimelineProgress = useMemo(() => {
    if (!previewProject) return 0;
    const startMs = new Date(previewProject.startDate as any).getTime();
    const endMs = new Date(previewProject.endDate as any).getTime();
    const now = Date.now();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return 0;
    const pct = ((now - startMs) / (endMs - startMs)) * 100;
    return Math.max(0, Math.min(100, Math.round(pct)));
  }, [previewProject?.startDate, previewProject?.endDate]);

  const portfolioPreview = useMemo(() => {
    const totalProjects = liveProjects.length;
    if (!totalProjects) {
      if (isUsingDemoPreview) {
        return {
          totalProjects: 1,
          activeProjects: 1,
          highRiskCount: 1,
          averageSPI: 0.94,
          averageCPI: 0.97,
          averageProgress: 41,
        };
      }
      return {
        totalProjects: 0,
        activeProjects: 0,
        highRiskCount: 0,
        averageSPI: 0,
        averageCPI: 0,
        averageProgress: 0,
      };
    }
    let spiTotal = 0;
    let cpiTotal = 0;
    let progressTotal = 0;
    let activeProjects = 0;
    let highRiskCount = 0;
    liveProjects.forEach((project) => {
      const stats = (project as any)?.stats ?? {};
      const spi = toNumber(stats.schedulePerformanceIndex);
      const cpi = toNumber(stats.costPerformanceIndex);
      const progress = toNumber(stats.businessDayProgress);
      spiTotal += spi || 0;
      cpiTotal += cpi || 0;
      progressTotal += progress || 0;
      const status = String((project as any)?.status ?? "").toLowerCase();
      if (status === "active") activeProjects += 1;
      if ((spi > 0 && spi < 0.9) || (cpi > 0 && cpi < 0.9)) highRiskCount += 1;
    });
    return {
      totalProjects,
      activeProjects,
      highRiskCount,
      averageSPI: spiTotal / totalProjects,
      averageCPI: cpiTotal / totalProjects,
      averageProgress: progressTotal / totalProjects,
    };
  }, [liveProjects, isUsingDemoPreview]);

  const heroSidebarItems: { id: HeroView; label: string; Icon: typeof Grid3X3 }[] = [
    { id: "dashboard", label: "Dashboard", Icon: Grid3X3 },
    { id: "schedule", label: "Schedule", Icon: CalendarClock },
    { id: "cost", label: "Cost & Budget", Icon: Banknote },
    { id: "risk", label: "Risk Level", Icon: ShieldAlert }
  ];

  const formatShortDate = (value: Date | string | null | undefined): string => {
    if (!value) return "N/A";
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "N/A";
    return date.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
  };

  const resolveScheduleStatus = (task: Task): "On Track" | "At Risk" | "Confirmed" | "Completed" => {
    const status = getTaskStatus(task, new Date());
    if (status === "at-risk") return "At Risk";
    if (status === "complete") return "Completed";
    if (status === "active") return "Confirmed";
    return "On Track";
  };

  const upcomingMilestones = useMemo(() => {
    return previewTasks
      .slice()
      .sort(
        (a, b) =>
          new Date((a as any).endDate).getTime() - new Date((b as any).endDate).getTime(),
      )
      .slice(0, 4)
      .map((task) => ({
        title: task.name,
        date: formatShortDate((task as any).endDate),
        owner: (task as any).contractor || (task as any).subcontractor || "Team",
        status: resolveScheduleStatus(task),
      }));
  }, [previewTasks]);

  const scheduleActivities = useMemo(() => {
    const colorScale = ["from-blue-500 to-blue-600", "from-indigo-500 to-indigo-600", "from-emerald-500 to-emerald-600"];
    return previewTasks.slice(0, 3).map((task, index) => {
      const start = new Date((task as any).startDate);
      const end = new Date((task as any).endDate);
      const now = Date.now();
      const startMs = Number.isFinite(start.getTime()) ? start.getTime() : now;
      const endMs = Number.isFinite(end.getTime()) ? end.getTime() : now;
      const duration = Math.max(1, endMs - startMs);
      const elapsedPct = Math.max(0, Math.min(100, Math.round(((now - startMs) / duration) * 100)));
      const progress = Math.max(0, Math.min(100, Math.round(toNumber((task as any).progressPercent))));
      const varianceDays = Math.round(((progress - elapsedPct) / 100) * (duration / (1000 * 60 * 60 * 24)));
      return {
        phase: task.name,
        start: formatShortDate((task as any).startDate),
        end: formatShortDate((task as any).endDate),
        pctComplete: progress,
        baselinePct: elapsedPct,
        variance: `${varianceDays >= 0 ? "+" : ""}${varianceDays} days`,
        float: `${Math.max(0, 5 - Math.abs(varianceDays))}d`,
        owner: (task as any).phase || "General",
        color: colorScale[index % colorScale.length],
      };
    });
  }, [previewTasks]);

  const milestoneStatusVariants: Record<string, string> = {
    "On Track": "bg-emerald-50 text-emerald-700 border border-emerald-100",
    "At Risk": "bg-amber-50 text-amber-700 border border-amber-100",
    Confirmed: "bg-blue-50 text-blue-700 border border-blue-100",
    Delayed: "bg-red-50 text-red-700 border border-red-100",
    Completed: "bg-slate-100 text-slate-700 border border-slate-200"
  };

  const budgetBreakdown = useMemo(() => {
    const grouped = new Map<string, { label: string; budget: number; actual: number }>();
    previewTasks.forEach((task) => {
      const label = (task as any).phase || "Other";
      const current = grouped.get(label) ?? { label, budget: 0, actual: 0 };
      current.budget += toNumber((task as any).estimatedCost) / 1_000_000;
      current.actual += toNumber((task as any).actualCost) / 1_000_000;
      grouped.set(label, current);
    });
    return Array.from(grouped.values()).slice(0, 4);
  }, [previewTasks]);

  const recentExpenses = useMemo(() => {
    return previewTasks
      .slice()
      .sort(
        (a, b) =>
          new Date((b as any).lastModifiedAt ?? (b as any).createdAt ?? (b as any).endDate).getTime() -
          new Date((a as any).lastModifiedAt ?? (a as any).createdAt ?? (a as any).endDate).getTime(),
      )
      .slice(0, 4)
      .map((task) => ({
        item: `${task.name} costs`,
        category: (task as any).phase || "General",
        amount: toNumber((task as any).actualCost),
        date: formatShortDate((task as any).lastModifiedAt ?? (task as any).endDate),
      }));
  }, [previewTasks]);

  const totalBudgetMillion = budgetBreakdown.reduce((sum, bucket) => sum + bucket.budget, 0);
  const totalActualMillion = budgetBreakdown.reduce((sum, bucket) => sum + bucket.actual, 0);
  const totalVarianceMillion = totalBudgetMillion - totalActualMillion;
  const burnRatePercent = (totalActualMillion / totalBudgetMillion) * 100;

  const riskMatrixRows = useMemo(() => {
    const critical = previewTasks.filter((t) => toNumber((t as any).progressPercent) < 25).length;
    const high = previewTasks.filter((t) => toNumber((t as any).progressPercent) >= 25 && toNumber((t as any).progressPercent) < 50).length;
    const moderate = previewTasks.filter((t) => toNumber((t as any).progressPercent) >= 50 && toNumber((t as any).progressPercent) < 75).length;
    const low = previewTasks.filter((t) => toNumber((t as any).progressPercent) >= 75).length;
    return [
      {
        probability: "High",
        cells: [
          { impact: "High", level: "critical", count: critical, label: "Critical" },
          { impact: "Medium", level: "high", count: high, label: "High" },
          { impact: "Low", level: "medium", count: moderate, label: "Moderate" },
        ],
      },
      {
        probability: "Medium",
        cells: [
          { impact: "High", level: "high", count: high, label: "High" },
          { impact: "Medium", level: "medium", count: moderate, label: "Moderate" },
          { impact: "Low", level: "low", count: low, label: "Low" },
        ],
      },
      {
        probability: "Low",
        cells: [
          { impact: "High", level: "medium", count: moderate, label: "Moderate" },
          { impact: "Medium", level: "low", count: low, label: "Low" },
          { impact: "Low", level: "low", count: Math.max(0, previewTasks.length - critical - high - moderate - low), label: "Observation" },
        ],
      },
    ];
  }, [previewTasks]);

  const riskRegister = useMemo(() => {
    return previewTasks
      .slice()
      .sort((a, b) => toNumber((a as any).progressPercent) - toNumber((b as any).progressPercent))
      .slice(0, 4)
      .map((task) => {
        const progress = toNumber((task as any).progressPercent);
        const severity = progress < 25 ? "High" : progress < 60 ? "Medium" : "Low";
        return {
          title: task.name,
          owner: (task as any).contractor || (task as any).subcontractor || "Project Team",
          severity,
          mitigation: progress < 50 ? "Increase cadence and unblock dependencies" : "Monitor weekly execution velocity",
          exposure: `${Math.max(0, 100 - Math.round(progress))}% remaining`,
        };
      });
  }, [previewTasks]);
  const riskSeverityBadges: Record<string, string> = {
    High: "bg-red-50 text-red-700 border border-red-100",
    Medium: "bg-amber-50 text-amber-700 border border-amber-100",
    Low: "bg-emerald-50 text-emerald-700 border border-emerald-100"
  };
  const riskMatrixBadgeVariants: Record<string, string> = {
    Critical: "bg-red-500/10 text-red-700 border border-red-200",
    High: "bg-red-50 text-red-700 border border-red-100",
    Moderate: "bg-amber-50 text-amber-700 border border-amber-100",
    Low: "bg-emerald-50 text-emerald-700 border border-emerald-100",
    Observation: "bg-slate-100 text-slate-600 border border-slate-200"
  };

  const formatMillions = (value: number) => `$${value.toFixed(1)}M`;
  const budgetChartMax = Math.max(...budgetBreakdown.map((item) => Math.max(item.budget, item.actual)));
  const currencyFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const riskLevelStyles: Record<string, string> = {
    critical: "bg-red-50 border-red-200",
    high: "bg-red-50 border-red-100",
    medium: "bg-amber-50 border-amber-100",
    low: "bg-emerald-50 border-emerald-100",
    observation: "bg-slate-50 border-slate-200"
  };

  const viewTransitionVariants = {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.25, ease: "easeOut" } },
    exit: { opacity: 0, y: -12, transition: { duration: 0.2, ease: "easeIn" } }
  };

  const renderActiveView = () => {
    const milestoneBadgeVariants: Record<string, string> = {
      "On Track": "bg-emerald-50 text-emerald-700 border border-emerald-100",
      "At Risk": "bg-amber-50 text-amber-700 border border-amber-100",
      Confirmed: "bg-blue-50 text-blue-700 border border-blue-100"
    };

    switch (activeView) {
      case "schedule":
        if (!hasLivePreview) {
          return (
            <Card className="flex-1 border-dashed">
              <CardContent className="h-full flex items-center justify-center text-center text-sm text-slate-500">
                Sign in and create a project to view live schedule KPIs and timeline charts.
              </CardContent>
            </Card>
          );
        }
        return (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
            <Card className="lg:col-span-2 flex flex-col">
              <CardHeader className="space-y-4 pb-4">
                <div className="flex items-start justify-between gap-6">
                  <div>
                    <CardTitle>Integrated Timeline</CardTitle>
                    <CardDescription>Baseline vs actual progress across critical packages</CardDescription>
                  </div>
                  <Badge className="bg-blue-50 text-blue-700 border border-blue-100">Schedule Sync</Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "SPI", value: previewSpi.toFixed(2), delta: "Live index", tone: "text-emerald-600" },
                    {
                      label: "Critical Path",
                      value: `${Math.max(1, Math.ceil(previewTasks.length / 3))} wk`,
                      delta: `${Math.max(0, Math.round(previewTimelineProgress - previewPercentComplete))} wk drift`,
                      tone: "text-slate-500",
                    },
                    { label: "Milestones", value: `${upcomingMilestones.length}`, delta: "Next checkpoints", tone: "text-slate-500" },
                    {
                      label: "Activities Active",
                      value: `${previewTasks.length}`,
                      delta: `${previewPercentComplete}% avg complete`,
                      tone: "text-blue-600",
                    }
                  ].map((metric) => (
                    <div key={metric.label} className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{metric.label}</p>
                      <p className="text-2xl font-heading text-slate-900">{metric.value}</p>
                      <p className={`text-xs font-medium ${metric.tone}`}>{metric.delta}</p>
                    </div>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {scheduleActivities.map((activity) => (
                  <div key={activity.phase} className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{activity.phase}</p>
                        <p className="text-xs text-slate-500">{activity.start} – {activity.end}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-base text-slate-900">{activity.pctComplete}%</p>
                        <p className="text-xs text-slate-500">{activity.owner}</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="h-2 rounded-full bg-slate-200/80">
                        <div
                          className="h-full rounded-full bg-slate-400/60"
                          style={{ width: `${Math.min(activity.baselinePct, 100)}%` }}
                        />
                      </div>
                      <div className="h-3 rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${activity.color}`}
                          style={{ width: `${Math.min(activity.pctComplete, 100)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <span>Baseline {activity.baselinePct}%</span>
                        <span>Actual {activity.pctComplete}%</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                      <span>Variance {activity.variance}</span>
                      <span>Float {activity.float}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Upcoming Milestones</CardTitle>
                    <CardDescription>Next 60 days readiness</CardDescription>
                  </div>
                  <CalendarClock className="h-5 w-5 text-slate-400" />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {upcomingMilestones.map((milestone) => (
                  <div key={milestone.title} className="rounded-2xl border border-slate-100 p-4 hover:border-blue-100 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{milestone.title}</p>
                        <p className="text-xs text-slate-500 mt-1">Owner: {milestone.owner}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-mono text-slate-900">{milestone.date}</p>
                        <Badge className={`mt-2 ${milestoneStatusVariants[milestone.status] ?? "bg-slate-100 text-slate-600"}`}>
                          {milestone.status}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        );
      case "cost":
        if (!hasLivePreview) {
          return (
            <Card className="flex-1 border-dashed">
              <CardContent className="h-full flex items-center justify-center text-center text-sm text-slate-500">
                Sign in and add activity costs to unlock live budget and cash-flow graphs.
              </CardContent>
            </Card>
          );
        }
        return (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 flex-1 min-h-0">
            <Card className="xl:col-span-2 flex flex-col">
              <CardHeader className="space-y-4 pb-4">
                <div className="flex items-start justify-between gap-6">
                  <div>
                    <CardTitle>Budget vs Actual</CardTitle>
                    <CardDescription>Variance by major cost group</CardDescription>
                  </div>
                  <Badge className={`border border-slate-200 ${totalVarianceMillion >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                    {totalVarianceMillion >= 0 ? "+" : "-"}{formatMillions(Math.abs(totalVarianceMillion))} variance
                  </Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "Total Budget", value: formatMillions(totalBudgetMillion) },
                    { label: "Actual Spend", value: formatMillions(totalActualMillion) },
                    { label: "Burn Rate", value: `${burnRatePercent.toFixed(0)}%` },
                    { label: "Open Commitments", value: formatMillions(Math.max(totalBudgetMillion - totalActualMillion, 0)) }
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{item.label}</p>
                      <p className="text-xl font-heading text-slate-900">{item.value}</p>
                    </div>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center gap-6 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-blue-500" />
                    Budget
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Actual Spend
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Variance
                  </div>
                </div>
                <div className="space-y-6">
                  {budgetBreakdown.map((bucket) => {
                    const budgetWidth = (bucket.budget / budgetChartMax) * 100;
                    const actualWidth = (bucket.actual / budgetChartMax) * 100;
                    const variance = bucket.actual - bucket.budget;
                    const varianceLabel = `${variance >= 0 ? "+" : "-"}${formatMillions(Math.abs(variance))}`;
                    return (
                      <div key={bucket.label} className="space-y-3">
                        <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                          <span>{bucket.label}</span>
                          <span className={`text-xs font-mono ${variance > 0 ? "text-red-600" : "text-emerald-600"}`}>
                            {variance > 0 ? "Over" : "Under"} plan {varianceLabel}
                          </span>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-slate-500">
                            <span className="w-20">Budget</span>
                            <div className="flex-1 h-3 rounded-full bg-blue-50 overflow-hidden">
                              <div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(budgetWidth, 100)}%` }} />
                            </div>
                            <span className="font-mono text-slate-600">{formatMillions(bucket.budget)}</span>
                          </div>
                          <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-slate-500">
                            <span className="w-20">Actual</span>
                            <div className="flex-1 h-3 rounded-full bg-emerald-50 overflow-hidden">
                              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(actualWidth, 100)}%` }} />
                            </div>
                            <span className="font-mono text-slate-600">{formatMillions(bucket.actual)}</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                          <span>Share {(bucket.actual / totalActualMillion * 100).toFixed(0)}% of spend</span>
                          <span>Forecast {(bucket.actual / bucket.budget * 100).toFixed(0)}% burn</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="flex flex-col overflow-hidden">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Recent Expenses</CardTitle>
                    <CardDescription>Auto-synced draw ledger</CardDescription>
                  </div>
                  <Banknote className="h-5 w-5 text-slate-400" />
                </div>
              </CardHeader>
              <CardContent className="p-0 overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Category</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentExpenses.map((expense) => (
                      <TableRow key={expense.item} className="text-sm">
                        <TableCell className="font-medium text-slate-900">{expense.item}</TableCell>
                        <TableCell className="text-right font-mono text-slate-900">{currencyFormatter.format(expense.amount)}</TableCell>
                        <TableCell className="text-slate-500">{expense.date}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 text-[11px]">
                            {expense.category}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
              <div className="p-5 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Draw #14 closes Friday</p>
                  <p className="text-xs text-slate-500">4 invoices pending approval</p>
                </div>
                <Button variant="outline" size="sm" className="text-xs">Open Ledger</Button>
              </div>
            </Card>
          </div>
        );
      case "risk":
        if (!hasLivePreview) {
          return (
            <Card className="flex-1 border-dashed">
              <CardContent className="h-full flex items-center justify-center text-center text-sm text-slate-500">
                Sign in and update project activity status to view live risk matrix insights.
              </CardContent>
            </Card>
          );
        }
        return (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
            <Card className="lg:col-span-2 flex flex-col">
              <CardHeader className="space-y-4 pb-4">
                <div className="flex items-start justify-between gap-6">
                  <div>
                    <CardTitle>Risk Matrix</CardTitle>
                    <CardDescription>Probability vs impact with live counts</CardDescription>
                  </div>
                  <ShieldAlert className="h-5 w-5 text-slate-400" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    {
                      label: "Critical Risks",
                      value: `${riskRegister.filter((risk) => risk.severity === "High").length}`,
                    },
                    {
                      label: "High Exposure",
                      value: formatMillions(
                        riskRegister.filter((risk) => risk.severity === "High").length * 0.25,
                      ),
                    },
                    {
                      label: "Issues Closed",
                      value: `${previewTasks.filter((task) => toNumber((task as any).progressPercent) >= 100).length}`,
                    },
                    { label: "Watch List", value: `${riskRegister.length}` }
                  ].map((metric) => (
                    <div key={metric.label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{metric.label}</p>
                      <p className="text-xl font-heading text-slate-900">{metric.value}</p>
                    </div>
                  ))}
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-4 gap-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Prob / Impact</div>
                  {["High", "Medium", "Low"].map((impact) => (
                    <div key={impact} className="text-xs font-semibold text-center text-slate-500 uppercase tracking-wide">
                      {impact}
                    </div>
                  ))}
                  {riskMatrixRows.map((row) => (
                    <Fragment key={row.probability}>
                      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{row.probability}</div>
                      {row.cells.map((cell) => (
                        <div
                          key={`${row.probability}-${cell.impact}`}
                          className={`rounded-2xl border px-3 py-4 flex flex-col items-center justify-center gap-2 bg-white shadow-sm ${riskLevelStyles[cell.level] ?? "bg-slate-50 text-slate-600 border-slate-200"}`}
                        >
                          <span className="text-2xl font-bold text-slate-900">{cell.count}</span>
                          <Badge className={`text-[10px] font-semibold tracking-wide px-2 py-0 ${riskMatrixBadgeVariants[cell.label] ?? "bg-slate-100 text-slate-600 border border-slate-200"}`}>
                            {cell.label}
                          </Badge>
                          <span className="text-[11px] uppercase tracking-wide text-slate-500">{cell.impact}</span>
                        </div>
                      ))}
                    </Fragment>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col space-y-4 overflow-hidden">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900">Risk Register</h3>
                  <p className="text-sm text-slate-500">Top monitored items</p>
                </div>
                <Button variant="outline" size="sm" className="text-xs">Export CSV</Button>
              </div>
              <div className="space-y-4 overflow-auto pr-1">
                {riskRegister.map((risk) => (
                  <Card key={risk.title} className="border border-slate-100 shadow-sm">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-base leading-tight">{risk.title}</CardTitle>
                        <Badge className={`${riskSeverityBadges[risk.severity] ?? "bg-slate-100 text-slate-600 border border-slate-200"} text-[11px]`}>
                          {risk.severity}
                        </Badge>
                      </div>
                      <CardDescription>Owner: {risk.owner}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm text-slate-600">
                      <div className="flex items-center justify-between text-xs uppercase tracking-wide text-slate-500">
                        <span>Mitigation</span>
                        <span className="font-mono text-slate-900">{risk.exposure}</span>
                      </div>
                      <p>{risk.mitigation}</p>
                      <div className="flex items-center justify-between text-xs uppercase tracking-wide text-slate-500">
                        <span>Status</span>
                        <Badge variant="outline" className="bg-slate-50 text-slate-600 border-slate-200 text-[11px]">Monitoring</Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        );
      default:
        return (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Activity className="h-4 w-4" /></div>
                  <span className="text-xs font-medium px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full">
                    {isUsingDemoPreview ? "Preview" : "Live"}
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 font-mono">{previewSpi.toFixed(2)}</div>
                <div className="text-xs text-slate-500 font-medium mt-1">SPI {previewSpi.toFixed(2)} - slightly behind schedule</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600"><Banknote className="h-4 w-4" /></div>
                  <span className="text-xs font-medium px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full">
                    {isUsingDemoPreview ? "Preview" : "Live"}
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 font-mono">{previewCpi.toFixed(2)}</div>
                <div className="text-xs text-slate-500 font-medium mt-1">Cost Efficiency {previewCpi.toFixed(2)} - slightly over budget</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <div className="p-2 bg-amber-50 rounded-lg text-amber-600"><AlertTriangle className="h-4 w-4" /></div>
                  <span className="text-xs font-medium px-2 py-0.5 bg-red-100 text-red-700 rounded-full">
                    {portfolioPreview.highRiskCount > 0 ? "Attention" : "Stable"}
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 font-mono">{portfolioPreview.highRiskCount} High</div>
                <div className="text-xs text-slate-500 font-medium uppercase tracking-wide mt-1">Active Risks</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <div className="p-2 bg-purple-50 rounded-lg text-purple-600"><Layers className="h-4 w-4" /></div>
                  <span className="text-xs font-medium px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                    {isUsingDemoPreview ? "Preview" : "Live"}
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-900 font-mono">{previewPercentComplete}%</div>
                <div className="text-xs text-slate-500 font-medium uppercase tracking-wide mt-1">Completion</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-bold text-slate-900">Earned Value Analysis</h3>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="h-8 text-xs">Q1</Button>
                    <Button size="sm" variant="outline" className="h-8 text-xs bg-slate-50">Q2</Button>
                    <Button size="sm" variant="outline" className="h-8 text-xs">Q3</Button>
                  </div>
                </div>
                <div className="flex-1 w-full min-h-[200px]">
                  {hasLivePreview ? (
                    <EarnedValueDashboardStatic tasks={previewTasks} />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-sm text-slate-500">
                      Sign in to preview live earned value data.
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-slate-900">Critical Items</h3>
                  <MoreHorizontal className="h-4 w-4 text-slate-400" />
                </div>
                <div className="space-y-3 overflow-hidden">
                  {hasLivePreview ? (
                    previewTasks.slice(0, 4).map((task) => {
                      const progress = Math.max(
                        0,
                        Math.min(100, Math.round(toNumber((task as any).progressPercent))),
                      );
                      const badgeColor =
                        progress < 35 ? "bg-red-500" : progress < 70 ? "bg-amber-500" : "bg-blue-500";
                      return (
                        <div key={task.id} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer">
                          <div className={`h-2 w-2 rounded-full ${badgeColor}`}></div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">{task.name}</div>
                            <div className="text-xs text-slate-500">{progress}% complete</div>
                          </div>
                          <div className="text-xs font-mono font-bold text-slate-700">SPI {previewSpi.toFixed(2)}</div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-sm text-slate-500 p-2">
                      {isLoggedIn
                        ? "Live critical items appear after project tasks are available."
                        : "Live critical items appear after sign in."}
                    </div>
                  )}
                </div>
                <Button variant="outline" className="w-full mt-auto text-xs">View Full Schedule</Button>
              </div>
            </div>
          </>
        );
    }
  };

  const exampleItems = [
    {
      Icon: LineChart,
      iconBg: "from-blue-50 to-blue-100 ring-blue-200",
      iconColor: "text-blue-600",
      title: "Earned Value Core",
      subtitle: "Know If You Are On Track",
      description:
        "Plain-language earned value context: SPI under 1.0 means behind schedule, CPI under 1.0 means over budget.",
      live: (
        <div className="w-full h-full">
          {hasLivePreview ? (
            <EarnedValueDashboardStatic tasks={previewTasks} />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-sm text-slate-500">
              {kpiPreviewMessage}
            </div>
          )}
        </div>
      )
    },
    {
      Icon: CalendarClock,
      iconBg: "from-emerald-50 to-emerald-100 ring-emerald-200",
      iconColor: "text-emerald-600",
      title: "Critical Path Screenshot",
      subtitle: "Real CPM View",
      description: "A real product view of schedule logic, activity timing, and dependency impact.",
      live: (
        <div className="w-full h-full">
          {hasLivePreview ? (
            <GanttPreview tasks={previewTasks} />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-sm text-slate-500">
              {schedulePreviewMessage}
            </div>
          )}
        </div>
      )
    },
    {
      Icon: Grid3X3,
      iconBg: "from-amber-50 to-amber-100 ring-amber-200",
      iconColor: "text-amber-600",
      title: "Portfolio Snapshot",
      subtitle: "Scales From One To Many",
      description:
        "Scales from one project to your entire portfolio. This demo currently shows a single project sample.",
      live: (
        <div className="w-full h-full overflow-hidden">
          <PortfolioTeaser
            totalProjects={portfolioPreview.totalProjects}
            activeProjects={portfolioPreview.activeProjects}
            highRiskCount={portfolioPreview.highRiskCount}
            averageSPI={portfolioPreview.averageSPI}
            averageCPI={portfolioPreview.averageCPI}
            averageProgress={portfolioPreview.averageProgress}
          />
        </div>
      )
    },
    {
      Icon: ShieldAlert,
      iconBg: "from-red-50 to-red-100 ring-red-200",
      iconColor: "text-red-600",
      title: "Risk Tracking View",
      subtitle: "Schedule & Budget Alerts",
      description: "Alerts focused on practical schedule variance and budget overrun signals.",
      live: (
        <div className="w-full h-full overflow-auto">
          <PerformanceAlertSystem
            spi={0.92}
            cpi={0.96}
            percentComplete={42}
            timelineProgress={55}
            projectName="Sample Project"
          />
        </div>
      )
    },
    {
      Icon: Layers,
      iconBg: "from-purple-50 to-purple-100 ring-purple-200",
      iconColor: "text-purple-600",
      title: "Executive Summary",
      subtitle: "Status At A Glance",
      description: "Quick status context to support stakeholder updates without building manual reports.",
      live: (
        <div className="w-full h-full overflow-hidden">
          <ExecutiveMetricsGrid
            metrics={{
              scheduleEfficiency: {
                value: previewSpi,
                label: `SPI ${previewSpi.toFixed(2)}`,
                trend: previewSpi >= 1 ? "up" : "down",
              },
              costEfficiency: {
                value: previewCpi,
                label: `CPI ${previewCpi.toFixed(2)}`,
                trend: previewCpi >= 1 ? "up" : "down",
              },
              projectedDelay: Math.max(0, Math.round(previewTimelineProgress - previewPercentComplete)),
              budgetVariance: Number(((previewCpi - 1) * 100).toFixed(1)),
              riskLevel: previewSpi < 0.9 || previewCpi < 0.9 ? "High" : previewSpi < 1 || previewCpi < 1 ? "Medium" : "Low",
              performanceScore: Math.max(0, Math.min(100, Math.round(((previewSpi + previewCpi) / 2) * 100))),
            }}
          />
        </div>
      )
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      {/* Clean Enterprise Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div 
          className="absolute inset-0 bg-grid-pattern opacity-[0.6]" 
          style={{
            backgroundPosition: `${mousePosition.x}px ${mousePosition.y}px`,
            transition: 'background-position 0.1s ease-out'
          }}
        />
        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-gradient-to-bl from-blue-50/50 to-transparent rounded-full blur-3xl opacity-60" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-gradient-to-tr from-slate-100/80 to-transparent rounded-full blur-3xl opacity-60" />
      </div>

      <div className="relative z-10">
        <HomeNavigation />
        
        {/* Hero Section */}
        <section className="pt-40 pb-32 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
          <div className="max-w-7xl mx-auto text-center">
            <div className="mb-12 animate-fade-in-up">
              <h1 className="text-6xl sm:text-7xl lg:text-8xl font-heading font-extrabold text-slate-900 mb-8 leading-[1.1] tracking-tight">
                Free CPM Scheduling<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">
                  & Earned Value Analytics
                </span>
              </h1>
              
              <p className="text-xl sm:text-2xl text-slate-600 mb-12 max-w-3xl mx-auto font-light leading-relaxed">
                The scheduling and budget forecasting that used to require enterprise software.
                Free, in your browser. Built for construction PMs.
              </p>
              <div className="flex flex-col sm:flex-row gap-5 justify-center items-center">
                <Link href="/dashboard">
                  <Button size="lg" className="h-16 px-10 text-lg font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-full shadow-xl shadow-slate-200 transition-all duration-300 hover:scale-105 hover:-translate-y-1 cursor-pointer">
                    <Zap className={`mr-2 h-5 w-5 fill-current ${HOME_ICON_CLASS}`} />
                    Enter Dashboard
                  </Button>
                </Link>
              </div>
            </div>

            {/* High-Fidelity Dashboard Mockup */}
            <div className="mt-16 relative max-w-6xl mx-auto animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
              <div className="relative rounded-xl bg-slate-900 border border-slate-800 p-1.5 shadow-2xl shadow-slate-400/50 ring-1 ring-slate-900/5">
                {/* Browser Chrome / Header */}
                <div className="h-full w-full bg-slate-50 rounded-lg overflow-hidden flex flex-col min-h-[600px]">
                    {/* App Header */}
                    <div className="h-14 border-b border-slate-200 bg-white flex items-center justify-between px-4 flex-shrink-0">
                        <div className="flex items-center gap-4">
                             <div className="flex items-center gap-2">
                                <div className="h-8 w-8 bg-white border border-slate-100 rounded-md flex items-center justify-center">
                                    <NivelLogo className="h-5 w-5" />
                                </div>
                                <span className="font-bold text-slate-900">Nivel</span>
                             </div>
                             <div className="h-6 w-px bg-slate-200 mx-2"></div>
                             <div className="flex items-center gap-2 text-slate-500 text-sm">
                                <span className="font-medium text-slate-900">Harbor Point Tower</span>
                                <ChevronDown className={`h-4 w-4 ${HOME_ICON_CLASS}`} />
                             </div>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="relative hidden sm:block">
                                <Search className={`h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 ${HOME_ICON_CLASS}`} />
                                <input type="text" placeholder="Search activities..." className="pl-9 pr-4 py-1.5 text-sm bg-slate-100 border-none rounded-full w-64 text-slate-600 focus:ring-2 focus:ring-blue-500/20 outline-none" />
                            </div>
                            <Button variant="ghost" size="icon" className="text-slate-500"><Bell className={`h-5 w-5 ${HOME_ICON_CLASS}`} /></Button>
                            <div className="h-8 w-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-xs">{userInitials}</div>
                        </div>
                    </div>

                    <div className="flex flex-1 overflow-hidden">
                        {/* Sidebar */}
                        <div className="w-16 sm:w-64 border-r border-slate-200 bg-white flex-shrink-0 hidden md:flex flex-col">
                            <div className="p-4 space-y-1">
                                {heroSidebarItems.map(({ id, label, Icon }) => {
                                    const isActive = activeView === id;
                                    return (
                                        <button
                                            key={id}
                                            type="button"
                                            onClick={() => setActiveView(id)}
                                            aria-pressed={isActive}
                                            aria-current={isActive ? "page" : undefined}
                                            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg font-medium text-sm transition-all duration-150 border ${isActive ? "bg-blue-50 text-blue-700 border-blue-100 shadow-sm" : "text-slate-600 border-transparent hover:bg-slate-50"}`}
                                        >
                                            <Icon className={`h-4 w-4 ${HOME_ICON_CLASS} ${isActive ? "text-blue-600" : "text-slate-400"}`} />
                                            <span className="truncate">{label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="mt-auto p-4 border-t border-slate-100">
                                <div className="bg-slate-900 rounded-xl p-4 text-white relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-2 opacity-10"><Zap className={`h-12 w-12 ${HOME_ICON_CLASS}`} /></div>
                                    <div className="text-xs font-medium text-slate-400 mb-1">Insights</div>
                                    <div className="text-sm font-semibold mb-3">3 New risks detected</div>
                                    <Button size="sm" variant="secondary" className="w-full text-xs h-8 bg-white text-slate-900 hover:bg-slate-100 border-none">Review</Button>
                                </div>
                            </div>
                        </div>

                        {/* Main Content */}
                        <div className="flex-1 bg-slate-50/50 p-6 overflow-hidden flex flex-col">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={activeView}
                                    initial="initial"
                                    animate="animate"
                                    exit="exit"
                                    variants={viewTransitionVariants}
                                    className="flex-1 flex flex-col min-h-0"
                                >
                                    {renderActiveView()}
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid - Professional / Integrated */}
        <section className="py-32 px-4 sm:px-6 lg:px-8 bg-transparent border-t border-slate-100">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-24">
              <h2 className="text-3xl sm:text-4xl font-heading font-bold text-slate-900 mb-6">
                What Nivel Does
              </h2>
              <p className="text-xl text-slate-600 max-w-3xl mx-auto font-light">
                Everything you need to track schedule and budget performance on construction projects.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {features.map((feature, index) => (
                <Card key={index} className="bg-white/90 backdrop-blur-sm border-slate-100 shadow-sm hover:shadow-hover hover:border-blue-100 transition-all duration-300 group rounded-2xl">
                  <CardHeader>
                    <div className="h-14 w-14 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-blue-50 group-hover:border-blue-100 transition-all duration-300">
                      {feature.icon}
                    </div>
                    <CardTitle className="text-xl font-heading font-bold text-slate-900">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-base text-slate-600 leading-relaxed font-medium">
                      {feature.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Bento Grid - Platform Intelligence */}
        <section className="py-32 px-4 sm:px-6 lg:px-8 bg-slate-50/50 border-t border-slate-200/60">
          <div className="max-w-7xl mx-auto">
            <div className="mb-20">
              <h2 className="text-4xl sm:text-5xl font-heading font-bold text-slate-900 mb-6">
                See It In Action
              </h2>
              <p className="text-xl text-slate-600 max-w-2xl font-light">
                Real product views from scheduling, earned value, and budget workflows.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {exampleItems.map((item, idx) => (
                <div key={idx} className={`group relative rounded-3xl bg-white border border-slate-200 overflow-hidden hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-500 ${idx === 2 ? 'lg:col-span-2' : ''}`}>
                  <div className="absolute inset-0 bg-gradient-to-br from-slate-50 to-white opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  
                  <div className="p-8 sm:p-10 relative z-10 h-full flex flex-col">
                    <div className="flex items-center gap-5 mb-8">
                      <div className={`p-3.5 rounded-xl bg-gradient-to-br ${item.iconBg} ring-1 ring-inset ring-black/5 shadow-sm`}>
                        <item.Icon className={`h-7 w-7 ${item.iconColor}`} />
                      </div>
                      <div>
                        <h3 className="text-2xl font-heading font-bold text-slate-900">{item.title}</h3>
                        <p className="text-sm font-bold text-slate-400 uppercase tracking-wider mt-1">{item.subtitle}</p>
                      </div>
                    </div>
                    
                    <p className="text-lg text-slate-600 mb-10 max-w-xl leading-relaxed">
                      {item.description}
                    </p>

                    <div className="mt-auto rounded-xl border border-slate-100 bg-slate-50/50 overflow-hidden shadow-inner">
                      <div className="h-[320px] w-full p-6">
                        {item.live}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-24 px-4 sm:px-6 lg:px-8 bg-transparent border-t border-slate-100">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-3xl mb-12">
              <Badge className="mb-4 bg-white/85 text-blue-700 border border-blue-100 px-3 py-1 backdrop-blur-sm">Built for practical project control</Badge>
              <h2 className="text-3xl sm:text-4xl font-heading font-bold text-slate-900 mb-4">
                Who Is This For
              </h2>
              <p className="text-lg text-slate-600">
                Built for teams and individuals who need practical schedule and budget control.
              </p>
            </div>

            <div className="border border-slate-200 bg-white/90 backdrop-blur-sm shadow-sm">
              <div className="grid grid-cols-12 border-b border-blue-100 bg-gradient-to-r from-blue-50/90 via-indigo-50/80 to-slate-50/90 px-6 py-3 text-xs font-semibold uppercase tracking-wide">
                <div className="col-span-2 sm:col-span-1 text-blue-700">Profile</div>
                <div className="col-span-10 sm:col-span-11 text-indigo-700">Best fit</div>
              </div>

              <div className="grid grid-cols-12 items-start gap-4 border-b border-slate-100 px-6 py-5">
                <div className="col-span-2 sm:col-span-1 text-sm font-mono text-slate-400">01</div>
                <div className="col-span-10 sm:col-span-11">
                  <p className="text-sm font-semibold text-slate-900 mb-1">Project managers</p>
                  <p className="text-slate-600">For PMs who need more than Excel can give them.</p>
                </div>
              </div>

              <div className="grid grid-cols-12 items-start gap-4 border-b border-slate-100 px-6 py-5">
                <div className="col-span-2 sm:col-span-1 text-sm font-mono text-slate-400">02</div>
                <div className="col-span-10 sm:col-span-11">
                  <p className="text-sm font-semibold text-slate-900 mb-1">Education and skill building</p>
                  <p className="text-slate-600">For PMP candidates who want to practice with real tools.</p>
                </div>
              </div>

              <div className="grid grid-cols-12 items-start gap-4 px-6 py-5">
                <div className="col-span-2 sm:col-span-1 text-sm font-mono text-slate-400">03</div>
                <div className="col-span-10 sm:col-span-11">
                  <p className="text-sm font-semibold text-slate-900 mb-1">Outcome-focused teams</p>
                  <p className="text-slate-600">For anyone who wants to know if their project is on budget and on schedule.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-32 px-4 sm:px-6 lg:px-8 relative overflow-hidden bg-transparent">
          <div className="absolute inset-0 bg-slate-900" />
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80')] opacity-10 bg-cover bg-center mix-blend-overlay" />
          
          <div className="max-w-5xl mx-auto text-center relative z-10">
            <h2 className="text-5xl sm:text-6xl font-heading font-bold text-white mb-8 leading-tight">
              Stop Guessing.<br /><span className="text-blue-400">Plan With Clarity.</span>
            </h2>
            <p className="text-xl text-slate-300 mb-12 max-w-2xl mx-auto leading-relaxed font-light">
              Move beyond spreadsheets. Track your schedule and budget in one place.
            </p>
            <div className="flex flex-col sm:flex-row gap-6 justify-center">
              <Link href="/dashboard">
                <Button size="lg" className="h-16 px-12 text-lg font-bold bg-white text-slate-900 hover:bg-blue-50 border-none rounded-full cursor-pointer shadow-2xl transition-transform hover:-translate-y-1">
                  Enter Dashboard
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
            </div>
            <p className="mt-5 text-sm text-slate-300 font-medium">
              Free - no signup required to explore
            </p>
          </div>
        </section>

        {/* Footer is provided by the LegalFooter component in the app shell (App.tsx) */}
      </div>
    </div>
  );
}
