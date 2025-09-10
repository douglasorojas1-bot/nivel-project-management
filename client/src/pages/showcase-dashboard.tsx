import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  TrendingDown,
  AlertTriangle,
  Clock,
  DollarSign,
  Users,
  Target,
  ArrowLeft,
  ArrowRight,
  CheckCircle
} from 'lucide-react';
import { Link } from 'wouter';

export default function ShowcaseDashboard() {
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
                <span className="text-xl font-bold text-foreground">Dashboard Showcase</span>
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
          <h1 className="text-3xl font-bold text-foreground mb-2">Real-Time Project Dashboard</h1>
          <p className="text-muted-foreground">Brooklyn Heights Renovation • Live Construction Project Data</p>
        </div>

        {/* Earned Value Management Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="border-l-4 border-l-red-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingDown className="h-4 w-4" />
                Schedule Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600 mb-1">42%</div>
              <p className="text-sm text-muted-foreground">SPI: 0.42 (Behind Schedule)</p>
              <div className="mt-2">
                <Progress value={42} className="h-2" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-red-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Cost Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600 mb-1">48%</div>
              <p className="text-sm text-muted-foreground">CPI: 0.48 (Over Budget)</p>
              <div className="mt-2">
                <Progress value={48} className="h-2" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-red-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                Budget Variance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600 mb-1">-$506K</div>
              <p className="text-sm text-muted-foreground">Over Budget</p>
              <div className="mt-2">
                <Badge variant="destructive" className="text-xs">Critical</Badge>
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-blue-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Target className="h-4 w-4" />
                Task Completion
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600 mb-1">13/23</div>
              <p className="text-sm text-muted-foreground">57% Complete</p>
              <div className="mt-2">
                <Progress value={57} className="h-2" />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Project Health Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                Project Health Alerts
              </CardTitle>
              <CardDescription>Critical issues requiring immediate attention</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                <AlertTriangle className="h-5 w-5 text-red-500 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium text-red-700 dark:text-red-300">Cost Overrun Critical</p>
                  <p className="text-sm text-red-600 dark:text-red-400">Project is 52% over budget with 43% work remaining</p>
                  <p className="text-xs text-red-500 mt-1">Action required: Review budget allocations</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3 p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
                <Clock className="h-5 w-5 text-orange-500 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium text-orange-700 dark:text-orange-300">Schedule Delay</p>
                  <p className="text-sm text-orange-600 dark:text-orange-400">Framing phase delayed due to weather conditions</p>
                  <p className="text-xs text-orange-500 mt-1">Impact: 2-week delay on critical path</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium text-green-700 dark:text-green-300">Foundation Complete</p>
                  <p className="text-sm text-green-600 dark:text-green-400">Major milestone achieved on schedule</p>
                  <p className="text-xs text-green-500 mt-1">$350K milestone payment triggered</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Budget Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Budget Analysis
              </CardTitle>
              <CardDescription>Detailed cost breakdown and variance analysis</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Original Budget</span>
                  <span className="font-semibold">$2,500,000</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Planned Value (PV)</span>
                  <span className="font-semibold">$1,130,000</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Earned Value (EV)</span>
                  <span className="font-semibold text-blue-600">$474,000</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Actual Cost (AC)</span>
                  <span className="font-semibold text-red-600">$980,000</span>
                </div>
                <div className="border-t pt-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Cost Variance</span>
                    <span className="font-bold text-red-600">-$506,000</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Schedule Variance</span>
                    <span className="font-bold text-red-600">-$656,000</span>
                  </div>
                </div>
                
                {/* Budget Progress Bar */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Budget Utilization</span>
                    <span>39% used</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-3">
                    <div className="bg-red-500 h-3 rounded-full relative" style={{ width: '39%' }}>
                      <div className="absolute inset-0 bg-gradient-to-r from-red-500 to-red-600 rounded-full"></div>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Spending ahead of schedule progress (39% vs 19% completion)
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Team Performance & Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Team Performance
              </CardTitle>
              <CardDescription>Active team members and their current assignments</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                      SC
                    </div>
                    <div>
                      <p className="font-medium text-sm">Sarah Chen</p>
                      <p className="text-xs text-muted-foreground">Project Manager</p>
                    </div>
                  </div>
                  <Badge variant="outline">Active</Badge>
                </div>
                
                <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                      MR
                    </div>
                    <div>
                      <p className="font-medium text-sm">Mike Rodriguez</p>
                      <p className="text-xs text-muted-foreground">Senior Engineer</p>
                    </div>
                  </div>
                  <Badge variant="outline">On Site</Badge>
                </div>

                <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                      LJ
                    </div>
                    <div>
                      <p className="font-medium text-sm">Lisa Johnson</p>
                      <p className="text-xs text-muted-foreground">Site Supervisor</p>
                    </div>
                  </div>
                  <Badge variant="secondary">Planning</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Recent Activity
              </CardTitle>
              <CardDescription>Latest project updates and milestones</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="w-2 h-2 rounded-full bg-green-500 mt-2"></div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Foundation phase completed</p>
                  <p className="text-xs text-muted-foreground">2 hours ago • $350K milestone achieved</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div className="w-2 h-2 rounded-full bg-red-500 mt-2"></div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Budget variance alert triggered</p>
                  <p className="text-xs text-muted-foreground">5 hours ago • CPI dropped to 0.48</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="w-2 h-2 rounded-full bg-blue-500 mt-2"></div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Weather delay reported</p>
                  <p className="text-xs text-muted-foreground">1 day ago • Framing schedule updated</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <div className="w-2 h-2 rounded-full bg-purple-500 mt-2"></div>
                <div className="flex-1">
                  <p className="text-sm font-medium">Executive report generated</p>
                  <p className="text-xs text-muted-foreground">2 days ago • Sent to stakeholders</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Feature Callout */}
        <div className="mt-8 p-6 bg-primary/5 border border-primary/20 rounded-lg">
          <div className="text-center">
            <h3 className="text-xl font-semibold text-foreground mb-2">
              Professional Construction Project Management
            </h3>
            <p className="text-muted-foreground mb-4">
              Real-time earned value management, budget tracking, and team coordination 
              built specifically for construction professionals.
            </p>
            <Link href="/login">
              <Button size="lg">
                Start Managing Your Projects
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}