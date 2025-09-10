import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle,
  ArrowLeft,
  ArrowRight,
  Users,
  MapPin,
  TrendingUp
} from 'lucide-react';
import { Link } from 'wouter';

export default function ShowcaseSchedule() {
  const tasks = [
    { id: 1, name: "Permits & Approvals", status: "complete", progress: 100, startDate: "Jan 15", endDate: "Feb 15", duration: "30 days", assignee: "Sarah Chen", cost: "$120K" },
    { id: 2, name: "Foundation", status: "complete", progress: 100, startDate: "Feb 16", endDate: "Mar 15", duration: "28 days", assignee: "Mike Rodriguez", cost: "$350K" },
    { id: 3, name: "Framing", status: "at-risk", progress: 75, startDate: "Mar 16", endDate: "May 15", duration: "60 days", assignee: "Lisa Johnson", cost: "$480K" },
    { id: 4, name: "Electrical Rough-in", status: "scheduled", progress: 0, startDate: "May 16", endDate: "Jun 30", duration: "45 days", assignee: "John Davis", cost: "$180K" },
    { id: 5, name: "Plumbing Rough-in", status: "scheduled", progress: 0, startDate: "May 20", endDate: "Jul 5", duration: "46 days", assignee: "Emily Wang", cost: "$165K" },
    { id: 6, name: "Drywall & Insulation", status: "scheduled", progress: 0, startDate: "Jul 6", endDate: "Aug 15", duration: "40 days", assignee: "Robert Kim", cost: "$220K" },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'complete': return 'text-green-600 bg-green-50 border-green-200';
      case 'active': return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'at-risk': return 'text-red-600 bg-red-50 border-red-200';
      case 'scheduled': return 'text-gray-600 bg-gray-50 border-gray-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'complete': return <CheckCircle className="h-4 w-4" />;
      case 'at-risk': return <AlertTriangle className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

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
                <span className="text-xl font-bold text-foreground">Schedule Showcase</span>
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
          <h1 className="text-3xl font-bold text-foreground mb-2">Project Timeline & Schedule Management</h1>
          <p className="text-muted-foreground">Brooklyn Heights Renovation • Visual Gantt Charts & Critical Path Analysis</p>
        </div>

        {/* Schedule Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Project Duration
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground mb-1">8.5 Months</div>
              <p className="text-sm text-muted-foreground">Jan 15 - Sep 30, 2024</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Progress
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600 mb-1">57%</div>
              <Progress value={57} className="h-2 mb-2" />
              <p className="text-sm text-muted-foreground">13 of 23 tasks complete</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                Critical Path
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600 mb-1">2 Weeks</div>
              <p className="text-sm text-muted-foreground">Behind schedule</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Users className="h-4 w-4" />
                Active Teams
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground mb-1">6 Teams</div>
              <p className="text-sm text-muted-foreground">18 total members</p>
            </CardContent>
          </Card>
        </div>

        {/* Gantt Chart Visualization */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Interactive Gantt Chart
            </CardTitle>
            <CardDescription>Visual timeline with dependencies and critical path highlighting</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              {/* Timeline Header */}
              <div className="flex mb-4 text-sm">
                <div className="w-80 font-medium text-muted-foreground">Task</div>
                <div className="flex-1 grid grid-cols-12 gap-2 text-center text-muted-foreground">
                  <div>Jan</div>
                  <div>Feb</div>
                  <div>Mar</div>
                  <div>Apr</div>
                  <div>May</div>
                  <div>Jun</div>
                  <div>Jul</div>
                  <div>Aug</div>
                  <div>Sep</div>
                  <div>Oct</div>
                  <div>Nov</div>
                  <div>Dec</div>
                </div>
              </div>

              {/* Gantt Bars */}
              <div className="space-y-3">
                {/* Permits & Approvals */}
                <div className="flex items-center">
                  <div className="w-80 pr-4">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <span className="font-medium text-sm">Permits & Approvals</span>
                    </div>
                  </div>
                  <div className="flex-1 grid grid-cols-12 gap-2 h-8 items-center">
                    <div className="bg-green-500 h-4 rounded"></div>
                    <div className="bg-green-500 h-4 rounded"></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                  </div>
                </div>

                {/* Foundation */}
                <div className="flex items-center">
                  <div className="w-80 pr-4">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <span className="font-medium text-sm">Foundation</span>
                    </div>
                  </div>
                  <div className="flex-1 grid grid-cols-12 gap-2 h-8 items-center">
                    <div></div>
                    <div className="bg-green-500 h-4 rounded"></div>
                    <div className="bg-green-500 h-4 rounded"></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                  </div>
                </div>

                {/* Framing (At Risk) */}
                <div className="flex items-center">
                  <div className="w-80 pr-4">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                      <span className="font-medium text-sm">Framing</span>
                      <Badge variant="destructive" className="text-xs">At Risk</Badge>
                    </div>
                  </div>
                  <div className="flex-1 grid grid-cols-12 gap-2 h-8 items-center">
                    <div></div>
                    <div></div>
                    <div className="bg-red-500 h-4 rounded"></div>
                    <div className="bg-red-500 h-4 rounded"></div>
                    <div className="bg-red-400 h-4 rounded border-2 border-red-600"></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                  </div>
                </div>

                {/* Electrical Rough-in */}
                <div className="flex items-center">
                  <div className="w-80 pr-4">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-gray-500" />
                      <span className="font-medium text-sm">Electrical Rough-in</span>
                    </div>
                  </div>
                  <div className="flex-1 grid grid-cols-12 gap-2 h-8 items-center">
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div className="bg-gray-300 h-4 rounded border-2 border-dashed border-gray-400"></div>
                    <div className="bg-gray-300 h-4 rounded border-2 border-dashed border-gray-400"></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                  </div>
                </div>

                {/* Plumbing Rough-in */}
                <div className="flex items-center">
                  <div className="w-80 pr-4">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-gray-500" />
                      <span className="font-medium text-sm">Plumbing Rough-in</span>
                    </div>
                  </div>
                  <div className="flex-1 grid grid-cols-12 gap-2 h-8 items-center">
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div className="bg-gray-300 h-4 rounded border-2 border-dashed border-gray-400"></div>
                    <div className="bg-gray-300 h-4 rounded border-2 border-dashed border-gray-400"></div>
                    <div className="bg-gray-300 h-4 rounded border-2 border-dashed border-gray-400"></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                    <div></div>
                  </div>
                </div>
              </div>

              {/* Legend */}
              <div className="flex items-center gap-6 mt-6 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-green-500 rounded"></div>
                  <span>Completed</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-red-500 rounded"></div>
                  <span>At Risk</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-gray-300 rounded border-2 border-dashed border-gray-400"></div>
                  <span>Scheduled</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-red-600 bg-red-400 rounded"></div>
                  <span>Critical Path</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Task List with Details */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Detailed Task List
              </CardTitle>
              <CardDescription>Complete breakdown with status, assignments, and costs</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {tasks.map((task) => (
                  <div key={task.id} className={`p-4 rounded-lg border ${getStatusColor(task.status)}`}>
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(task.status)}
                        <span className="font-medium text-sm">{task.name}</span>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {task.progress}%
                      </Badge>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground mb-2">
                      <div>Duration: {task.duration}</div>
                      <div>Cost: {task.cost}</div>
                      <div>Start: {task.startDate}</div>
                      <div>End: {task.endDate}</div>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">{task.assignee}</span>
                      <Progress value={task.progress} className="w-20 h-1" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Critical Path Analysis
              </CardTitle>
              <CardDescription>Dependencies and bottlenecks affecting project timeline</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="h-4 w-4 text-red-500" />
                  <span className="font-medium text-red-700 dark:text-red-300 text-sm">Critical Delay</span>
                </div>
                <p className="text-sm text-red-600 dark:text-red-400 mb-2">
                  Framing phase is 2 weeks behind schedule due to weather delays
                </p>
                <p className="text-xs text-red-500">
                  Impact: All subsequent tasks will be delayed unless recovery actions are taken
                </p>
              </div>

              <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="h-4 w-4 text-orange-500" />
                  <span className="font-medium text-orange-700 dark:text-orange-300 text-sm">Dependency Chain</span>
                </div>
                <p className="text-sm text-orange-600 dark:text-orange-400 mb-2">
                  Electrical and plumbing rough-in waiting for framing completion
                </p>
                <p className="text-xs text-orange-500">
                  Potential parallel work opportunities to recover time
                </p>
              </div>

              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="h-4 w-4 text-blue-500" />
                  <span className="font-medium text-blue-700 dark:text-blue-300 text-sm">Recovery Plan</span>
                </div>
                <p className="text-sm text-blue-600 dark:text-blue-400 mb-2">
                  Add weekend crews and overlap electrical prep work
                </p>
                <p className="text-xs text-blue-500">
                  Estimated recovery: 1 week of the 2-week delay
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Feature Callout */}
        <div className="mt-8 p-6 bg-primary/5 border border-primary/20 rounded-lg">
          <div className="text-center">
            <h3 className="text-xl font-semibold text-foreground mb-2">
              Advanced Schedule Management for Construction
            </h3>
            <p className="text-muted-foreground mb-4">
              Interactive Gantt charts, critical path analysis, and dependency management 
              designed specifically for construction project timelines.
            </p>
            <Link href="/login">
              <Button size="lg">
                Start Planning Your Projects
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}