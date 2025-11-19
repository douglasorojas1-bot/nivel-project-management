import { Link } from "wouter";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Navigation from "@/components/navigation";
import type { Task, Project } from "@shared/schema";
import { EarnedValueDashboardStatic } from "@/components/earned-value-dashboard-static";
import { GanttPreview } from "@/components/gantt-preview";
import { PortfolioTeaser } from "@/components/portfolio-teaser";
import { PerformanceAlertSystem } from "@/components/performance-alert-system";
import { ExecutiveMetricsGrid } from "@/components/executive-metrics-card";
import { 
  LineChart,
  Sparkles,
  CalendarClock,
  Banknote,
  Grid3X3,
  UserCog,
  Layers,
  ShieldAlert,
  CheckCircle2,
  ArrowRight,
  Play,
  Building2,
  Eye,
  Construction,
  TrendingUp,
  Gauge,
  AlertTriangle,
  FileText,
  Hammer,
  BarChart3,
  Landmark
} from "lucide-react";

// Lightweight live infographic previews using inline SVG with animations
// (Removed inline SVG previews; now using polished Recharts-based components)

export default function Home() {
  // SEO Optimization: Set page title and meta description
  useEffect(() => {
    document.title = "Nivel - Enterprise Intelligence at Every Level | Predictive EVM Platform";
    
    // Update meta description
    const metaDescription = document.querySelector('meta[name="description"]') || document.createElement('meta');
    metaDescription.setAttribute('name', 'description');
    metaDescription.setAttribute('content', 'Nivel delivers enterprise-grade project intelligence at every level. Advanced EVM analytics (PV, EV, AC, SPI, CPI), critical path analysis, and AI-powered insights elevate your construction and real estate project performance.');
    if (!document.querySelector('meta[name="description"]')) {
      document.head.appendChild(metaDescription);
    }

    // Add comprehensive meta tags for SEO
    const metaTags = [
      { name: 'keywords', content: 'construction project management, real estate project management, earned value metrics, PMI, construction software, EVM software, critical path analysis, CPM, predictive analytics, project intelligence' },
      { name: 'robots', content: 'index, follow' },
      { name: 'author', content: 'Nivel' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      { property: 'og:title', content: 'Nivel - Enterprise Intelligence at Every Level' },
      { property: 'og:description', content: 'Enterprise-grade project intelligence with advanced EVM analytics and AI-powered insights for construction and real estate.' },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'Nivel' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: 'Nivel - Project Intelligence Platform' },
      { name: 'twitter:description', content: 'Predictive EVM and critical path analysis delivering enterprise intelligence at every level.' }
    ];

    metaTags.forEach(tag => {
      const existingTag = document.querySelector(`meta[${tag.name ? 'name' : 'property'}="${tag.name || tag.property}"]`);
      if (!existingTag) {
        const meta = document.createElement('meta');
        if (tag.name) meta.setAttribute('name', tag.name);
        if (tag.property) meta.setAttribute('property', tag.property);
        meta.setAttribute('content', tag.content);
        document.head.appendChild(meta);
      }
    });

    // Social preview images (OG/Twitter)
    const ensureMeta = (attr: 'property'|'name', key: string, content: string) => {
      let node = document.querySelector(`meta[${attr}="${key}"]`);
      if (!node) {
        node = document.createElement('meta');
        node.setAttribute(attr, key);
        document.head.appendChild(node);
      }
      node.setAttribute('content', content);
    };
    ensureMeta('property', 'og:image', '/og-image.svg');
    ensureMeta('name', 'twitter:image', '/og-image.svg');

    // Favicon and app icons
    const upsertLink = (rel: string, href: string, sizes?: string, type?: string) => {
      let link = document.querySelector(`link[rel="${rel}"]${sizes ? `[sizes="${sizes}"]` : ''}`) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', rel);
        if (sizes) link.setAttribute('sizes', sizes);
        document.head.appendChild(link);
      }
      if (type) link.setAttribute('type', type);
      link.setAttribute('href', href);
    };
    upsertLink('icon', '/favicon.svg', undefined, 'image/svg+xml');
    upsertLink('apple-touch-icon', '/apple-touch-icon.svg', '180x180');

    // Add comprehensive structured data for SEO
    const structuredData = [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "Nivel",
        "description": "Enterprise intelligence platform for construction and real estate with predictive EVM analytics, critical path analysis, and AI-powered insights at every level",
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Web-based",
        
        "manufacturer": {
          "@type": "Organization",
          "name": "Nivel"
        }
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
          {
            "@type": "Question",
            "name": "What is earned value management (EVM)?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "EVM is a PMI-compliant project management methodology that integrates scope, schedule, and cost to measure project performance. It provides objective metrics like SPI and CPI to track project health."
            }
          },
          {
            "@type": "Question",
            "name": "Is Nivel suitable for construction companies?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Yes, Nivel is specifically designed for construction and real estate projects. It delivers enterprise intelligence at every level, with features like critical path analysis, resource management, and budget tracking tailored for the construction industry."
            }
          }
        ]
      }
    ];

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify(structuredData);
    
    // Remove existing structured data to avoid duplicates
    const existingScript = document.querySelector('script[type="application/ld+json"]');
    if (existingScript) {
      existingScript.remove();
    }
    document.head.appendChild(script);
  }, []);
  const features = [
    {
      icon: <LineChart className="h-8 w-8 text-blue-600" />,
      title: "Earned Value Metrics",
      description: "PV, EV, AC tracking and performance indices (SPI, CPI) calculated from your project and task data.",
      category: "Analytics"
    },
    {
      icon: <CalendarClock className="h-8 w-8 text-green-600" />,
      title: "Advanced Timeline Management",
      description: "Dynamic Gantt charts, critical path analysis (CPM), milestone tracking, and dependency visualization.",
      category: "Scheduling"
    },
    {
      icon: <Banknote className="h-8 w-8 text-emerald-600" />,
      title: "Integrated Cash Flow Forecasting",
      description: "Live budget analysis, expense tracking, cash flow projections, and cost variance monitoring.",
      category: "Financial"
    },
    {
      icon: <Grid3X3 className="h-8 w-8 text-orange-600" />,
      title: "Multi-Project Portfolio Management",
      description: "Executive health indicators, portfolio roll‑up views, and risk aggregation across projects.",
      category: "Portfolio"
    },
    {
      icon: <UserCog className="h-8 w-8 text-cyan-600" />,
      title: "Role‑Based Access Control",
      description: "Role‑based access with Admin/Manager/Contributor/Viewer and audit trails.",
      category: "Security"
    },
    {
      icon: <Layers className="h-8 w-8 text-indigo-600" />,
      title: "Baseline Snapshots",
      description: "Historical variance comparison, baseline management, and performance tracking against original project plans.",
      category: "Tracking"
    },
    {
      icon: <ShieldAlert className="h-8 w-8 text-amber-600" />,
      title: "Dynamic Risk Management",
      description: "At‑risk task flags, performance‑based status classification, and proactive risk identification.",
      category: "Risk"
    },
    {
      icon: <Sparkles className="h-8 w-8 text-purple-600" />,
      title: "AI‑Powered Insights (In Development)",
      description: "Planned AI analysis for what‑if scenarios, variance summaries, and recommendations. Currently in development.",
      category: "In Development"
    }
  ];

  // Demo data used to power live, embedded previews (read-only)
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

  // Optional testimonials: render only if provided at runtime
  const testimonials: Array<{ quote: string; author: string; role?: string; company?: string }> | undefined =
    typeof window !== 'undefined' ? (window as any).NIVEL_TESTIMONIALS : undefined;

  const technologies = [
    { name: "React 18", description: "Modern frontend framework" },
    { name: "TypeScript", description: "Type-safe development" },
    { name: "Express.js", description: "Backend API framework" },
    { name: "PostgreSQL", description: "Enterprise database" },
    { name: "TanStack Query", description: "Advanced state management" },
    { name: "shadcn/ui", description: "Professional component library" },
    { name: "Tailwind CSS", description: "Utility-first styling" },
    { name: "AI Integration", description: "Intelligent features in development" }
  ];

  const solutions = [
    {
      Icon: Landmark,
      iconColor: "text-violet-700",
      iconBg: "from-violet-50 to-fuchsia-50 ring-violet-200",
      title: "Real Estate Development",
      problems: ["Complex project oversight", "Budget overruns", "Schedule delays"],
      solutions: ["Earned value tracking", "Portfolio management", "Budget analysis"]
    },
    {
      Icon: Hammer,
      iconColor: "text-amber-700",
      iconBg: "from-amber-50 to-orange-50 ring-amber-200",
      title: "Construction Management", 
      problems: ["Resource coordination", "Schedule management", "Risk management"],
      solutions: ["Critical path analysis", "Timeline visualization", "Progress tracking"]
    },
    {
      Icon: BarChart3,
      iconColor: "text-emerald-700",
      iconBg: "from-emerald-50 to-teal-50 ring-emerald-200",
      title: "Executive Decision Making",
      problems: ["Data fragmentation", "Manual reporting", "Limited visibility"],
      solutions: ["Executive dashboards", "Performance analytics", "Real-time KPIs"]
    }
  ];

  const exampleItems = [
    {
      Icon: LineChart,
      iconBg: "from-blue-50 to-indigo-50 ring-blue-200",
      iconColor: "text-blue-700",
      title: "Earned Value Dashboard",
      subtitle: "PV / EV / AC with SPI & CPI",
      description: "Real-time earned value metrics powered by your tasks.",
      src: "/features/evm.svg",
      alt: "Earned value dashboard with KPI cards and progress",
      live: <div className="w-full h-full"><EarnedValueDashboardStatic tasks={demoTasks} /></div>
    },
    {
      Icon: CalendarClock,
      iconBg: "from-green-50 to-emerald-50 ring-green-200",
      iconColor: "text-green-700",
      title: "Schedule Overview",
      subtitle: "Timeline bars + today marker",
      description: "Read‑only schedule visualization for executive overview (no editing).",
      src: "/features/schedule.svg",
      alt: "Schedule overview timeline",
      live: <div className="w-full h-full pointer-events-none"><GanttPreview tasks={demoTasks} /></div>
    },
    {
      Icon: Grid3X3,
      iconBg: "from-orange-50 to-amber-50 ring-orange-200",
      iconColor: "text-orange-700",
      title: "Portfolio Health",
      subtitle: "Roll‑up KPIs across projects",
      description: "Portfolio SPI/CPI, risk count, and progress summary.",
      src: "/features/portfolio.svg",
      alt: "Portfolio health roll‑up",
      live: (
        <div className="w-full h-full overflow-hidden">
          <PortfolioTeaser totalProjects={12} activeProjects={8} highRiskCount={2} averageSPI={0.96} averageCPI={1.04} averageProgress={62} />
        </div>
      )
    },
    {
      Icon: Layers,
      iconBg: "from-indigo-50 to-purple-50 ring-indigo-200",
      iconColor: "text-indigo-700",
      title: "Baseline Variance",
      subtitle: "SV / CV and slippage",
      description: "Executive KPI grid highlights schedule and cost variance.",
      src: "/features/baseline.svg",
      alt: "Baseline variance KPIs",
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
    {
      Icon: ShieldAlert,
      iconBg: "from-amber-50 to-yellow-50 ring-amber-200",
      iconColor: "text-amber-700",
      title: "Risk Alerts",
      subtitle: "Automated SPI/CPI alerting",
      description: "Actionable warnings with recommendations based on live performance.",
      src: "/features/risk.svg",
      alt: "Automated risk alerts",
      live: (
        <div className="w-full h-full overflow-auto">
          <PerformanceAlertSystem spi={0.78} cpi={0.92} percentComplete={38} timelineProgress={55} projectName={demoProject.name} />
        </div>
      )
    },
    // Export preview intentionally removed per request
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center">
          <div className="mb-8">
            <Badge variant="outline" className="mb-4 px-4 py-2 text-sm">
              Construction & Real Estate Project Management
            </Badge>
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-heading text-slate-900 mb-8 leading-tight">
              Construction & Real Estate Project Management Software
            </h1>
            <p className="text-2xl sm:text-3xl text-slate-700 mb-8 max-w-5xl mx-auto font-light leading-relaxed">
              Earned value metrics, live budget tracking, and advanced project oversight
            </p>
            <p className="text-xl text-slate-600 mb-12 max-w-4xl mx-auto leading-relaxed">
              Transform complex construction and real estate projects into successful outcomes with earned value metrics,
              critical path analysis, and comprehensive project control tools.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-6 justify-center mb-20">
            <Link href="/dashboard">
              <Button size="lg" className="px-12 py-4 text-lg font-semibold bg-slate-900 hover:bg-slate-800 text-white border-none shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5">
                <Play className="mr-2 h-5 w-5" />
                Launch Dashboard
              </Button>
            </Link>
            <Link href="/projects">
              <Button variant="outline" size="lg" className="px-12 py-4 text-lg font-semibold border-2 border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white transition-all duration-300 transform hover:-translate-y-0.5">
                <Eye className="mr-2 h-5 w-5" />
                View Projects
              </Button>
            </Link>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 max-w-6xl mx-auto mt-16">
            <div className="text-center py-8 px-6 bg-white/60 backdrop-blur-sm rounded-xl shadow-sm border border-white/20">
              <div className="text-4xl font-data text-slate-800 mb-3">EVM</div>
              <p className="text-base text-slate-600 font-medium">Earned Value Metrics</p>
            </div>
            <div className="text-center py-8 px-6 bg-white/60 backdrop-blur-sm rounded-xl shadow-sm border border-white/20">
              <div className="text-4xl font-data text-slate-800 mb-3">CPM</div>
              <p className="text-base text-slate-600 font-medium">Critical Path Analysis</p>
            </div>
            <div className="text-center py-8 px-6 bg-white/60 backdrop-blur-sm rounded-xl shadow-sm border border-white/20">
              <div className="text-4xl font-data text-slate-800 mb-3">Live</div>
              <p className="text-base text-slate-600 font-medium">Auto‑Refresh</p>
            </div>
            <div className="text-center py-8 px-6 bg-white/60 backdrop-blur-sm rounded-xl shadow-sm border border-white/20">
              <div className="text-4xl font-data text-slate-800 mb-3">Multi-Project</div>
              <p className="text-base text-slate-600 font-medium">Portfolio View</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-transparent">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-heading text-slate-900 mb-6">
              Professional Construction Project Management Software Features
            </h2>
            <p className="text-xl text-slate-600 max-w-4xl mx-auto leading-relaxed">
              Professional-grade capabilities for construction companies, real estate developers, 
              and project managers who need earned value metrics and executive‑ready project intelligence.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.filter(f => f.category !== 'In Development').map((feature, index) => (
              <Card key={index} className="border border-slate-200 shadow-lg hover:shadow-xl transition-all duration-300 bg-white rounded-lg overflow-hidden group hover:-translate-y-1">
                <CardHeader className="pb-6 pt-8">
                  <div className="mb-6 transform group-hover:scale-110 transition-transform duration-300">
                    {feature.icon}
                  </div>
                  <CardTitle className="text-xl font-heading text-slate-900">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent className="pb-8">
                  <CardDescription className="text-base text-slate-600 leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-transparent">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-heading text-slate-900 mb-6">How It Works</h2>
            <p className="text-xl text-slate-600 max-w-3xl mx-auto leading-relaxed">
              Set up a project, add tasks and costs, and track performance with earned value metrics and CPM scheduling.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="border border-slate-200 shadow-lg bg-white rounded-lg">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-blue-50 flex items-center justify-center mb-4">
                  <Building2 className="h-6 w-6 text-blue-600" />
                </div>
                <CardTitle className="text-xl font-heading">Create Projects</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-slate-600">
                  Define scope, dates, and budget. Use the Projects view to manage multiple jobs.
                </CardDescription>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 shadow-lg bg-white rounded-lg">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-emerald-50 flex items-center justify-center mb-4">
                  <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                </div>
                <CardTitle className="text-xl font-heading">Plan & Tasks</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-slate-600">
                  Add activities with dates and costs. Visualize schedule and dependencies in the Gantt.
                </CardDescription>
              </CardContent>
            </Card>
            <Card className="border border-slate-200 shadow-lg bg-white rounded-lg">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-indigo-50 flex items-center justify-center mb-4">
                  <Gauge className="h-6 w-6 text-indigo-600" />
                </div>
                <CardTitle className="text-xl font-heading">Track & Report</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-slate-600">
                  Monitor SPI/CPI, cash flow, and risks. Export reports and share executive dashboards.
                </CardDescription>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Feature Examples (stacked, large live previews without cropping) */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-transparent">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-heading text-slate-900 mb-6">Feature Examples</h2>
            <p className="text-xl text-slate-600 max-w-4xl mx-auto leading-relaxed">
              Explore key capabilities one by one. Each example pairs a concise explanation on the left with a full, live preview on the right.
            </p>
          </div>

          <div className="space-y-10">
            {exampleItems.map((item, idx) => (
              <Card key={idx} className="border border-slate-200 shadow-lg bg-white rounded-lg">
                <CardContent className="p-6 sm:p-8 lg:p-10">
                  <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-6 lg:gap-12 items-start">
                    {/* Left: Explanation */}
                    <div>
                      <div className="flex items-center gap-3 mb-5">
                        <div className={`h-12 w-12 rounded-lg bg-gradient-to-br ${item.iconBg} ring-1 ring-inset flex items-center justify-center`}>
                          <item.Icon className={`h-6 w-6 ${item.iconColor}`} />
                        </div>
                        <div>
                          <CardTitle className="text-2xl font-heading text-slate-900">{item.title}</CardTitle>
                          <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                        </div>
                      </div>
                      <p className="text-lg text-slate-600 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    {/* Right: Live content or image, auto height, no cropping */}
                    <div className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                      {item.live ? (
                        <div className="w-full h-auto">
                          {item.live}
                        </div>
                      ) : (
                        <img src={item.src} alt={item.alt} className="block w-full h-auto object-contain" loading="lazy" />
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Solutions Section */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-transparent">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-heading text-slate-900 mb-6">
              Construction & Real Estate Project Management Solutions
            </h2>
            <p className="text-xl text-slate-600 max-w-4xl mx-auto leading-relaxed">
              Addressing critical challenges across construction and real estate development projects.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
            {solutions.map((solution, index) => (
              <Card key={index} className="border border-slate-200 shadow-lg hover:shadow-xl transition-all duration-300 bg-white rounded-lg overflow-hidden">
                <CardHeader>
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`p-3 rounded-lg bg-gradient-to-br ${solution.iconBg} ring-1 ring-inset`}>
                      <solution.Icon className={`h-6 w-6 ${solution.iconColor}`} />
                    </div>
                    <CardTitle className="text-2xl font-heading text-slate-900">{solution.title}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <h4 className="font-semibold text-red-600 mb-3 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      Common Problems
                    </h4>
                    <ul className="space-y-2">
                      {solution.problems.map((problem, idx) => (
                        <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-red-400 rounded-full mt-2 flex-shrink-0" />
                          {problem}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-green-600 mb-3 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4" />
                      Our Solutions
                    </h4>
                    <ul className="space-y-2">
                      {solution.solutions.map((sol, idx) => (
                        <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                          <div className="w-1.5 h-1.5 bg-green-400 rounded-full mt-2 flex-shrink-0" />
                          {sol}
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials (renders only if provided at runtime) */}
      {Array.isArray(testimonials) && testimonials.length > 0 && (
        <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-4xl sm:text-5xl font-heading text-slate-900 mb-8">What Teams Say</h2>
            <blockquote className="text-xl text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-8 shadow-sm">
              “{testimonials[0].quote}”
              <footer className="mt-4 text-slate-500 text-base">
                — {testimonials[0].author}
                {testimonials[0].role ? `, ${testimonials[0].role}` : ''}
                {testimonials[0].company ? ` at ${testimonials[0].company}` : ''}
              </footer>
            </blockquote>
          </div>
        </section>
      )}

      {/* Technology Stack */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-transparent">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-heading text-slate-900 mb-6">
              Enterprise Project Management Technology Stack
            </h2>
            <p className="text-xl text-slate-600 max-w-4xl mx-auto leading-relaxed">
              Enterprise-grade technology stack ensuring reliability, performance, and scalability.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {technologies.map((tech, index) => (
              <Card key={index} className="border border-slate-200 shadow-lg hover:shadow-xl transition-all duration-300 bg-white rounded-lg text-center">
                <CardContent className="pt-8 pb-8">
                  <h3 className="font-heading text-lg text-slate-900 mb-3">{tech.name}</h3>
                  <p className="text-base text-slate-600">{tech.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-heading text-slate-900 mb-6">
              Construction Project Management Software FAQ
            </h2>
            <p className="text-xl text-slate-600">
              Common questions about Nivel's enterprise intelligence platform for construction and real estate.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <Card className="border border-slate-200 shadow-lg bg-white rounded-lg">
              <CardContent className="pt-8 pb-8">
                <h3 className="font-heading text-xl text-slate-900 mb-4">What is earned value management (EVM)?</h3>
                <p className="text-base text-slate-600 leading-relaxed">
                  EVM is a PMI-compliant project management methodology that integrates scope, schedule, and cost to measure project performance. 
                  It provides objective metrics like SPI and CPI to track project health.
                </p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 shadow-lg bg-white rounded-lg">
              <CardContent className="pt-8 pb-8">
                <h3 className="font-heading text-xl text-slate-900 mb-4">Is Nivel suitable for construction companies?</h3>
                <p className="text-base text-slate-600 leading-relaxed">
                  Yes, Nivel is specifically designed for construction and real estate projects. It prevents disasters through predictive intelligence with features like 
                  critical path analysis, resource management, and budget tracking tailored for the construction industry.
                </p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 shadow-lg bg-white rounded-lg">
              <CardContent className="pt-8 pb-8">
                <h3 className="font-heading text-xl text-slate-900 mb-4">When will AI features be available?</h3>
                <p className="text-base text-slate-600 leading-relaxed">
                  AI-powered insights and predictive analytics are currently in development. These advanced features will provide 
                  intelligent project recommendations, risk prediction, and automated scenario planning.
                </p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 shadow-lg bg-white rounded-lg">
              <CardContent className="pt-8 pb-8">
                <h3 className="font-heading text-xl text-slate-900 mb-4">How does Nivel compare to other project management tools?</h3>
                <p className="text-base text-slate-600 leading-relaxed">
                  Unlike general project management tools, Nivel focuses on enterprise intelligence for construction and real estate with earned value metrics (SPI, CPI),
                  CPM schedule analysis, industry-specific workflows, and executive-level dashboards.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-5xl sm:text-6xl font-executive text-slate-900 mb-8 leading-tight">
            Transform Your Construction Project Management Today
          </h2>
          <p className="text-2xl text-slate-600 mb-12 max-w-4xl mx-auto leading-relaxed">
            Experience earned value metrics with live budget tracking and CPM schedule control for construction and real estate projects.
          </p>
          <div className="flex flex-col sm:flex-row gap-6 justify-center">
            <Link href="/dashboard">
              <Button size="lg" className="px-12 py-4 text-lg font-semibold bg-slate-900 hover:bg-slate-800 text-white border-none shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5">
                Get Started
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link href="/projects">
              <Button variant="outline" size="lg" className="px-12 py-4 text-lg font-semibold border-2 border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white transition-all duration-300 transform hover:-translate-y-0.5">
                Explore Features
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 lg:px-8 border-t border-border">
        <div className="max-w-7xl mx-auto text-center">
          <p className="text-sm text-muted-foreground">
            © 2025 Nivel. Enterprise Intelligence at Every Level.
          </p>
        </div>
      </footer>
    </div>
  );
}
