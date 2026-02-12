// DEV/DEMO PAGE ONLY:
// Uses intentionally static/mock metrics for concept exploration.
import { Link } from "wouter";
import Navigation from "@/components/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { AlertTriangle, BarChart3, ClipboardCheck, ListChecks, Share2, TrendingUp, Gauge, Layers, Users } from "lucide-react";

const executiveKPIs = [
  {
    label: "Overall Health",
    value: "82 / 100",
    delta: "+4 pts vs last week",
    accent: "text-emerald-400",
  },
  {
    label: "Cost Efficiency (CPI)",
    value: "0.96",
    delta: "Stabilizing",
    accent: "text-amber-300",
  },
  {
    label: "Schedule Efficiency (SPI)",
    value: "0.91",
    delta: "Needs recovery plan",
    accent: "text-rose-300",
  },
  {
    label: "Active Risks",
    value: "2 Critical / 5 Total",
    delta: "Mitigation review at 2 PM",
    accent: "text-red-300",
  },
];

const riskAlerts = [
  {
    title: "Envelope waterproofing slip",
    impact: "-10 days",
    owner: "Field Ops",
    priority: "Critical",
  },
  {
    title: "Switchgear delivery variance",
    impact: "+$180K",
    owner: "Procurement",
    priority: "High",
  },
  {
    title: "Interior build-out crew gap",
    impact: "Needs staffing plan",
    owner: "Subcontractor PM",
    priority: "Medium",
  },
];

const readinessStreams = [
  { name: "Structural", status: "Green", progress: 86 },
  { name: "MEP", status: "Amber", progress: 64 },
  { name: "Finishes", status: "Red", progress: 42 },
];

const actionTasks = [
  { name: "Approve recovery budget", owner: "Finance", due: "Today" },
  { name: "Lock revised milestone", owner: "Scheduler", due: "Next stand-up" },
  { name: "Send stakeholder note", owner: "PMO", due: "EOD" },
];

const kpiHighlights = [
  { label: "Percent complete", value: "68%", detail: "+5 pts vs last week" },
  { label: "Budget used", value: "$12.4M / $18M", detail: "69% utilization" },
  { label: "Schedule status", value: "-11 days", detail: "Recovery in progress" },
];

const peerInsights = [
  { benchmark: "Peer SPI", value: "0.97", ours: "0.91" },
  { benchmark: "Peer CPI", value: "1.01", ours: "0.96" },
];

const priorityTone: Record<string, string> = {
  Critical: "bg-red-500/15 text-red-200 border border-red-500/40",
  High: "bg-amber-500/15 text-amber-200 border border-amber-500/40",
  Medium: "bg-sky-500/15 text-sky-200 border border-sky-500/40",
};

