// DEV/DEMO PAGE ONLY:
// Uses intentionally static/mock task data for drawer preview behavior.
import { useMemo, useState } from "react";
import type { Task } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { formatDate } from "@/lib/date-utils";
import { cn, formatUserDisplay } from "@/lib/utils";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  Download,
  FolderSymlink,
  FlaskConical,
  GaugeCircle,
  MessageSquare,
  PenLine,
  RefreshCw,
  Share,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Trash2,
  UserPlus,
  Zap,
} from "lucide-react";

const buildTask = (overrides: Partial<Task> & Pick<Task, "id" | "name">): Task => ({
  id: overrides.id,
  projectId: overrides.projectId ?? 0,
  name: overrides.name,
  description: overrides.description ?? "Detailed description coming soon.",
  startDate: overrides.startDate ?? new Date(),
  endDate: overrides.endDate ?? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
  baselineStartDate: overrides.baselineStartDate ?? null,
  baselineEndDate: overrides.baselineEndDate ?? null,
  estimatedCost: overrides.estimatedCost ?? "0",
  actualCost: overrides.actualCost ?? "0",
  progressPercent: overrides.progressPercent ?? 0,
  status: overrides.status ?? "scheduled",
  statusOverride: overrides.statusOverride ?? null,
  dependencies: overrides.dependencies ?? null,
  assigneeId: overrides.assigneeId ?? null,
  phase: overrides.phase ?? "Other",
  contractor: overrides.contractor ?? "Preview Contractor",
  subcontractor: overrides.subcontractor ?? "Preview Subcontractor",
  lastModifiedById: overrides.lastModifiedById ?? null, // FK to users table
  lastModifiedAt: overrides.lastModifiedAt ?? new Date("2025-11-15T12:00:00Z"),
  createdAt: overrides.createdAt ?? new Date("2025-10-01T12:00:00Z"),
});

const mockTasks: Task[] = [
  buildTask({
    id: 9001,
    name: "Core concrete pour (levels 12–16)",
    description: "Post-tensioned core pour covering four levels with night-shift finishing crew.",
    startDate: new Date("2025-02-10T08:00:00Z"),
    endDate: new Date("2025-03-02T17:00:00Z"),
    baselineStartDate: new Date("2025-02-05T08:00:00Z"),
    baselineEndDate: new Date("2025-02-27T17:00:00Z"),
    estimatedCost: "820000",
    actualCost: "560000",
    progressPercent: 62,
    status: "active",
    phase: "Structural",
    contractor: "Summit Build Partners",
    subcontractor: "Skyline Concrete",
    dependencies: "8997,8998",
    lastModifiedById: 101, // Simulated user ID for Maya Patel
    lastModifiedAt: new Date("2025-11-10T13:45:00Z"),
  }),
  buildTask({
    id: 9002,
    name: "MEP rough-in — east podium",
    description: "Coordinated install for duct, hydronic, and electrical trunks feeding event floors.",
    startDate: new Date("2025-03-05T08:00:00Z"),
    endDate: new Date("2025-04-18T17:00:00Z"),
    baselineStartDate: new Date("2025-02-28T08:00:00Z"),
    baselineEndDate: new Date("2025-04-12T17:00:00Z"),
    estimatedCost: "640000",
    actualCost: "210000",
    progressPercent: 38,
    status: "at-risk",
    phase: "MEP",
    contractor: "Beacon Mechanical",
    subcontractor: "Vector Electrical",
    dependencies: "9001",
    lastModifiedById: 102, // Simulated user ID for Ivy Ramos
    lastModifiedAt: new Date("2025-11-17T09:12:00Z"),
  }),
  buildTask({
    id: 9003,
    name: "Facade mock-up approval",
    description: "Full-scale curtainwall mock-up with integrated lighting and ventilation louvers.",
    startDate: new Date("2025-01-15T08:00:00Z"),
    endDate: new Date("2025-01-29T17:00:00Z"),
    baselineStartDate: new Date("2025-01-12T08:00:00Z"),
    baselineEndDate: new Date("2025-01-26T17:00:00Z"),
    estimatedCost: "120000",
    actualCost: "118000",
    progressPercent: 100,
    status: "complete",
    phase: "Finishes",
    contractor: "Studio Forma",
    subcontractor: "GlassTech Systems",
    dependencies: "8990,8991",
    lastModifiedById: 103, // Simulated user ID for Noah Weiss
    lastModifiedAt: new Date("2025-11-01T17:18:00Z"),
  }),
];

type PreviewStakeholder = {
  name: string;
  role: string;
  initials: string;
  tone: "sky" | "violet" | "rose" | "amber" | "emerald";
  ownership: "Owner" | "Partner" | "Advisor";
};

