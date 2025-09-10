import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  BarChart3,
  FileText,
  Download,
  ArrowLeft,
  ArrowRight,
  TrendingUp,
  DollarSign,
  Calendar,
  Target,
  Printer,
  Mail
} from 'lucide-react';
import { Link } from 'wouter';

export default function ShowcaseReports() {
  const reportTypes = [
    {
      title: "Executive Summary",
      description: "C-suite ready financial and performance overview",
      frequency: "Weekly",
      format: "PDF",
      pages: "4-6 pages",
      features: ["EVM metrics", "Budget analysis", "Risk assessment", "Executive insights"]
    },
    {
      title: "Financial Analysis",
      description: "Detailed cost breakdown and variance analysis",
      frequency: "Monthly", 
      format: "PDF + Excel",
      pages: "8-12 pages",
      features: ["Cash flow forecast", "Cost variance", "Budget tracking", "Financial projections"]
    },
    {
      title: "Schedule Performance",
      description: "Timeline analysis and critical path reporting",
      frequency: "Bi-weekly",
      format: "PDF",
      pages: "6-8 pages", 
      features: ["Gantt charts", "Milestone tracking", "Critical path", "Resource allocation"]
    },
    {
      title: "Stakeholder Update",
      description: "Progress summary for investors and clients",
      frequency: "Monthly",
      format: "PDF",
      pages: "3-4 pages",
      features: ["Progress photos", "Key milestones", "Budget status", "Next steps"]
    }
  ];

  const sampleCharts = [
    {
      title: "Cash Flow Forecast",
      type: "Line Chart",
      description: "12-month financial projection with milestone payments",
      data: "Shows planned vs actual cash flow with variance analysis"
    },
    {
      title: "Cost Performance Index",
      type: "Bar Chart", 
      description: "CPI trends over time by project phase",
      data: "Tracks cost efficiency and identifies problem areas"
    },
    {
      title: "Schedule Performance",
      type: "Gantt Chart",
      description: "Visual timeline with critical path highlighting",
      data: "Shows task dependencies and schedule variance"
    },
    {
      title: "Budget Breakdown",
      type: "Pie Chart",
      description: "Cost distribution by category and trade",
      data: "Material, labor, equipment, and overhead allocation"
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <nav className="border-b border-border bg-card">
        <div className="mx-auto px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center gap-4">
              <Link href="/demo-homepage">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Home
                </Button>
              </Link>
              <div>
                <span className="text-xl font-bold text-foreground">Reports Showcase</span>
                <Badge variant="secondary" className="ml-3 text-xs">Live Demo</Badge>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Link href="/login">
                <Button size="sm">
                  Start Using This
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="p-6 max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Executive-Grade Reports & Analytics</h1>
          <p className="text-muted-foreground">Professional PDF reports with high-quality charts and comprehensive project analysis</p>
        </div>

        {/* Report Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Reports Generated
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground mb-1">47</div>
              <p className="text-sm text-muted-foreground">This quarter</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Export Quality
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600 mb-1">Executive</div>
              <p className="text-sm text-muted-foreground">3x resolution, professional</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Download className="h-4 w-4" />
                Automation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600 mb-1">100%</div>
              <p className="text-sm text-muted-foreground">Chart integration</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Target className="h-4 w-4" />
                Stakeholders
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground mb-1">12</div>
              <p className="text-sm text-muted-foreground">Regular recipients</p>
            </CardContent>
          </Card>
        </div>

        {/* Report Types */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Professional Report Templates
            </CardTitle>
            <CardDescription>Industry-standard reports designed for construction professionals</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {reportTypes.map((report, index) => (
                <div key={index} className="p-4 border border-border rounded-lg">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="font-semibold text-foreground mb-1">{report.title}</h4>
                      <p className="text-sm text-muted-foreground">{report.description}</p>
                    </div>
                    <Badge variant="outline" className="text-xs">{report.frequency}</Badge>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground mb-3">
                    <div>Format: {report.format}</div>
                    <div>Length: {report.pages}</div>
                  </div>
                  
                  <div className="space-y-1 mb-4">
                    {report.features.map((feature, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-sm">
                        <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
                        <span className="text-muted-foreground">{feature}</span>
                      </div>
                    ))}
                  </div>
                  
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1">
                      <Download className="h-3 w-3 mr-2" />
                      Sample PDF
                    </Button>
                    <Button size="sm" variant="ghost">
                      <Printer className="h-3 w-3 mr-2" />
                      Generate
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Charts & Visualizations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Automated Chart Integration
              </CardTitle>
              <CardDescription>High-quality visualizations automatically embedded in reports</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {sampleCharts.map((chart, index) => (
                  <div key={index} className="p-3 bg-muted/30 rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h5 className="font-medium text-sm text-foreground">{chart.title}</h5>
                        <p className="text-xs text-muted-foreground">{chart.type}</p>
                      </div>
                      <Badge variant="secondary" className="text-xs">Auto</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mb-1">{chart.description}</p>
                    <p className="text-xs text-muted-foreground">{chart.data}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Sample Financial Dashboard
              </CardTitle>
              <CardDescription>Live data from Brooklyn Heights Renovation project</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Mini Financial Summary */}
                <div className="p-4 bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 rounded-lg">
                  <h5 className="font-semibold text-blue-700 dark:text-blue-300 mb-2">Project Financial Health</h5>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-blue-600 dark:text-blue-400">Budget Status</p>
                      <p className="text-lg font-bold text-blue-700 dark:text-blue-300">$2.5M Total</p>
                    </div>
                    <div>
                      <p className="text-xs text-blue-600 dark:text-blue-400">Spent</p>
                      <p className="text-lg font-bold text-red-600">$980K (39%)</p>
                    </div>
                  </div>
                </div>

                {/* Performance Metrics */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center p-2 bg-muted/30 rounded">
                    <span className="text-sm">Schedule Performance (SPI)</span>
                    <span className="font-semibold text-red-600">0.42</span>
                  </div>
                  <div className="flex justify-between items-center p-2 bg-muted/30 rounded">
                    <span className="text-sm">Cost Performance (CPI)</span>
                    <span className="font-semibold text-red-600">0.48</span>
                  </div>
                  <div className="flex justify-between items-center p-2 bg-muted/30 rounded">
                    <span className="text-sm">Cost Variance</span>
                    <span className="font-semibold text-red-600">-$506K</span>
                  </div>
                  <div className="flex justify-between items-center p-2 bg-muted/30 rounded">
                    <span className="text-sm">Schedule Variance</span>
                    <span className="font-semibold text-red-600">-$656K</span>
                  </div>
                </div>

                {/* Chart Placeholder */}
                <div className="h-32 bg-muted/30 rounded-lg flex items-center justify-center border-2 border-dashed border-muted-foreground/30">
                  <div className="text-center">
                    <BarChart3 className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Cash Flow Forecast Chart</p>
                    <p className="text-xs text-muted-foreground">Interactive visualization in actual reports</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Report Distribution */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Automated Distribution
            </CardTitle>
            <CardDescription>Scheduled delivery to stakeholders and team members</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="space-y-3">
                <h4 className="font-medium text-foreground">Executive Team</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <span className="text-sm">CEO Dashboard</span>
                    <Badge variant="outline" className="text-xs">Weekly</Badge>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <span className="text-sm">CFO Financial</span>
                    <Badge variant="outline" className="text-xs">Monthly</Badge>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <span className="text-sm">Board Updates</span>
                    <Badge variant="outline" className="text-xs">Quarterly</Badge>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-foreground">Project Teams</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <span className="text-sm">Manager Reports</span>
                    <Badge variant="outline" className="text-xs">Bi-weekly</Badge>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <span className="text-sm">Team Summaries</span>
                    <Badge variant="outline" className="text-xs">Weekly</Badge>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <span className="text-sm">Site Reports</span>
                    <Badge variant="outline" className="text-xs">Daily</Badge>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-foreground">External Stakeholders</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <span className="text-sm">Client Updates</span>
                    <Badge variant="outline" className="text-xs">Monthly</Badge>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <span className="text-sm">Investor Reports</span>
                    <Badge variant="outline" className="text-xs">Quarterly</Badge>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <span className="text-sm">Compliance</span>
                    <Badge variant="outline" className="text-xs">As needed</Badge>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Feature Callout */}
        <div className="p-6 bg-primary/5 border border-primary/20 rounded-lg">
          <div className="text-center">
            <h3 className="text-xl font-semibold text-foreground mb-2">
              Professional Reporting for Construction Projects
            </h3>
            <p className="text-muted-foreground mb-4">
              Generate executive-quality PDF reports with automated chart integration, 
              professional layouts, and scheduled distribution to stakeholders.
            </p>
            <div className="flex gap-4 justify-center">
              <Link href="/login">
                <Button size="lg">
                  Start Creating Reports
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Button variant="outline" size="lg">
                <Download className="mr-2 h-4 w-4" />
                Download Sample
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}