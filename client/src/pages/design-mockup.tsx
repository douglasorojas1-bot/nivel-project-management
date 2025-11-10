import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  DollarSign,
  LayoutDashboard,
  ArrowLeft,
  Target,
  Layers
} from "lucide-react";

export default function DesignMockup() {
  return (
    <div className="min-h-screen bg-background">
      {/* Simple Header */}
      <header className="bg-card shadow-sm border-b border-border">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-6">
              <Link href="/">
                <h1 className="text-2xl font-semibold text-primary cursor-pointer">Nivel</h1>
              </Link>
              <Link href="/dashboard">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-primary text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Page Title */}
        <div className="mb-8">
          <h2 className="text-3xl font-semibold text-foreground mb-2">
            Design Recommendations Mockup
          </h2>
          <p className="text-sm text-muted-foreground">
            Enterprise-grade UI patterns recommended for NIVEL
          </p>
        </div>

        {/* Tier 1: Executive Snapshot - KPIs Above the Fold */}
        <section className="mb-8">
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Tier 1: Executive Snapshot
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {/* KPI Card 1 */}
            <Card className="border border-border bg-card">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm font-medium text-muted-foreground">Portfolio Health</div>
                  <CheckCircle2 className="h-5 w-5 text-success" />
                </div>
                <div className="text-2xl font-semibold text-foreground mb-1">92%</div>
                <div className="flex items-center text-xs text-success">
                  <TrendingUp className="h-3 w-3 mr-1" />
                  <span>+5% vs last week</span>
                </div>
              </CardContent>
            </Card>

            {/* KPI Card 2 */}
            <Card className="border border-border bg-card">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm font-medium text-muted-foreground">Critical Issues</div>
                  <AlertTriangle className="h-5 w-5 text-warning" />
                </div>
                <div className="text-2xl font-semibold text-foreground mb-1">3</div>
                <div className="flex items-center text-xs text-muted-foreground">
                  <Clock className="h-3 w-3 mr-1" />
                  <span>2 require action today</span>
                </div>
              </CardContent>
            </Card>

            {/* KPI Card 3 */}
            <Card className="border border-border bg-card">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm font-medium text-muted-foreground">Budget Performance</div>
                  <DollarSign className="h-5 w-5 text-primary" />
                </div>
                <div className="text-2xl font-semibold text-foreground mb-1">0.98</div>
                <div className="flex items-center text-xs text-success">
                  <span>CPI (2% under budget)</span>
                </div>
              </CardContent>
            </Card>

            {/* KPI Card 4 */}
            <Card className="border border-border bg-card">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm font-medium text-muted-foreground">Schedule Index</div>
                  <TrendingDown className="h-5 w-5 text-error" />
                </div>
                <div className="text-2xl font-semibold text-foreground mb-1">0.87</div>
                <div className="flex items-center text-xs text-error">
                  <TrendingDown className="h-3 w-3 mr-1" />
                  <span>13% behind schedule</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Tier 2: Risk Triage Panel */}
        <section className="mb-8">
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            Tier 2: Priority Intelligence
          </h3>

          <Card className="border border-border bg-card">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Risk Triage</CardTitle>
                <Badge variant="outline" className="bg-error/10 text-error border-error/20">
                  3 Critical
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {/* Risk Item 1 */}
              <div className="flex items-center justify-between p-4 border-b border-border hover:bg-muted/30 transition-colors">
                <div className="flex items-start gap-3 flex-1">
                  <AlertTriangle className="h-5 w-5 text-error mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm text-foreground mb-1">
                      Foundation Work 15% Behind Schedule
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Brooklyn Heights Tower • Expected 65%, Actual 50%
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                  <Badge variant="outline" className="bg-error/10 text-error border-error/20 text-xs">
                    Critical
                  </Badge>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">2 days ago</span>
                </div>
              </div>

              {/* Risk Item 2 */}
              <div className="flex items-center justify-between p-4 border-b border-border hover:bg-muted/30 transition-colors">
                <div className="flex items-start gap-3 flex-1">
                  <AlertTriangle className="h-5 w-5 text-warning mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm text-foreground mb-1">
                      HVAC Installation Budget Overrun
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Manhattan Office Retrofit • $45K over allocated budget
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                  <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20 text-xs">
                    High
                  </Badge>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">5 days ago</span>
                </div>
              </div>

              {/* Risk Item 3 */}
              <div className="flex items-center justify-between p-4 hover:bg-muted/30 transition-colors">
                <div className="flex items-start gap-3 flex-1">
                  <Clock className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm text-foreground mb-1">
                      Permit Approval Pending Review
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Brooklyn Heights Tower • Electrical inspection scheduled
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                  <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-xs">
                    Medium
                  </Badge>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">1 week ago</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Design Principles */}
        <section className="mb-8">
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <LayoutDashboard className="h-5 w-5 text-primary" />
            Key Design Improvements
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="border border-border bg-card">
              <CardHeader>
                <CardTitle className="text-sm font-semibold">Simplified Typography</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground space-y-2">
                <p>• Single font family (Inter) instead of 3 fonts</p>
                <p>• Consistent font weights (400, 500, 600)</p>
                <p>• Clear hierarchy with size and weight only</p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardHeader>
                <CardTitle className="text-sm font-semibold">Neutral Background</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground space-y-2">
                <p>• Solid background color (no gradients)</p>
                <p>• Consistent card elevation with subtle shadows</p>
                <p>• Professional corporate aesthetic</p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardHeader>
                <CardTitle className="text-sm font-semibold">Progressive Disclosure</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground space-y-2">
                <p>• 3-tier information architecture</p>
                <p>• Most critical data above the fold</p>
                <p>• Details accessible via expansion/navigation</p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardHeader>
                <CardTitle className="text-sm font-semibold">Enhanced Accessibility</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground space-y-2">
                <p>• Icons + text labels (not color alone)</p>
                <p>• Clear status indicators with redundancy</p>
                <p>• High contrast for readability</p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Footer Note */}
        <div className="mt-8 p-4 bg-primary/5 border border-primary/20 rounded-lg">
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">Note:</strong> This mockup demonstrates recommended UI patterns 
            including executive KPI cards, risk triage panels, simplified typography, and cleaner visual hierarchy. 
            These patterns improve decision speed and align with enterprise standards from Asana, Monday.com, and Smartsheet.
          </p>
        </div>
      </main>
    </div>
  );
}
