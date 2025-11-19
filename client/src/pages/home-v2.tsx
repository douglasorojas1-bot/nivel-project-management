import { Link } from "wouter";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import HomeNavigation from "@/components/home-v2/home-navigation";
import type { Task, Project } from "@shared/schema";
import { EarnedValueDashboardStatic } from "@/components/home-v2/earned-value-dashboard-static";
import { GanttPreview } from "@/components/home-v2/gantt-preview";
import { PortfolioTeaser } from "@/components/home-v2/portfolio-teaser";
import { PerformanceAlertSystem } from "@/components/home-v2/performance-alert-system";
import { ExecutiveMetricsGrid } from "@/components/home-v2/executive-metrics-card";
import { 
  LineChart,
  Sparkles,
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

// Custom Nivel Logo Component - Three Bars (Growth/Levels)
// Used in Footer
const NivelLogo = ({ className = "h-6 w-6" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    {/* Bar 1: Foundation - Light/Grey */}
    <rect x="3" y="12" width="5" height="9" rx="1.5" className="fill-slate-400/80" />
    {/* Bar 2: Structure - Primary Blue */}
    <rect x="9.5" y="8" width="5" height="13" rx="1.5" className="fill-blue-500" />
    {/* Bar 3: Executive - Dark Navy */}
    <rect x="16" y="3" width="5" height="18" rx="1.5" className="fill-slate-900" />
  </svg>
);

export default function HomeV2() {
  useEffect(() => {
    document.title = "Nivel - Enterprise Intelligence at Every Level";
  }, []);

  const features = [
    {
      icon: <LineChart className="h-6 w-6 text-blue-600" />,
      title: "Predictive EVM",
      description: "Real-time PV, EV, AC tracking with AI-driven performance forecasting.",
      category: "Analytics"
    },
    {
      icon: <CalendarClock className="h-6 w-6 text-emerald-600" />,
      title: "Critical Path AI",
      description: "Automated CPM analysis that identifies bottlenecks before they happen.",
      category: "Scheduling"
    },
    {
      icon: <Banknote className="h-6 w-6 text-amber-600" />,
      title: "Smart Cash Flow",
      description: "Live budget variance monitoring with automated cost-to-complete projections.",
      category: "Financial"
    },
    {
      icon: <Grid3X3 className="h-6 w-6 text-purple-600" />,
      title: "Portfolio Command",
      description: "Executive health indicators and risk aggregation across your entire portfolio.",
      category: "Portfolio"
    },
    {
      icon: <ShieldAlert className="h-6 w-6 text-red-600" />,
      title: "Risk Radar",
      description: "Proactive risk identification using historical performance data patterns.",
      category: "Risk"
    },
    {
      icon: <Cpu className="h-6 w-6 text-cyan-600" />,
      title: "Neural Insights",
      description: "Machine learning models that detect schedule slippage anomalies.",
      category: "In Development"
    }
  ];

  // Demo data...
  // Casting to partial Task/Project where necessary to avoid cluttering with all DB fields
  const demoTasks: Task[] = [
    {
      id: 1,
      projectId: 1,
      name: "Permits & Approvals",
      description: "City permitting and environmental approvals",
      startDate: new Date("2025-01-05"),
      endDate: new Date("2025-02-02"),
      baselineStartDate: new Date("2025-01-01"),
      baselineEndDate: new Date("2025-01-28"),
      estimatedCost: "120000",
      actualCost: "110000",
      progressPercent: 85,
      status: "active",
      dependencies: "",
      createdAt: new Date(),
      phase: "Planning",
      statusOverride: null,
      contractor: null,
      subcontractor: null,
      lastModifiedBy: null,
      lastModifiedAt: null
    },
    {
      id: 2,
      projectId: 1,
      name: "Foundation",
      description: "Excavation and concrete pour",
      startDate: new Date("2025-02-03"),
      endDate: new Date("2025-03-05"),
      baselineStartDate: new Date("2025-01-29"),
      baselineEndDate: new Date("2025-02-28"),
      estimatedCost: "350000",
      actualCost: "390000",
      progressPercent: 60,
      status: "at-risk",
      dependencies: "1",
      createdAt: new Date(),
      phase: "Structural",
      statusOverride: null,
      contractor: null,
      subcontractor: null,
      lastModifiedBy: null,
      lastModifiedAt: null
    },
    {
      id: 3,
      projectId: 1,
      name: "Framing",
      description: "Structural framing and sheathing",
      startDate: new Date("2025-03-06"),
      endDate: new Date("2025-04-15"),
      baselineStartDate: new Date("2025-03-01"),
      baselineEndDate: new Date("2025-04-01"),
      estimatedCost: "480000",
      actualCost: "420000",
      progressPercent: 30,
      status: "scheduled",
      dependencies: "2",
      createdAt: new Date(),
      phase: "Structural",
      statusOverride: null,
      contractor: null,
      subcontractor: null,
      lastModifiedBy: null,
      lastModifiedAt: null
    },
    {
      id: 4,
      projectId: 1,
      name: "Electrical Rough‑in",
      description: "Main feeds and distribution",
      startDate: new Date("2025-04-10"),
      endDate: new Date("2025-05-05"),
      baselineStartDate: new Date("2025-04-05"),
      baselineEndDate: new Date("2025-04-30"),
      estimatedCost: "180000",
      actualCost: "60000",
      progressPercent: 10,
      status: "scheduled",
      dependencies: "3",
      createdAt: new Date(),
      phase: "MEP",
      statusOverride: null,
      contractor: null,
      subcontractor: null,
      lastModifiedBy: null,
      lastModifiedAt: null
    }
  ];

  const demoProject: Project = {
    id: 1,
    name: "Harbor Point Tower – Phase 1",
    description: "New construction of 6‑story mixed‑use building",
    location: "San Francisco, CA",
    startDate: new Date("2025-01-01"),
    endDate: new Date("2026-01-31"),
    totalBudget: "20000000",
    createdAt: new Date()
  };

  const exampleItems = [
    {
      Icon: LineChart,
      iconBg: "from-blue-50 to-blue-100 ring-blue-200",
      iconColor: "text-blue-600",
      title: "Earned Value Core",
      subtitle: "Real-time Performance Indices",
      description: "Track SPI and CPI in real-time with predictive variance analysis.",
      live: <div className="w-full h-full"><EarnedValueDashboardStatic tasks={demoTasks} /></div>
    },
    {
      Icon: CalendarClock,
      iconBg: "from-emerald-50 to-emerald-100 ring-emerald-200",
      iconColor: "text-emerald-600",
      title: "Timeline Intelligence",
      subtitle: "Critical Path Visualization",
      description: "Visualize schedule slippage and dependency impacts instantly.",
      live: <div className="w-full h-full"><GanttPreview tasks={demoTasks} /></div>
    },
    {
      Icon: Grid3X3,
      iconBg: "from-amber-50 to-amber-100 ring-amber-200",
      iconColor: "text-amber-600",
      title: "Portfolio Health",
      subtitle: "Executive Roll-up",
      description: "Aggregate risk and performance metrics across all active projects.",
      live: (
        <div className="w-full h-full overflow-hidden">
          <PortfolioTeaser totalProjects={12} activeProjects={8} highRiskCount={2} averageSPI={0.96} averageCPI={1.04} averageProgress={62} />
        </div>
      )
    },
    {
      Icon: ShieldAlert,
      iconBg: "from-red-50 to-red-100 ring-red-200",
      iconColor: "text-red-600",
      title: "Automated Risk Alerts",
      subtitle: "Proactive Anomaly Detection",
      description: "AI-driven alerts for schedule variance and budget overruns.",
      live: (
        <div className="w-full h-full overflow-auto">
          <PerformanceAlertSystem spi={0.78} cpi={0.92} percentComplete={38} timelineProgress={55} projectName={demoProject.name} />
        </div>
      )
    },
    {
      Icon: Layers,
      iconBg: "from-purple-50 to-purple-100 ring-purple-200",
      iconColor: "text-purple-600",
      title: "Executive Metrics",
      subtitle: "Decision Support System",
      description: "High-level KPI grids for rapid decision making and stakeholder reporting.",
      live: (
        <div className="w-full h-full overflow-hidden">
          <ExecutiveMetricsGrid
            metrics={{
              scheduleEfficiency: { value: 0.96, label: "SPI 0.96", trend: "down" },
              costEfficiency: { value: 1.04, label: "CPI 1.04", trend: "up" },
              projectedDelay: 14,
              budgetVariance: -2.5,
              riskLevel: 'Medium',
              performanceScore: 78,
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
        <div className="absolute inset-0 bg-grid-pattern opacity-[0.4]" />
        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-gradient-to-bl from-blue-50/50 to-transparent rounded-full blur-3xl opacity-60" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-gradient-to-tr from-slate-100/80 to-transparent rounded-full blur-3xl opacity-60" />
      </div>

      <div className="relative z-10">
        <HomeNavigation />
        
        {/* Hero Section */}
        <section className="pt-40 pb-32 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
          <div className="max-w-7xl mx-auto text-center">
            <div className="mb-12 animate-fade-in-up">
              <Badge className="mb-8 px-4 py-1.5 text-sm font-semibold bg-blue-50 text-blue-700 border-blue-100 hover:bg-blue-100 transition-colors rounded-full">
                <Sparkles className="h-3.5 w-3.5 mr-2 text-blue-600" />
                New: Neural Risk Prediction Engine 2.0
              </Badge>
              
              <h1 className="text-6xl sm:text-7xl lg:text-8xl font-heading font-extrabold text-slate-900 mb-8 leading-[1.1] tracking-tight">
                Project Intelligence<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">
                  At Every Level
                </span>
              </h1>
              
              <p className="text-xl sm:text-2xl text-slate-600 mb-12 max-w-3xl mx-auto font-light leading-relaxed">
                Nivel transforms construction data into predictive insights. 
                Master your critical path with enterprise-grade EVM analytics.
              </p>

              <div className="flex flex-col sm:flex-row gap-5 justify-center items-center">
                <Link href="/dashboard">
                  <Button size="lg" className="h-16 px-10 text-lg font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-full shadow-xl shadow-slate-200 transition-all duration-300 hover:scale-105 hover:-translate-y-1 cursor-pointer">
                    <Zap className="mr-2 h-5 w-5 fill-current" />
                    Launch Platform
                  </Button>
                </Link>
                <Link href="/projects">
                  <Button variant="outline" size="lg" className="h-16 px-10 text-lg font-semibold border-slate-200 text-slate-600 hover:bg-white hover:text-slate-900 rounded-full hover:border-slate-300 hover:shadow-lg transition-all duration-300 cursor-pointer bg-white/50 backdrop-blur-sm">
                    View Interactive Demo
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
                                <ChevronDown className="h-4 w-4" />
                             </div>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="relative hidden sm:block">
                                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input type="text" placeholder="Search tasks..." className="pl-9 pr-4 py-1.5 text-sm bg-slate-100 border-none rounded-full w-64 text-slate-600 focus:ring-2 focus:ring-blue-500/20 outline-none" />
                            </div>
                            <Button variant="ghost" size="icon" className="text-slate-500"><Bell className="h-5 w-5" /></Button>
                            <div className="h-8 w-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-xs">JD</div>
                        </div>
                    </div>

                    <div className="flex flex-1 overflow-hidden">
                        {/* Sidebar */}
                        <div className="w-16 sm:w-64 border-r border-slate-200 bg-white flex-shrink-0 hidden md:flex flex-col">
                            <div className="p-4 space-y-1">
                                <div className="flex items-center gap-3 px-3 py-2 bg-blue-50 text-blue-700 rounded-lg font-medium text-sm">
                                    <Grid3X3 className="h-4 w-4" />
                                    <span>Dashboard</span>
                                </div>
                                <div className="flex items-center gap-3 px-3 py-2 text-slate-600 hover:bg-slate-50 rounded-lg font-medium text-sm transition-colors">
                                    <CalendarClock className="h-4 w-4" />
                                    <span>Schedule</span>
                                </div>
                                <div className="flex items-center gap-3 px-3 py-2 text-slate-600 hover:bg-slate-50 rounded-lg font-medium text-sm transition-colors">
                                    <Banknote className="h-4 w-4" />
                                    <span>Cost & Budget</span>
                                </div>
                                <div className="flex items-center gap-3 px-3 py-2 text-slate-600 hover:bg-slate-50 rounded-lg font-medium text-sm transition-colors">
                                    <ShieldAlert className="h-4 w-4" />
                                    <span>Risk Analysis</span>
                                </div>
                            </div>
                            <div className="mt-auto p-4 border-t border-slate-100">
                                <div className="bg-slate-900 rounded-xl p-4 text-white relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-2 opacity-10"><Zap className="h-12 w-12" /></div>
                                    <div className="text-xs font-medium text-slate-400 mb-1">AI Insights</div>
                                    <div className="text-sm font-semibold mb-3">3 New risks detected</div>
                                    <Button size="sm" variant="secondary" className="w-full text-xs h-8 bg-white text-slate-900 hover:bg-slate-100 border-none">Review</Button>
                                </div>
                            </div>
                        </div>

                        {/* Main Content */}
                        <div className="flex-1 bg-slate-50/50 p-6 overflow-hidden flex flex-col">
                             {/* Top Stats Row */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Activity className="h-4 w-4" /></div>
                                        <span className="text-xs font-medium px-2 py-0.5 bg-green-100 text-green-700 rounded-full">+2.4%</span>
                                    </div>
                                    <div className="text-2xl font-bold text-slate-900 font-mono">0.96</div>
                                    <div className="text-xs text-slate-500 font-medium uppercase tracking-wide mt-1">SPI Performance</div>
                                </div>
                                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600"><Banknote className="h-4 w-4" /></div>
                                        <span className="text-xs font-medium px-2 py-0.5 bg-green-100 text-green-700 rounded-full">+1.8%</span>
                                    </div>
                                    <div className="text-2xl font-bold text-slate-900 font-mono">1.04</div>
                                    <div className="text-xs text-slate-500 font-medium uppercase tracking-wide mt-1">Cost Efficiency</div>
                                </div>
                                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="p-2 bg-amber-50 rounded-lg text-amber-600"><AlertTriangle className="h-4 w-4" /></div>
                                        <span className="text-xs font-medium px-2 py-0.5 bg-red-100 text-red-700 rounded-full">Attention</span>
                                    </div>
                                    <div className="text-2xl font-bold text-slate-900 font-mono">3 High</div>
                                    <div className="text-xs text-slate-500 font-medium uppercase tracking-wide mt-1">Active Risks</div>
                                </div>
                                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="p-2 bg-purple-50 rounded-lg text-purple-600"><Layers className="h-4 w-4" /></div>
                                        <span className="text-xs font-medium px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">On Track</span>
                                    </div>
                                    <div className="text-2xl font-bold text-slate-900 font-mono">64%</div>
                                    <div className="text-xs text-slate-500 font-medium uppercase tracking-wide mt-1">Completion</div>
                                </div>
                            </div>

                            {/* Main Chart Area */}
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
                                        <EarnedValueDashboardStatic tasks={demoTasks} />
                                    </div>
                                </div>

                                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="font-bold text-slate-900">Critical Items</h3>
                                        <MoreHorizontal className="h-4 w-4 text-slate-400" />
                                    </div>
                                    <div className="space-y-3 overflow-hidden">
                                        {[1,2,3,4].map((i) => (
                                            <div key={i} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer">
                                                <div className={`h-2 w-2 rounded-full ${i === 1 ? 'bg-red-500' : i === 2 ? 'bg-amber-500' : 'bg-blue-500'}`}></div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-sm font-medium text-slate-900 truncate">Foundation Pour {i}</div>
                                                    <div className="text-xs text-slate-500">Delayed by 2 days</div>
                                                </div>
                                                <div className="text-xs font-mono font-bold text-slate-700">SPI 0.8{i}</div>
                                            </div>
                                        ))}
                                    </div>
                                    <Button variant="outline" className="w-full mt-auto text-xs">View Full Schedule</Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid - Enterprise Light */}
        <section className="py-32 px-4 sm:px-6 lg:px-8 bg-white border-t border-slate-100">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-24">
              <h2 className="text-3xl sm:text-4xl font-heading font-bold text-slate-900 mb-6">
                Enterprise Grade Capabilities
              </h2>
              <p className="text-xl text-slate-600 max-w-3xl mx-auto font-light">
                Engineered for construction firms and developers who demand absolute precision in their project controls.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {features.map((feature, index) => (
                <Card key={index} className="bg-white border-slate-100 shadow-sm hover:shadow-hover hover:border-blue-100 transition-all duration-300 group rounded-2xl">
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
                Platform Intelligence
              </h2>
              <p className="text-xl text-slate-600 max-w-2xl font-light">
                See how Nivel breaks down complex project data into actionable intelligence.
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

        {/* Enterprise Stats Section */}
        <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white border-t border-slate-100">
           <div className="max-w-7xl mx-auto">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-12 text-center">
                  <div>
                      <div className="text-4xl font-heading font-bold text-slate-900 mb-2">98%</div>
                      <div className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Accuracy</div>
                  </div>
                  <div>
                      <div className="text-4xl font-heading font-bold text-slate-900 mb-2">$2B+</div>
                      <div className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Managed Volume</div>
                  </div>
                  <div>
                      <div className="text-4xl font-heading font-bold text-slate-900 mb-2">15%</div>
                      <div className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Cost Savings</div>
                  </div>
                  <div>
                      <div className="text-4xl font-heading font-bold text-slate-900 mb-2">24/7</div>
                      <div className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Risk Monitoring</div>
                  </div>
              </div>
           </div>
        </section>

        {/* CTA Section */}
        <section className="py-32 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
          <div className="absolute inset-0 bg-slate-900" />
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80')] opacity-10 bg-cover bg-center mix-blend-overlay" />
          
          <div className="max-w-5xl mx-auto text-center relative z-10">
            <h2 className="text-5xl sm:text-6xl font-heading font-bold text-white mb-8 leading-tight">
              Stop Guessing.<br />Start Predicting.
            </h2>
            <p className="text-xl text-slate-300 mb-12 max-w-2xl mx-auto leading-relaxed font-light">
              Join the construction leaders who have moved beyond spreadsheets to true predictive intelligence.
            </p>
            <div className="flex flex-col sm:flex-row gap-6 justify-center">
              <Link href="/dashboard">
                <Button size="lg" className="h-16 px-12 text-lg font-bold bg-white text-slate-900 hover:bg-blue-50 border-none rounded-full cursor-pointer shadow-2xl transition-transform hover:-translate-y-1">
                  Get Started Now
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="py-16 px-4 sm:px-6 lg:px-8 bg-white border-t border-slate-100">
          <div className="max-w-7xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
                <div className="col-span-1 md:col-span-1">
                    <div className="flex items-center gap-3 mb-6">
                      <NivelLogo className="h-8 w-8" />
                      <span className="font-heading font-bold text-slate-900 text-lg">Nivel</span>
                    </div>
                    <p className="text-slate-500 text-sm leading-relaxed">
                        Enterprise Intelligence for the built environment. Predictive EVM and Critical Path Analysis.
                    </p>
                </div>
                <div>
                    <h4 className="font-bold text-slate-900 mb-4">Platform</h4>
                    <ul className="space-y-3 text-sm text-slate-600">
                        <li><a href="#" className="hover:text-blue-600 transition-colors">Features</a></li>
                        <li><a href="#" className="hover:text-blue-600 transition-colors">Solutions</a></li>
                        <li><a href="#" className="hover:text-blue-600 transition-colors">Enterprise</a></li>
                    </ul>
                </div>
                <div>
                    <h4 className="font-bold text-slate-900 mb-4">Company</h4>
                    <ul className="space-y-3 text-sm text-slate-600">
                        <li><a href="#" className="hover:text-blue-600 transition-colors">About</a></li>
                        <li><a href="#" className="hover:text-blue-600 transition-colors">Careers</a></li>
                        <li><a href="#" className="hover:text-blue-600 transition-colors">Contact</a></li>
                    </ul>
                </div>
                <div>
                    <h4 className="font-bold text-slate-900 mb-4">Resources</h4>
                    <ul className="space-y-3 text-sm text-slate-600">
                        <li><a href="#" className="hover:text-blue-600 transition-colors">Blog</a></li>
                        <li><a href="#" className="hover:text-blue-600 transition-colors">Documentation</a></li>
                        <li><a href="#" className="hover:text-blue-600 transition-colors">Help Center</a></li>
                    </ul>
                </div>
            </div>
            <div className="border-t border-slate-100 pt-8 flex flex-col md:flex-row justify-between items-center gap-6">
              <p className="text-sm text-slate-400 font-medium">
                © 2025 Nivel Inc. All rights reserved.
              </p>
              <div className="flex gap-8">
                <a href="#" className="text-sm text-slate-400 hover:text-slate-900 transition-colors font-medium">Privacy Policy</a>
                <a href="#" className="text-sm text-slate-400 hover:text-slate-900 transition-colors font-medium">Terms of Service</a>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