type PreviewProfile = {
  subtitle: string;
  ownerTitle: string;
  briefing: {
    summary: string;
    stakeholders: PreviewStakeholder[];
    lastDecision: {
      summary: string;
      actor: string;
      time: string;
      channel: string;
    };
  };
  liveSituation: {
    timeline: {
      milestone: string;
      baselineDelta: string;
      health: "ahead" | "neutral" | "slipping";
      dependencies: string[];
      nextWindow: string;
    };
    risk: {
      schedule: number;
      budget: number;
      commentary: string;
    };
    readiness: {
      plan: number;
      actual: number;
    };
  };
  missionTimeline: { label: string; date: string; status: "locked" | "in-progress" | "pending" }[];
  executionPulse: {
    sliderValue: number;
    sliderPlan: number;
    updates: { time: string; note: string; author: string }[];
  };
  financialControl: {
    planned: number;
    actual: number;
    varianceDrivers: string[];
    latestExpense: { vendor: string; amount: number; note: string };
  };
  riskDesk: {
    items: { label: string; severity: "high" | "medium" | "low"; owner: string; due: string }[];
    decisionsNeeded: string[];
  };
  strategyLab: {
    scenario: string;
    outcome: string;
    levers: string[];
  };
  auditRail: { actor: string; action: string; time: string }[];
};

