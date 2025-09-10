import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  LayoutDashboard, 
  FolderKanban, 
  Calendar, 
  BarChart3, 
  Settings,
  ArrowRight,
  TrendingUp,
  Clock,
  DollarSign,
  Users,
  FileText,
  Target
} from 'lucide-react';
import { Link } from 'wouter';

export default function DemoHomepage() {
  const features = [
    {
      id: 'dashboard',
      title: 'Real-Time Project Dashboard',
      description: 'Monitor project health with live earned value metrics, budget tracking, and performance indicators.',
      icon: LayoutDashboard,
      highlights: ['PMI-compliant EVM calculations', 'Real-time budget alerts', 'Executive health indicators'],
      demoData: { spi: '42%', cpi: '48%', variance: '-$506K' },
      color: 'blue'
    },
    {
      id: 'projects',
      title: 'Multi-Project Portfolio Management',
      description: 'Manage multiple construction projects with portfolio-level insights and resource allocation.',
      icon: FolderKanban,
      highlights: ['Portfolio health rollups', 'Resource conflict detection', 'Cross-project reporting'],
      demoData: { projects: '2 Active', budget: '$4.2M Total', teams: '18 Members' },
      color: 'green'
    },
    {
      id: 'schedule',
      title: 'Advanced Timeline & Gantt Charts',
      description: 'Visual project scheduling with critical path analysis, dependency mapping, and milestone tracking.',
      icon: Calendar,
      highlights: ['Critical path analysis', 'Dependency visualization', 'Milestone tracking'],
      demoData: { tasks: '23 Tasks', critical: '8 Critical', upcoming: '5 Due Soon' },
      color: 'purple'
    },
    {
      id: 'reports',
      title: 'Executive-Grade Financial Reports',
      description: 'Professional PDF reports with high-quality charts, cash flow forecasts, and variance analysis.',
      icon: BarChart3,
      highlights: ['Executive quality PDFs', 'Automated chart integration', 'Cash flow forecasting'],
      demoData: { exports: '12 Reports', quality: 'Executive', automation: '100%' },
      color: 'orange'
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header with Feature Showcase Navigation */}
      <nav className="fixed top-0 left-0 right-0 bg-card/80 backdrop-blur-sm border-b border-border z-50">
        <div className="mx-auto px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <span className="text-xl font-bold text-foreground">Astrolabe</span>
              <Badge variant="secondary" className="ml-3 text-xs">Construction PM</Badge>
            </div>
            
            {/* Feature Showcase Navigation - Desktop */}
            <div className="hidden lg:flex items-center space-x-6">
              <Link href="/showcase-dashboard">
                <Button variant="ghost" className="flex flex-col items-center h-auto py-2 px-3">
                  <LayoutDashboard className="h-4 w-4 mb-1" />
                  <span className="text-xs">Dashboard</span>
                </Button>
              </Link>
              <Link href="/projects">
                <Button variant="ghost" className="flex flex-col items-center h-auto py-2 px-3">
                  <FolderKanban className="h-4 w-4 mb-1" />
                  <span className="text-xs">Projects</span>
                </Button>
              </Link>
              <Link href="/showcase-schedule">
                <Button variant="ghost" className="flex flex-col items-center h-auto py-2 px-3">
                  <Calendar className="h-4 w-4 mb-1" />
                  <span className="text-xs">Schedule</span>
                </Button>
              </Link>
              <Link href="/showcase-reports">
                <Button variant="ghost" className="flex flex-col items-center h-auto py-2 px-3">
                  <BarChart3 className="h-4 w-4 mb-1" />
                  <span className="text-xs">Reports</span>
                </Button>
              </Link>
              <Link href="/permissions">
                <Button variant="ghost" className="flex flex-col items-center h-auto py-2 px-3">
                  <Settings className="h-4 w-4 mb-1" />
                  <span className="text-xs">Permissions</span>
                </Button>
              </Link>
            </div>

            <div className="flex items-center space-x-4">
              <Link href="/login">
                <Button variant="outline" size="sm">Sign In</Button>
              </Link>
              <Link href="/login">
                <Button size="sm">Get Started</Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Feature Descriptions Bar - Shows on hover/focus */}
        <div className="hidden lg:block bg-muted/30 border-t border-border">
          <div className="mx-auto px-6 lg:px-8 py-2">
            <div className="grid grid-cols-5 gap-4 text-center">
              <div className="space-y-1">
                <p className="text-xs font-medium text-foreground">Real-Time Project Health</p>
                <p className="text-xs text-muted-foreground">EVM metrics & budget tracking</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-foreground">Portfolio Management</p>
                <p className="text-xs text-muted-foreground">Multi-project oversight</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-foreground">Timeline & Gantt Charts</p>
                <p className="text-xs text-muted-foreground">Critical path analysis</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-foreground">Executive Reports</p>
                <p className="text-xs text-muted-foreground">Professional PDF exports</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-foreground">Team Management</p>
                <p className="text-xs text-muted-foreground">Access control & roles</p>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="pt-32 pb-16 px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl lg:text-5xl font-bold text-foreground mb-6">
            Construction Project Management 
            <span className="text-primary block mt-2">Built for Professionals</span>
          </h1>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Monitor earned value metrics, track budgets, and generate executive reports 
            that meet PMI standards and industry requirements.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/login">
              <Button size="lg" className="px-8">
                Start Free Trial
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Button variant="outline" size="lg" className="px-8">
              Watch Demo
            </Button>
          </div>
        </div>
      </div>

      {/* Feature Showcase Grid */}
      <div className="pb-20 px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground mb-4">
              Everything you need for construction project success
            </h2>
            <p className="text-lg text-muted-foreground">
              Professional tools designed specifically for construction industry workflows
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {features.map((feature) => {
              const IconComponent = feature.icon;
              
              return (
                <Card key={feature.id} className="group hover:shadow-lg transition-all duration-200 border-2 hover:border-primary/20">
                  <CardHeader className="pb-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg bg-${feature.color}-50 dark:bg-${feature.color}-900/20`}>
                          <IconComponent className={`h-6 w-6 text-${feature.color}-600 dark:text-${feature.color}-400`} />
                        </div>
                        <div>
                          <CardTitle className="text-xl font-semibold">{feature.title}</CardTitle>
                          <CardDescription className="mt-1">{feature.description}</CardDescription>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  
                  <CardContent className="space-y-4">
                    {/* Demo Data Showcase */}
                    <div className="bg-muted/30 rounded-lg p-4">
                      <div className="grid grid-cols-3 gap-4 text-center">
                        {Object.entries(feature.demoData).map(([key, value]) => (
                          <div key={key}>
                            <p className="text-lg font-semibold text-foreground">{value}</p>
                            <p className="text-xs text-muted-foreground capitalize">
                              {key.replace(/([A-Z])/g, ' $1').trim()}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Feature Highlights */}
                    <div className="space-y-2">
                      {feature.highlights.map((highlight, index) => (
                        <div key={index} className="flex items-center gap-2 text-sm">
                          <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
                          <span className="text-muted-foreground">{highlight}</span>
                        </div>
                      ))}
                    </div>

                    {/* CTA */}
                    <Link href={`/${feature.id}`}>
                      <Button 
                        variant="ghost" 
                        className="w-full group-hover:bg-primary group-hover:text-primary-foreground transition-colors"
                      >
                        Explore {feature.title.split(' ')[0]}
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </div>

      {/* Trust Indicators */}
      <div className="bg-muted/30 py-16 px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h3 className="text-2xl font-bold text-foreground mb-8">
            Built for Construction Professionals
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="space-y-2">
              <TrendingUp className="h-8 w-8 text-primary mx-auto" />
              <p className="font-semibold">PMI Compliant</p>
              <p className="text-sm text-muted-foreground">Industry standard EVM</p>
            </div>
            <div className="space-y-2">
              <Clock className="h-8 w-8 text-primary mx-auto" />
              <p className="font-semibold">Real-Time</p>
              <p className="text-sm text-muted-foreground">Live progress tracking</p>
            </div>
            <div className="space-y-2">
              <FileText className="h-8 w-8 text-primary mx-auto" />
              <p className="font-semibold">Executive Reports</p>
              <p className="text-sm text-muted-foreground">C-suite ready PDFs</p>
            </div>
            <div className="space-y-2">
              <Target className="h-8 w-8 text-primary mx-auto" />
              <p className="font-semibold">Industry Focused</p>
              <p className="text-sm text-muted-foreground">Construction workflows</p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer CTA */}
      <div className="py-16 px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <h3 className="text-3xl font-bold text-foreground mb-4">
            Ready to transform your project management?
          </h3>
          <p className="text-lg text-muted-foreground mb-8">
            Join construction professionals who trust Astrolabe for accurate project tracking and professional reporting.
          </p>
          <Link href="/login">
            <Button size="lg" className="px-12">
              Start Your Free Trial
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}