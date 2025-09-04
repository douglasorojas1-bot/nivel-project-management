import { Link } from "wouter";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Navigation from "@/components/navigation";
import { 
  BarChart3, 
  Brain, 
  Calendar, 
  Shield, 
  TrendingUp, 
  Users, 
  Zap, 
  FileText,
  Eye,
  Clock,
  DollarSign,
  Activity,
  Target,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Network,
  Database,
  Gauge,
  ArrowRight,
  Play,
  Building2,
  Construction
} from "lucide-react";

export default function Home() {
  // SEO Optimization: Set page title and meta description
  useEffect(() => {
    document.title = "Yavin - Construction Project Management Software | Real Estate EVM Platform";
    
    // Update meta description
    const metaDescription = document.querySelector('meta[name="description"]') || document.createElement('meta');
    metaDescription.setAttribute('name', 'description');
    metaDescription.setAttribute('content', 'Construction project management software with PMI-compliant earned value management. Real-time budget tracking, critical path analysis, and executive dashboards for real estate projects.');
    if (!document.querySelector('meta[name="description"]')) {
      document.head.appendChild(metaDescription);
    }

    // Add comprehensive meta tags for SEO
    const metaTags = [
      { name: 'keywords', content: 'construction project management software, real estate project management, earned value management, PMI compliant, construction software, project management platform, EVM software, critical path analysis' },
      { name: 'robots', content: 'index, follow' },
      { name: 'author', content: 'Yavin' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      { property: 'og:title', content: 'Yavin - Construction Project Management Software | Real Estate EVM Platform' },
      { property: 'og:description', content: 'Professional construction project management software with PMI-compliant earned value management, real-time budget tracking, and critical path analysis for real estate projects.' },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'Yavin' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: 'Yavin - Construction Project Management Software' },
      { name: 'twitter:description', content: 'PMI-compliant earned value management for construction and real estate projects.' }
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

    // Add comprehensive structured data for SEO
    const structuredData = [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "Yavin",
        "description": "Construction and real estate project management software with PMI-compliant earned value tracking and critical path analysis",
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Web-based",
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD",
          "name": "Free Trial"
        },
        "manufacturer": {
          "@type": "Organization",
          "name": "Yavin"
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
            "name": "Is Yavin suitable for construction companies?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Yes, Yavin is specifically designed for construction and real estate projects. It includes features like critical path analysis, resource management, and budget tracking tailored for the construction industry."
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
      icon: <BarChart3 className="h-8 w-8 text-blue-600" />,
      title: "Real-Time Earned Value Analysis",
      description: "PMI/ANSI/EIA-748 compliant EVM calculations with live PV, EV, AC tracking and performance indices (SPI, CPI).",
      category: "Analytics"
    },
    {
      icon: <Brain className="h-8 w-8 text-purple-600" />,
      title: "AI-Powered Insights (In Development)",
      description: "Advanced AI analysis for predictive modeling, what-if scenarios, variance analysis, and intelligent recovery plans. Coming soon.",
      category: "In Development"
    },
    {
      icon: <Calendar className="h-8 w-8 text-green-600" />,
      title: "Advanced Timeline Management",
      description: "Dynamic Gantt charts, critical path analysis (CPM), milestone tracking, and dependency visualization.",
      category: "Scheduling"
    },
    {
      icon: <DollarSign className="h-8 w-8 text-emerald-600" />,
      title: "Integrated Cash Flow Forecasting",
      description: "Real-time budget analysis, expense tracking, cash flow projections, and cost variance monitoring.",
      category: "Financial"
    },
    {
      icon: <Layers className="h-8 w-8 text-orange-600" />,
      title: "Multi-Project Portfolio Management",
      description: "Executive health indicators, portfolio roll-up views, cross-project resource allocation, and risk aggregation.",
      category: "Portfolio"
    },
    {
      icon: <Shield className="h-8 w-8 text-red-600" />,
      title: "Role-Based Access Control",
      description: "Comprehensive permission system with Executive, Project Manager, Contributor, and Viewer roles plus audit trails.",
      category: "Security"
    },
    {
      icon: <Target className="h-8 w-8 text-indigo-600" />,
      title: "Baseline Snapshots",
      description: "Historical variance comparison, baseline management, and performance tracking against original project plans.",
      category: "Tracking"
    },
    {
      icon: <Network className="h-8 w-8 text-cyan-600" />,
      title: "Dynamic Risk Management",
      description: "Adaptive thresholds, automated alerts, performance-based status classification, and proactive risk identification.",
      category: "Risk"
    }
  ];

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
      icon: <Building2 className="h-6 w-6" />,
      title: "Real Estate Development",
      problems: ["Complex project oversight", "Budget overruns", "Schedule delays"],
      solutions: ["Earned value tracking", "Critical path analysis", "Real-time alerts"]
    },
    {
      icon: <Construction className="h-6 w-6" />,
      title: "Construction Management", 
      problems: ["Resource coordination", "Quality control", "Risk management"],
      solutions: ["Critical path analysis", "Multi-project views", "Automated reporting"]
    },
    {
      icon: <TrendingUp className="h-6 w-6" />,
      title: "Executive Decision Making",
      problems: ["Data fragmentation", "Manual reporting", "Limited visibility"],
      solutions: ["Executive dashboards", "Performance analytics", "Real-time KPIs"]
    }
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
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Construction & Real Estate Project Management Software
            </h1>
            <p className="text-xl sm:text-2xl text-muted-foreground mb-8 max-w-4xl mx-auto">
              PMI-compliant earned value management, real-time budget tracking, and advanced project oversight
            </p>
            <p className="text-lg text-muted-foreground mb-10 max-w-3xl mx-auto">
              Transform complex construction and real estate projects into successful outcomes with PMI-compliant 
              earned value management, critical path analysis, and comprehensive project control tools.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
            <Link href="/dashboard">
              <Button size="lg" className="px-8 py-3 text-lg rounded-full">
                <Play className="mr-2 h-5 w-5" />
                Launch Dashboard
              </Button>
            </Link>
            <Link href="/projects">
              <Button variant="outline" size="lg" className="px-8 py-3 text-lg rounded-full">
                <Eye className="mr-2 h-5 w-5" />
                View Projects
              </Button>
            </Link>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600 mb-2">PMI</div>
              <p className="text-sm text-muted-foreground">Compliant EVM</p>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600 mb-2">CPM</div>
              <p className="text-sm text-muted-foreground">Critical Path Analysis</p>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600 mb-2">Real-Time</div>
              <p className="text-sm text-muted-foreground">Data Sync</p>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-orange-600 mb-2">Multi-Project</div>
              <p className="text-sm text-muted-foreground">Portfolio View</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Professional Construction Project Management Software Features
            </h2>
            <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
              Professional-grade capabilities for construction companies, real estate developers, 
              and project managers who need PMI-compliant earned value management and predictive project intelligence.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <Card key={index} className="border-0 shadow-sm hover:shadow-md transition-shadow">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between mb-2">
                    {feature.icon}
                    <Badge variant="outline" className="text-xs">
                      {feature.category}
                    </Badge>
                  </div>
                  <CardTitle className="text-lg">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Solutions Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Construction & Real Estate Project Management Solutions
            </h2>
            <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
              Addressing critical challenges across construction and real estate development projects.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {solutions.map((solution, index) => (
              <Card key={index} className="border-0 shadow-sm">
                <CardHeader>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      {solution.icon}
                    </div>
                    <CardTitle className="text-xl">{solution.title}</CardTitle>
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

      {/* Technology Stack */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Enterprise Project Management Technology Stack
            </h2>
            <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
              Enterprise-grade technology stack ensuring reliability, performance, and scalability.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {technologies.map((tech, index) => (
              <Card key={index} className="border-0 shadow-sm text-center">
                <CardContent className="pt-6">
                  <h3 className="font-semibold text-foreground mb-2">{tech.name}</h3>
                  <p className="text-sm text-muted-foreground">{tech.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Construction Project Management Software FAQ
            </h2>
            <p className="text-lg text-muted-foreground">
              Common questions about Yavin's construction and real estate project management platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <Card className="border-0 shadow-sm">
              <CardContent className="pt-6">
                <h3 className="font-semibold text-foreground mb-3">What is earned value management (EVM)?</h3>
                <p className="text-sm text-muted-foreground">
                  EVM is a PMI-compliant project management methodology that integrates scope, schedule, and cost to measure project performance. 
                  It provides objective metrics like SPI and CPI to track project health.
                </p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm">
              <CardContent className="pt-6">
                <h3 className="font-semibold text-foreground mb-3">Is Yavin suitable for construction companies?</h3>
                <p className="text-sm text-muted-foreground">
                  Yes, Yavin is specifically designed for construction and real estate projects. It includes features like 
                  critical path analysis, resource management, and budget tracking tailored for the construction industry.
                </p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm">
              <CardContent className="pt-6">
                <h3 className="font-semibold text-foreground mb-3">When will AI features be available?</h3>
                <p className="text-sm text-muted-foreground">
                  AI-powered insights and predictive analytics are currently in development. These advanced features will provide 
                  intelligent project recommendations, risk prediction, and automated scenario planning.
                </p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm">
              <CardContent className="pt-6">
                <h3 className="font-semibold text-foreground mb-3">How does Yavin compare to other project management tools?</h3>
                <p className="text-sm text-muted-foreground">
                  Unlike general project management tools, Yavin specializes in construction and real estate with PMI-compliant EVM, 
                  industry-specific workflows, and executive-level project intelligence.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-6">
            Transform Your Construction Project Management Today
          </h2>
          <p className="text-lg text-muted-foreground mb-8">
            Experience PMI-compliant earned value management with real-time budget tracking and schedule control for construction and real estate projects.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/dashboard">
              <Button size="lg" className="px-8 py-3 text-lg rounded-full">
                Get Started
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link href="/projects">
              <Button variant="outline" size="lg" className="px-8 py-3 text-lg rounded-full">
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
            © 2025 Yavin. Next-generation project management for construction and real estate.
          </p>
        </div>
      </footer>
    </div>
  );
}