const taskProfiles: Record<number, PreviewProfile> = {
  9001: {
    subtitle: "Structural Phase · Summit Build Partners",
    ownerTitle: "Maya Patel · Structural Director",
    briefing: {
      summary:
        "Pumping window tightened to overnight hours only. Materials staging confirmed, but heat-blanket inventory is low. QA walk-through with the city is scheduled immediately after set.",
      stakeholders: [
        { name: "Maya Patel", role: "Structural Director", initials: "MP", tone: "sky", ownership: "Owner" },
        { name: "Jonas Reed", role: "Night Superintendent", initials: "JR", tone: "emerald", ownership: "Partner" },
        { name: "Emily Rhodes", role: "Quality Officer", initials: "ER", tone: "violet", ownership: "Advisor" },
      ],
      lastDecision: {
        summary: "Extended curing sequence approved with automated monitoring every four hours.",
        actor: "Emily Rhodes",
        time: "Nov 12, 08:40",
        channel: "Exec Safety Huddle",
      },
    },
    liveSituation: {
      timeline: {
        milestone: "Flight deck pour (Level 14)",
        baselineDelta: "+2 days vs baseline",
        health: "ahead",
        dependencies: ["MEP riser access", "Formwork strip crew"],
        nextWindow: "Night shift · Nov 18",
      },
      risk: {
        schedule: 68,
        budget: 42,
        commentary: "Schedule buffer holding after weekend double-crew. Budget pressure easing as overtime tapers.",
      },
      readiness: {
        plan: 58,
        actual: 62,
      },
    },
    missionTimeline: [
      { label: "Formwork close-out", date: "Nov 16", status: "in-progress" },
      { label: "City QA walk", date: "Nov 19", status: "pending" },
      { label: "PT stress + survey", date: "Nov 21", status: "pending" },
    ],
    executionPulse: {
      sliderValue: 62,
      sliderPlan: 58,
      updates: [
        { time: "07:45", note: "Crew B staged pumps on freight alley (zero conflict).", author: "Jonas Reed" },
        { time: "06:10", note: "Heat blankets inspected, 2 units flagged for rewire.", author: "Lena Ortiz" },
      ],
    },
    financialControl: {
      planned: 820000,
      actual: 560000,
      varianceDrivers: ["Night premium offset by shorter schedule", "Concrete index locked last quarter"],
      latestExpense: { vendor: "Skyline Concrete", amount: 120000, note: "Night pour materials + additives" },
    },
    riskDesk: {
      items: [
        { label: "Pump redundancy plan", severity: "medium", owner: "Summit Ops", due: "Nov 18 EOD" },
        { label: "QA inspector coverage", severity: "low", owner: "City Liaison", due: "Nov 19 06:00" },
      ],
      decisionsNeeded: ["Unlock overtime buffer for backup finishing crew", "Confirm drone inspection slot"],
    },
    strategyLab: {
      scenario: "What if we slip 1 pour window?",
      outcome: "Critical path impact limited to 0.5 days if prefabricated rebar cage arrives early.",
      levers: ["Prefabricated cage staging", "Night logistics concierge", "Union float utilization"],
    },
    auditRail: [
      { actor: "Maya Patel", action: "Adjusted progress to 62% (+4%)", time: "Nov 12 · 08:05" },
      { actor: "Jonas Reed", action: "Logged note: pump staging route locked", time: "Nov 12 · 06:50" },
      { actor: "Finance Bot", action: "Variance alert: $45K below plan", time: "Nov 11 · 17:10" },
    ],
  },
  9002: {
    subtitle: "MEP Phase · Beacon Mechanical",
    ownerTitle: "Ivy Ramos · Systems Lead",
    briefing: {
      summary:
        "Duct risers re-sequenced to avoid crane blackout windows. Electrical trunks arriving 48h later than planned; contingency path is staged but triggers labor stacking.",
      stakeholders: [
        { name: "Ivy Ramos", role: "Systems Lead", initials: "IR", tone: "rose", ownership: "Owner" },
        { name: "Carlos Mendes", role: "Electrical PM", initials: "CM", tone: "amber", ownership: "Partner" },
        { name: "Priya Shah", role: "Commissioning", initials: "PS", tone: "violet", ownership: "Advisor" },
      ],
      lastDecision: {
        summary: "Escalated to supplier to ship partial truckload tonight.",
        actor: "Carlos Mendes",
        time: "Nov 17, 11:20",
        channel: "Supply Chain Bridge",
      },
    },
    liveSituation: {
      timeline: {
        milestone: "Main riser install",
        baselineDelta: "-3 days vs baseline",
        health: "slipping",
        dependencies: ["Core pour access", "Electrical trunk delivery"],
        nextWindow: "Swing shift · Nov 20",
      },
      risk: {
        schedule: 34,
        budget: 61,
        commentary: "Schedule losing float. Budget still green but stacking labor will flip the indicator.",
      },
      readiness: {
        plan: 46,
        actual: 38,
      },
    },
    missionTimeline: [
      { label: "Duct riser mock", date: "Nov 15", status: "locked" },
      { label: "Electrical trunk delivery", date: "Nov 18", status: "in-progress" },
      { label: "Dry-fit podium chase", date: "Nov 22", status: "pending" },
    ],
    executionPulse: {
      sliderValue: 38,
      sliderPlan: 52,
      updates: [
        { time: "09:05", note: "Supplier confirmed split shipment ETA 48h.", author: "Carlos Mendes" },
        { time: "05:50", note: "BIM clash flagged at grid G12.", author: "Priya Shah" },
      ],
    },
    financialControl: {
      planned: 640000,
      actual: 210000,
      varianceDrivers: ["Prefab duct package locked at Q2 pricing", "Electrical trunks pending change order"],
      latestExpense: { vendor: "Vector Electrical", amount: 42000, note: "Trunk logistics deposit" },
    },
    riskDesk: {
      items: [
        { label: "Crane blackout overlap", severity: "high", owner: "Lift Ops", due: "Nov 18 14:00" },
        { label: "Labor stacking waiver", severity: "medium", owner: "HR Partner", due: "Nov 19 09:00" },
        { label: "Commissioning sequence", severity: "low", owner: "Priya Shah", due: "Nov 23 18:00" },
      ],
      decisionsNeeded: [
        "Approve partial overtime for dual crews",
        "Authorize alternate hoist route if trunks slip >48h",
      ],
    },
    strategyLab: {
      scenario: "If trunks miss Friday window",
      outcome: "Schedule impact = 4.5 days unless risers decouple from electrical QC.",
      levers: ["Decouple QC teams", "Weekend access waiver", "Supplier on-site rep"],
    },
    auditRail: [
      { actor: "Ivy Ramos", action: "Flagged schedule risk (red)", time: "Nov 17 · 11:35" },
      { actor: "Supply Bot", action: "Shipment ETA update received", time: "Nov 17 · 11:25" },
      { actor: "Carlos Mendes", action: "Escalated change order draft", time: "Nov 16 · 16:10" },
    ],
  },
  9003: {
    subtitle: "Envelope Phase · Studio Forma",
    ownerTitle: "Noah Weiss · Design Director",
    briefing: {
      summary:
        "Mock-up passed structural, lighting, and ventilation tests. Design board wants to capture video before we dismantle. Final punch with acoustics scheduled tomorrow.",
      stakeholders: [
        { name: "Noah Weiss", role: "Design Director", initials: "NW", tone: "violet", ownership: "Owner" },
        { name: "Sara Kim", role: "Facade PM", initials: "SK", tone: "emerald", ownership: "Partner" },
        { name: "Julian Ortiz", role: "Client Rep", initials: "JO", tone: "amber", ownership: "Advisor" },
      ],
      lastDecision: {
        summary: "Client approved louvers with brushed graphite finish.",
        actor: "Julian Ortiz",
        time: "Nov 03, 14:10",
        channel: "Design Stewardship Call",
      },
    },
    liveSituation: {
      timeline: {
        milestone: "Mock-up teardown",
        baselineDelta: "+1 day vs baseline",
        health: "ahead",
        dependencies: ["Acoustic punchlist", "Media capture"],
        nextWindow: "Nov 15 · Morning",
      },
      risk: {
        schedule: 92,
        budget: 88,
        commentary: "Ready for archive. Budget delta cushioned by vendor goodwill write-off.",
      },
      readiness: {
        plan: 98,
        actual: 100,
      },
    },
    missionTimeline: [
      { label: "Lighting verification", date: "Nov 10", status: "locked" },
      { label: "Acoustics punch", date: "Nov 14", status: "in-progress" },
      { label: "Archive + lessons", date: "Nov 18", status: "pending" },
    ],
    executionPulse: {
      sliderValue: 100,
      sliderPlan: 100,
      updates: [
        { time: "12:30", note: "Media capture scheduled with client brand team.", author: "Sara Kim" },
        { time: "08:40", note: "Louvers finish confirmed, no punch items.", author: "Noah Weiss" },
      ],
    },
    financialControl: {
      planned: 120000,
      actual: 118000,
      varianceDrivers: ["Vendor goodwill credit", "Shared crane with interiors team"],
      latestExpense: { vendor: "GlassTech Systems", amount: 8500, note: "Louver finish upgrade" },
    },
    riskDesk: {
      items: [{ label: "Documentation archiving", severity: "low", owner: "Studio Forma", due: "Nov 18 17:00" }],
      decisionsNeeded: ["Confirm whether to reuse lighting rig for phase 2 mock-up"],
    },
    strategyLab: {
      scenario: "Leverage mock-up data for operations",
      outcome: "Ventilation readings support energy credit application if we archive final telemetry.",
      levers: ["Telemetry archive", "Client showcase", "Fabrication playbook"],
    },
    auditRail: [
      { actor: "Automation Bot", action: "Archived punchlist (0 items)", time: "Nov 12 · 18:05" },
      { actor: "Noah Weiss", action: "Shared finish brief with client", time: "Nov 11 · 10:25" },
      { actor: "Finance Bot", action: "Variance settled (+$2K)", time: "Nov 10 · 07:30" },
    ],
  },
};

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const percent = (value: number) => `${Math.round(value)}%`;