export default function DashboardDraft() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100">
      <header className="bg-slate-950/80 border-b border-white/5 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <h1 className="text-2xl font-semibold tracking-tight text-white">Nivel</h1>
            </Link>
            <Navigation />
          </div>
          <Badge variant="outline" className="border-slate-500 text-xs uppercase tracking-wide rounded-full">
            Concept Draft
          </Badge>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-10">
        <section>
          <p className="text-sm text-slate-400 uppercase tracking-[0.2em] mb-3">Executive dashboard</p>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-4xl font-semibold text-white">At-a-glance control room</h2>
              <p className="text-slate-400 mt-2 max-w-2xl">
                A single strip showing what changed since last touchpoint. Metrics stay flat, cards no longer stack.
              </p>
            </div>
            <Button variant="outline" className="rounded-full border-white/20 text-white">
              <Share2 className="mr-2 h-4 w-4" /> Share stakeholder view
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mt-6">
            {executiveKPIs.map((item) => (
              <Card key={item.label} className="bg-white/5 border-white/10">
                <CardHeader>
                  <CardDescription className="uppercase tracking-wide text-xs text-slate-400">{item.label}</CardDescription>
                  <CardTitle className={`text-2xl ${item.accent}`}>{item.value}</CardTitle>
                  <p className="text-sm text-slate-400">{item.delta}</p>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section>
          <div className="flex items-center gap-3 mb-4">
            <AlertTriangle className="h-5 w-5 text-amber-300" />
            <div>
              <h3 className="text-lg font-semibold text-white">Risk lane</h3>
              <p className="text-sm text-slate-400">Only surfaced issues, linked directly to task owners.</p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {riskAlerts.map((alert) => (
              <Card key={alert.title} className="bg-gradient-to-br from-slate-900 to-slate-800 border border-white/10">
                <CardHeader className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge className={`${priorityTone[alert.priority]} rounded-full text-xs px-3`}>{alert.priority}</Badge>
                    <span className="text-sm text-slate-400">{alert.impact}</span>
                  </div>
                  <CardTitle className="text-lg text-white">{alert.title}</CardTitle>
                  <CardDescription className="text-slate-400">Owner · {alert.owner}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="ghost" className="text-emerald-300 px-0">
                    Open task drawer →
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2 bg-white/5 border-white/10">
            <CardHeader className="flex justify-between items-start">
              <div>
                <CardDescription className="text-slate-400">Work execution lane</CardDescription>
                <CardTitle className="text-white text-2xl">Readiness + priority queue</CardTitle>
              </div>
              <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-200">Live</Badge>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-3 gap-4">
                {readinessStreams.map((stream) => (
                  <div key={stream.name} className="p-4 rounded-xl bg-slate-900/70 border border-white/5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-slate-400">{stream.name}</span>
                      <span className="text-xs text-slate-500">{stream.status}</span>
                    </div>
                    <div className="text-2xl text-white font-semibold">{stream.progress}%</div>
                    <Progress value={stream.progress} className="h-2 mt-3 bg-slate-800">
                      <div className="hidden" />
                    </Progress>
                  </div>
                ))}
              </div>

              <Separator className="bg-white/5" />

              <div className="space-y-3">
                {actionTasks.map((task) => (
                  <div key={task.name} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div>
                      <p className="text-white font-medium">{task.name}</p>
                      <p className="text-sm text-slate-400">Owner · {task.owner}</p>
                    </div>
                    <Badge variant="outline" className="rounded-full border-white/20 text-xs text-white">
                      {task.due}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <CardDescription className="text-slate-400">Action rail</CardDescription>
                <CardTitle className="text-white">One-tap tools</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button className="w-full justify-start bg-white text-slate-900">
                  <ClipboardCheck className="h-4 w-4 mr-2" /> Update progress
                </Button>
                <Button variant="secondary" className="w-full justify-start bg-emerald-500/20 text-emerald-100 border border-emerald-500/40">
                  <ListChecks className="h-4 w-4 mr-2" /> Add activity
                </Button>
                <Button variant="ghost" className="w-full justify-start text-slate-200">
                  <BarChart3 className="h-4 w-4 mr-2" /> Generate report snapshot
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/70 border border-white/10">
              <CardHeader>
                <CardDescription className="text-slate-400">Stakeholder timeline</CardDescription>
                <CardTitle className="text-white">Two items highlighted</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <p className="text-sm text-slate-300">Week 12</p>
                  <div className="p-3 rounded-lg bg-slate-800/80">
                    <p className="text-white font-medium">Close structural phase</p>
                    <p className="text-xs text-slate-400">Ready for executive sign-off</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-slate-300">Week 14</p>
                  <div className="p-3 rounded-lg bg-slate-800/80 border border-amber-500/40">
                    <p className="text-white font-medium">MEP turn-over</p>
                    <p className="text-xs text-amber-200">Requires recovery alignment</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="space-y-6">
          <div className="flex items-center gap-3">
            <Gauge className="h-5 w-5 text-sky-300" />
            <div>
              <h3 className="text-lg font-semibold text-white">Operational KPI Cards</h3>
              <p className="text-sm text-slate-400">Mirrors percent complete, budget usage, schedule status, and general project health tiles.</p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {kpiHighlights.map((kpi) => (
              <Card key={kpi.label} className="bg-gradient-to-b from-slate-900 to-slate-950 border border-white/5">
                <CardHeader>
                  <CardDescription className="uppercase tracking-wide text-xs text-slate-500">{kpi.label}</CardDescription>
                  <CardTitle className="text-3xl text-white">{kpi.value}</CardTitle>
                  <p className="text-sm text-slate-400">{kpi.detail}</p>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          <Card className="bg-white/5 border-white/10">
            <CardHeader>
              <CardDescription className="text-slate-400">Daily Dollar Meter</CardDescription>
              <CardTitle className="text-white text-2xl">$420K burn rate</CardTitle>
              <p className="text-sm text-slate-400">Projected finish cost: $18.7M</p>
            </CardHeader>
            <CardContent>
              <Progress value={72} className="h-3 bg-slate-800" />
              <p className="text-xs text-slate-500 mt-2">Against $580K daily allowance</p>
            </CardContent>
          </Card>

          <Card className="bg-white/5 border-white/10">
            <CardHeader>
              <CardDescription className="text-slate-400">Earned Value Analysis</CardDescription>
              <CardTitle className="text-white text-2xl">EV $11.8M · PV $12.5M</CardTitle>
              <p className="text-sm text-slate-400">CPI 0.96 · SPI 0.91</p>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Cost variance</span>
                <span className="text-red-300">-$520K</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Schedule variance</span>
                <span className="text-amber-300">-11 days</span>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/5 border-white/10">
            <CardHeader>
              <CardDescription className="text-slate-400">Schedule Outlook</CardDescription>
              <CardTitle className="text-white text-2xl">Finish: Nov 18</CardTitle>
              <p className="text-sm text-slate-400">Recovery window closes in 3 sprints</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-xs text-slate-400">
                <div className="flex items-center justify-between">
                  <span>Critical path</span>
                  <span className="text-amber-200">Structural → MEP → Fit-out</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Milestones at risk</span>
                  <span className="text-red-300">2</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <Card className="bg-white/5 border-white/10">
            <CardHeader className="flex items-start justify-between">
              <div>
                <CardDescription className="text-slate-400">Peer Performance Insight</CardDescription>
                <CardTitle className="text-white text-2xl">Where we stand</CardTitle>
              </div>
              <Layers className="h-5 w-5 text-slate-400" />
            </CardHeader>
            <CardContent className="space-y-3">
              {peerInsights.map((item) => (
                <div key={item.benchmark} className="flex items-center justify-between p-3 rounded-xl bg-slate-900/70">
                  <div>
                    <p className="text-sm text-slate-400">{item.benchmark}</p>
                    <p className="text-white text-lg font-semibold">Peers {item.value}</p>
                  </div>
                  <Badge variant="outline" className="rounded-full border-white/20 text-white">
                    Nivel {item.ours}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="bg-white/5 border-white/10">
            <CardHeader className="flex items-start justify-between">
              <div>
                <CardDescription className="text-slate-400">Subcontractor Scorecard</CardDescription>
                <CardTitle className="text-white text-2xl">Top partners</CardTitle>
              </div>
              <Users className="h-5 w-5 text-slate-400" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { name: "Northwind Structural", status: "On track", indicator: "Green" },
                { name: "Volt MEP", status: "Needs support", indicator: "Amber" },
                { name: "FinishCraft", status: "Recovery plan", indicator: "Red" },
              ].map((vendor) => (
                <div key={vendor.name} className="p-3 rounded-xl bg-slate-900/70 border border-white/5">
                  <p className="text-white font-medium">{vendor.name}</p>
                  <p className="text-sm text-slate-400">{vendor.status}</p>
                  <Badge variant="outline" className="mt-2 rounded-full border-white/20 text-xs text-white">
                    {vendor.indicator}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          <Card className="bg-white/5 border-white/10">
            <CardHeader>
              <CardDescription className="text-slate-400">Project Summary</CardDescription>
              <CardTitle className="text-white text-2xl">Downtown Campus</CardTitle>
              <p className="text-sm text-slate-400">Phase 2 · $18M budget</p>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-400">
              <div className="flex items-center justify-between">
                <span>Owner</span>
                <span className="text-white">Nivel PMO</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Next gate</span>
                <span className="text-white">Exec review 04/12</span>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/5 border-white/10">
            <CardHeader>
              <CardDescription className="text-slate-400">Risk Management Hub</CardDescription>
              <CardTitle className="text-white text-2xl">8 tracked risks</CardTitle>
              <p className="text-sm text-slate-400">2 critical · 3 high · 3 medium</p>
            </CardHeader>
            <CardContent>
              <Button variant="ghost" className="text-emerald-300 px-0">
                Open mitigation queue →
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-white/5 border-white/10">
            <CardHeader>
              <CardDescription className="text-slate-400">Activity List Snapshot</CardDescription>
              <CardTitle className="text-white text-2xl">152 tasks</CardTitle>
              <p className="text-sm text-slate-400">18 at-risk · 47 due this week</p>
            </CardHeader>
            <CardContent>
              <Button variant="ghost" className="text-slate-200 px-0">
                Open detailed list →
              </Button>
            </CardContent>
          </Card>
        </section>
      </main>

      {/**
       * Note: This mock uses placeholder data and simplified components.
       * It is for visual planning only; no production logic is wired yet.
       */}
    </div>
  );
}