const formatDuration = (start: Date | string, end: Date | string) => {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const diff = Math.max(endDate.getTime() - startDate.getTime(), 0);
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  return `${days} days`;
};

const statusTokens: Record<
  string,
  { label: string; ribbon: string; chip: string; glow: string; accent: string }
> = {
  active: {
    label: "Active",
    ribbon: "from-sky-500 via-cyan-400 to-emerald-300",
    chip: "bg-sky-500/20 text-sky-100 border-sky-300/40",
    glow: "shadow-[0_0_25px_rgba(14,165,233,0.6)]",
    accent: "text-sky-200",
  },
  "at-risk": {
    label: "At Risk",
    ribbon: "from-amber-500 via-orange-500 to-rose-500",
    chip: "bg-amber-500/20 text-amber-100 border-amber-300/40",
    glow: "shadow-[0_0_25px_rgba(251,191,36,0.6)]",
    accent: "text-amber-200",
  },
  complete: {
    label: "Complete",
    ribbon: "from-emerald-500 via-green-500 to-lime-400",
    chip: "bg-emerald-500/20 text-emerald-100 border-emerald-300/40",
    glow: "shadow-[0_0_25px_rgba(16,185,129,0.6)]",
    accent: "text-emerald-200",
  },
  scheduled: {
    label: "Scheduled",
    ribbon: "from-slate-500 via-blue-500 to-indigo-500",
    chip: "bg-slate-500/20 text-slate-100 border-slate-300/40",
    glow: "shadow-[0_0_25px_rgba(148,163,184,0.4)]",
    accent: "text-slate-200",
  },
};

export default function TaskDrawerPreview() {
  const [activeTaskId, setActiveTaskId] = useState<number>(mockTasks[0]?.id ?? 0);
  const activeTask = useMemo(
    () => mockTasks.find((task) => task.id === activeTaskId) ?? mockTasks[0],
    [activeTaskId],
  );
  const profile = taskProfiles[activeTask.id];
  const tokens = statusTokens[activeTask.status] ?? statusTokens["scheduled"];

  return (
    <div className="min-h-screen bg-slate-950 pb-24 pt-12 text-slate-100">
      <div className="mx-auto w-full max-w-6xl px-6 space-y-10">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-400">
            <Badge variant="outline" className="border-sky-400/40 bg-sky-400/10 text-sky-100">
              Preview Mode
            </Badge>
            <span>Enterprise drawer concept · executive fidelity</span>
          </div>
          <div>
            <h1 className="text-3xl font-semibold text-white">Task drawer redesign lab</h1>
            <p className="mt-2 text-base text-slate-400">
              A boardroom-ready framing of critical task intelligence. Toggle scenarios to stress-test the layout before
              wiring it into the production drawer.
            </p>
          </div>
          <div className="flex flex-col gap-3 text-sm text-slate-400 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-sky-300" />
              <span>Glass panels · power actions · contextual editing rails</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                className="border-white/20 bg-white/5 text-white"
                onClick={() => setActiveTaskId((prev) => prev)}
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Refresh preview
              </Button>
            </div>
          </div>
        </header>

        <Card className="border-white/10 bg-white/5 text-slate-100">
          <CardHeader>
            <CardTitle>Scenario switcher</CardTitle>
            <CardDescription className="text-slate-400">
              Compare healthy, at-risk, and archived milestones without touching live project data.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              {mockTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => setActiveTaskId(task.id)}
                  className={cn(
                    "rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition-all duration-300 hover:border-white/30 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300",
                    activeTaskId === task.id && "border-sky-400/70 bg-sky-400/10 shadow-[0_20px_60px_rgba(14,165,233,0.25)]",
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-base font-semibold text-white">{task.name}</p>
                    <Badge className={tokens.chip}>{statusTokens[task.status].label}</Badge>
                  </div>
                  <p className="mt-2 text-sm text-slate-400 line-clamp-3">{task.description}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>{task.phase}</span>
                    <span>•</span>
                    <span>{task.progressPercent}% complete</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {formatDate(task.startDate)} – {formatDate(task.endDate)}
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="rounded-2xl border border-dashed border-white/15 bg-white/5 p-5 text-sm text-slate-300">
          Concept-only surface. All edits, actions, and analytics remain in-memory so the production drawer stays
          untouched until we are ready.
        </div>

        <DrawerConcept task={activeTask} profile={profile} tokens={tokens} />
      </div>
    </div>
  );
}

function DrawerConcept({
  task,
  profile,
  tokens,
}: {
  task: Task;
  profile: PreviewProfile;
  tokens: { label: string; ribbon: string; chip: string; glow: string; accent: string };
}) {
  return (
    <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-white/5 shadow-[0_35px_120px_rgba(2,6,23,0.65)] backdrop-blur-2xl">
      <div className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", tokens.ribbon)} />
      <div className="relative space-y-10 p-8">
        <ExecutiveHeader task={task} profile={profile} tokens={tokens} />
        <PowerActionBar />
        <FusionMetricsRow task={task} profile={profile} />
        <HeroColumns task={task} profile={profile} tokens={tokens} />
        <LegacyFusionGrid task={task} />
        <ModularStack task={task} profile={profile} />
      </div>
    </div>
  );
}

function ExecutiveHeader({
  task,
  profile,
  tokens,
}: {
  task: Task;
  profile: PreviewProfile;
  tokens: { label: string; ribbon: string; chip: string; glow: string; accent: string };
}) {
  const actionButtons = [
    { label: "Assign Owner", icon: UserPlus },
    { label: "Escalate", icon: ShieldAlert },
    { label: "Share Brief", icon: Share },
    { label: "Edit", icon: PenLine },
    { label: "Delete", icon: Trash2 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Task intelligence card</p>
          <h2 className="mt-2 text-3xl font-semibold text-white">{task.name}</h2>
          <p className="mt-2 text-sm text-slate-400">{profile.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actionButtons.map(({ label, icon: Icon }) => (
            <Button
              key={label}
              variant="outline"
              size="sm"
              className="border-white/15 bg-white/5 text-white hover:border-white/40 hover:bg-white/15"
            >
              <Icon className="mr-2 h-3.5 w-3.5" />
              {label}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Badge className={cn("border px-5 py-1.5 text-sm uppercase tracking-wider", tokens.chip, tokens.glow)}>
          {tokens.label}
        </Badge>
        <span className={cn("text-sm font-medium", tokens.accent)}>{profile.ownerTitle}</span>
        <Separator orientation="vertical" className="h-6 bg-white/15" />
        <span className="text-xs uppercase tracking-[0.3em] text-slate-500">Status ribbon</span>
      </div>
    </div>
  );
}

function PowerActionBar() {
  const actions = [
    { label: "Assign Owner", icon: UserPlus, tone: "text-sky-200" },
    { label: "Escalate", icon: ShieldAlert, tone: "text-amber-200" },
    { label: "Request Update", icon: MessageSquare, tone: "text-violet-200" },
    { label: "Export PDF", icon: Download, tone: "text-emerald-200" },
  ];

  return (
    <div className="rounded-3xl border border-white/10 bg-gradient-to-r from-white/5 via-white/2 to-transparent p-4">
      <div className="flex flex-wrap items-center gap-2">
        {actions.map(({ label, icon: Icon, tone }) => (
          <button
            key={label}
            className={cn(
              "group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:border-white/40 hover:bg-white/15",
              tone,
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function FusionMetricsRow({ task, profile }: { task: Task; profile: PreviewProfile }) {
  const cards = [
    {
      label: "Progress Momentum",
      primary: percent(task.progressPercent),
      accent: `Plan ${percent(profile.executionPulse.sliderPlan)}`,
      detail: "Autofills from real-time field updates",
      barValue: task.progressPercent,
      tone: "from-sky-500/40 via-cyan-400/30 to-slate-900/60",
    },
    {
      label: "Budget Position",
      primary: currency.format(profile.financialControl.actual),
      accent: `Planned ${currency.format(profile.financialControl.planned)}`,
      detail: profile.financialControl.varianceDrivers[0],
      barValue: Math.min(
        100,
        (profile.financialControl.actual / Math.max(profile.financialControl.planned, 1)) * 100,
      ),
      tone: "from-amber-400/40 via-orange-400/30 to-slate-900/60",
    },
    {
      label: "Schedule Window",
      primary: formatDuration(task.startDate, task.endDate),
      accent: profile.liveSituation.timeline.baselineDelta,
      detail: profile.liveSituation.timeline.nextWindow,
      barValue: Math.min(100, profile.liveSituation.readiness.plan),
      tone: "from-purple-500/30 via-indigo-500/30 to-slate-900/60",
    },
    {
      label: "Risk Signature",
      primary: `${percent(profile.liveSituation.risk.schedule)} · ${percent(profile.liveSituation.risk.budget)}`,
      accent: "Schedule vs Budget pulse",
      detail: profile.liveSituation.risk.commentary,
      barValue: profile.liveSituation.risk.schedule,
      tone: "from-rose-500/30 via-red-500/30 to-slate-900/60",
    },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className={cn(
            "rounded-3xl border border-white/10 bg-gradient-to-br p-5 shadow-inner shadow-white/5",
            card.tone,
          )}
        >
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{card.label}</p>
          <p className="mt-3 text-2xl font-semibold text-white">{card.primary}</p>
          <p className="text-xs text-slate-300">{card.accent}</p>
          <div className="mt-4 h-2 rounded-full bg-white/10">
            <div
              className="h-2 rounded-full bg-white/70 transition-all"
              style={{ width: `${Math.min(100, Math.max(card.barValue, 0))}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-slate-200">{card.detail}</p>
        </div>
      ))}
    </div>
  );
}

function HeroColumns({ task, profile, tokens }: { task: Task; profile: PreviewProfile; tokens: any }) {
  const healthLabel =
    profile.liveSituation.timeline.health === "ahead"
      ? "Ahead of plan"
      : profile.liveSituation.timeline.health === "neutral"
      ? "On track"
      : "Slipping";
  const healthColor =
    profile.liveSituation.timeline.health === "ahead"
      ? "text-emerald-200 bg-emerald-500/10"
      : profile.liveSituation.timeline.health === "slipping"
      ? "text-amber-200 bg-amber-500/10"
      : "text-sky-200 bg-sky-500/10";

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-[28px] border border-white/10 bg-white/5 p-6 shadow-inner shadow-white/5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-500">Briefing</h3>
          <span className="text-xs text-slate-400">Inline intelligence</span>
        </div>
        <div className="mt-4 space-y-6">
          <div className="group relative rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-sm leading-relaxed text-slate-200">{profile.briefing.summary}</p>
            <div className="pointer-events-none absolute bottom-4 right-4 flex gap-2 opacity-0 transition group-hover:opacity-100">
              <Button size="sm" variant="outline" className="border-white/15 bg-slate-900/40 text-slate-200">
                Cancel
              </Button>
              <Button size="sm" className="bg-white/80 text-slate-900 hover:bg-white">
                Save
              </Button>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-500">Stakeholders</p>
            <div className="mt-3 flex flex-wrap gap-3">
              {profile.briefing.stakeholders.map((stakeholder) => (
                <div
                  key={stakeholder.name}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2"
                >
                  <Avatar className="h-9 w-9 border border-white/30 bg-slate-900">
                    <AvatarFallback>{stakeholder.initials}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm text-white">{stakeholder.name}</p>
                    <p className="text-xs text-slate-400">
                      {stakeholder.role} · {stakeholder.ownership}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-gradient-to-r from-white/10 to-white/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">Last decision</p>
            <p className="mt-2 text-sm text-white">{profile.briefing.lastDecision.summary}</p>
            <p className="mt-1 text-xs text-slate-400">
              {profile.briefing.lastDecision.actor} · {profile.briefing.lastDecision.time} ·{" "}
              {profile.briefing.lastDecision.channel}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-[28px] border border-white/10 bg-gradient-to-b from-white/10 to-transparent p-6 shadow-inner shadow-white/5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-500">Live situation</p>
            <h3 className="text-lg font-semibold text-white">Timeline · Risk · Readiness</h3>
          </div>
          <div className={cn("rounded-full px-3 py-1 text-xs font-semibold", healthColor)}>{healthLabel}</div>
        </div>
        <div className="mt-6 space-y-6">
          <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
            <div className="flex items-center justify-between text-sm text-slate-300">
              <span>{profile.liveSituation.timeline.milestone}</span>
              <span className="text-emerald-200">{profile.liveSituation.timeline.nextWindow}</span>
            </div>
            <p className="mt-3 text-xs uppercase tracking-[0.3em] text-slate-500">
              {profile.liveSituation.timeline.baselineDelta}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-400">
              {profile.liveSituation.timeline.dependencies.map((dependency) => (
                <span
                  key={dependency}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-slate-200"
                >
                  {dependency}
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <MiniDial label="Schedule risk" value={profile.liveSituation.risk.schedule} tone="205,100%,72%" />
            <MiniDial label="Budget risk" value={profile.liveSituation.risk.budget} tone="32,94%,68%" />
            <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
              <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Readiness</p>
              <div className="mt-3">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Plan {profile.liveSituation.readiness.plan}%</span>
                  <span>Actual {profile.liveSituation.readiness.actual}%</span>
                </div>
                <div className="mt-2 space-y-2">
                  <Progress value={profile.liveSituation.readiness.plan} className="h-1.5 bg-white/10" />
                  <Progress value={profile.liveSituation.readiness.actual} className="h-2 bg-white/10" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function MiniDial({ label, value, tone }: { label: string; value: number; tone: string }) {
  const gradient = `conic-gradient(hsl(${tone}) ${value * 3.6}deg, rgba(15,23,42,0.7) ${value * 3.6}deg)`;

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4 text-center">
      <div
        className="mx-auto h-24 w-24 rounded-full border border-white/10 p-0.5"
        style={{ background: "radial-gradient(circle at 30% 30%, rgba(255,255,255,0.15), transparent)" }}
      >
        <div className="flex h-full w-full items-center justify-center rounded-full bg-slate-950">
          <div className="relative h-20 w-20 rounded-full bg-slate-900">
            <div
              className="absolute inset-0 rounded-full"
              style={{ backgroundImage: gradient, transition: "0.6s ease" }}
            />
            <div className="absolute inset-2 flex items-center justify-center rounded-full bg-slate-950 text-xl font-semibold text-white">
              {value}%
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs uppercase tracking-[0.3em] text-slate-500">{label}</p>
    </div>
  );
}

function LegacyFusionGrid({ task }: { task: Task }) {
  return (
    <section className="rounded-[28px] border border-white/10 bg-white/5 p-6 shadow-inner shadow-white/5">
      <div className="flex items-center gap-3">
        <div className="rounded-full border border-white/10 bg-slate-950/40 p-2">
          <PenLine className="h-4 w-4 text-slate-200" />
        </div>
        <h4 className="text-lg font-semibold text-white">Live edit surfaces (from current drawer)</h4>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-slate-950/40 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Description</p>
            <Button
              size="sm"
              variant="outline"
              className="border-white/15 bg-slate-900/40 text-slate-100 hover:border-white/40 hover:bg-white/10"
            >
              Edit
            </Button>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-200">{task.description}</p>
          <p className="mt-4 text-xs text-slate-500">
            Last touched by {formatUserDisplay(null, task.lastModifiedById, "Preview Team")} ·{" "}
            {task.lastModifiedAt ? formatDate(task.lastModifiedAt) : "Nov 2025"}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/10 to-transparent p-5">
          <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Timeline</p>
          <div className="mt-3 space-y-3 text-sm">
            <div className="flex items-center justify-between text-slate-300">
              <span>Start</span>
              <span className="text-white">{formatDate(task.startDate)}</span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span>End</span>
              <span className="text-white">{formatDate(task.endDate)}</span>
            </div>
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-slate-400">
              <span>Duration</span>
              <span>{formatDuration(task.startDate, task.endDate)}</span>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-5 lg:col-span-3 xl:col-span-1">
          <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Partners</p>
          <div className="mt-3 space-y-3 text-sm text-slate-200">
            <div className="flex items-center justify-between">
              <span>Phase</span>
              <Badge className="border-white/10 bg-white/10 text-white">{task.phase}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>Contractor</span>
              <span>{task.contractor || "Unassigned"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Subcontractor</span>
              <span>{task.subcontractor || "Unassigned"}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ModularStack({ task, profile }: { task: Task; profile: PreviewProfile }) {
  return (
    <div className="space-y-6">
      <ModuleCard title="Mission Timeline" icon={<FolderSymlink className="h-4 w-4 text-sky-200" />}>
        <div className="grid gap-4 md:grid-cols-3">
          {profile.missionTimeline.map((event) => (
            <div
              key={event.label}
              className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-inner shadow-white/5"
            >
              <p className="text-sm text-white">{event.label}</p>
              <p className="text-xs text-slate-400">{event.date}</p>
              <Badge className="mt-3 border border-white/10 bg-white/5 text-xs uppercase tracking-wide">
                {event.status}
              </Badge>
            </div>
          ))}
        </div>
      </ModuleCard>

      <ModuleCard title="Execution Pulse" icon={<Activity className="h-4 w-4 text-emerald-200" />}>
        <div className="grid gap-6 md:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Progress vs plan</p>
            <div className="mt-4 flex flex-col gap-4">
              <div>
                <Slider value={[profile.executionPulse.sliderValue]} max={100} step={1} className="w-full" />
                <div className="mt-2 flex justify-between text-xs text-slate-400">
                  <span>Actual {profile.executionPulse.sliderValue}%</span>
                  <span>Plan {profile.executionPulse.sliderPlan}%</span>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-slate-300">
                <p>Trust-grade edit surface anchored bottom-right.</p>
                <div className="mt-3 flex justify-end gap-2">
                  <Button variant="outline" size="sm" className="border-white/15 bg-slate-900/60 text-slate-300">
                    Cancel
                  </Button>
                  <Button size="sm" className="bg-sky-400 text-slate-900 hover:bg-sky-300">
                    Save
                  </Button>
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            {profile.executionPulse.updates.map((update) => (
              <div key={update.time} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs text-slate-400">{update.time} · {update.author}</p>
                <p className="mt-2 text-sm text-white">{update.note}</p>
              </div>
            ))}
          </div>
        </div>
      </ModuleCard>

      <ModuleCard title="Financial Control" icon={<GaugeCircle className="h-4 w-4 text-amber-200" />}>
        <div className="grid gap-6 md:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-5">
            <div className="flex items-center justify-between text-sm text-slate-300">
              <span>Planned</span>
              <span>{currency.format(profile.financialControl.planned)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm text-white">
              <span>Actual</span>
              <span>{currency.format(profile.financialControl.actual)}</span>
            </div>
            <div className="mt-4 space-y-2 text-sm text-slate-300">
              {profile.financialControl.varianceDrivers.map((driver) => (
                <div key={driver} className="flex items-start gap-2">
                  <ArrowRight className="mt-1 h-3 w-3 text-slate-500" />
                  <span>{driver}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Latest expense</p>
            <p className="mt-2 text-lg font-semibold text-white">
              {currency.format(profile.financialControl.latestExpense.amount)}
            </p>
            <p className="text-sm text-slate-300">{profile.financialControl.latestExpense.vendor}</p>
            <p className="mt-2 text-xs text-slate-400">{profile.financialControl.latestExpense.note}</p>
          </div>
        </div>
      </ModuleCard>

      <ModuleCard title="Risk Desk" icon={<AlertTriangle className="h-4 w-4 text-rose-200" />}>
        <div className="grid gap-4 md:grid-cols-3">
          {profile.riskDesk.items.map((risk) => (
            <div key={risk.label} className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
              <p className="text-sm text-white">{risk.label}</p>
              <p className="text-xs text-slate-400">{risk.owner}</p>
              <Badge className="mt-3 border border-white/10 bg-white/5 text-xs uppercase tracking-wide">
                {risk.severity} · {risk.due}
              </Badge>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-200">
          <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Decisions needed</p>
          <ul className="mt-2 space-y-2">
            {profile.riskDesk.decisionsNeeded.map((decision) => (
              <li key={decision} className="flex items-start gap-2">
                <ClipboardList className="mt-0.5 h-4 w-4 text-slate-400" />
                <span>{decision}</span>
              </li>
            ))}
          </ul>
        </div>
      </ModuleCard>

      <ModuleCard title="Strategy Lab" icon={<FlaskConical className="h-4 w-4 text-fuchsia-200" />}>
        <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
          <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Scenario</p>
            <p className="mt-2 text-base text-white">{profile.strategyLab.scenario}</p>
            <p className="mt-3 text-sm text-slate-300">{profile.strategyLab.outcome}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Action levers</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {profile.strategyLab.levers.map((lever) => (
                <span key={lever} className="rounded-full border border-white/10 bg-slate-950/40 px-4 py-1 text-white">
                  <Zap className="mr-2 inline h-3 w-3 text-amber-300" />
                  {lever}
                </span>
              ))}
            </div>
          </div>
        </div>
      </ModuleCard>

      <ModuleCard title="Audit Rail" icon={<TrendingUp className="h-4 w-4 text-cyan-200" />}>
        <div className="overflow-hidden rounded-2xl border border-white/10">
          <div className="divide-y divide-white/5 bg-slate-950/50 text-sm">
            {profile.auditRail.map((entry) => (
              <div key={`${entry.actor}-${entry.time}`} className="flex items-center justify-between px-5 py-4 text-slate-200">
                <div>
                  <p className="font-medium text-white">{entry.actor}</p>
                  <p className="text-xs text-slate-400">{entry.action}</p>
                </div>
                <span className="text-xs text-slate-500">{entry.time}</span>
              </div>
            ))}
          </div>
        </div>
      </ModuleCard>
    </div>
  );
}

function ModuleCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[28px] border border-white/10 bg-white/5 p-6 shadow-inner shadow-white/5">
      <div className="flex items-center gap-3">
        <div className="rounded-full border border-white/10 bg-slate-950/40 p-2">{icon}</div>
        <h4 className="text-lg font-semibold text-white">{title}</h4>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

