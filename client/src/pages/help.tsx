import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import Navigation from "@/components/navigation";
import {
  HelpCircle,
  Send,
  Search,
  Book,
  MessageCircle,
  Clock,
  CheckCircle,
  AlertTriangle,
  FileText,
  Video,
  Download,
  FolderPlus,
  ListChecks,
  BarChart3,
  FileOutput,
  Shield,
  Users,
  Bell,
  Plug,
  DollarSign,
  ArrowRight,
  PlayCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { requestOnboardingTour } from "@/components/onboarding-tour";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from "recharts";

// ---------------------------------------------------------------------------
// Chart data for help page illustrations
// ---------------------------------------------------------------------------
const evmChartData = [
  { month: "Jan", pv: 20, ev: 15, ac: 25 },
  { month: "Mar", pv: 80, ev: 55, ac: 90 },
  { month: "May", pv: 180, ev: 140, ac: 195 },
  { month: "Jul", pv: 300, ev: 250, ac: 320 },
  { month: "Sep", pv: 410, ev: 360, ac: 430 },
  { month: "Nov", pv: 480, ev: 430, ac: 475 },
  { month: "Dec", pv: 500, ev: 460, ac: 500 },
];

const budgetChartData = [
  { name: "Estimated Budget", amount: 500000 },
  { name: "Actual Spent", amount: 325000 },
  { name: "Remaining", amount: 175000 },
];
const BUDGET_COLORS = ["#6366f1", "#22c55e", "#f59e0b"];
const ICON_CLASS = "stroke-[2.2]";
const HEADER_ICON_CLASS = `h-5 w-5 text-primary ${ICON_CLASS}`;
const CATEGORY_ICON_CLASS = `h-3.5 w-3.5 ${ICON_CLASS}`;

// ---------------------------------------------------------------------------
// Rich FAQ answer helper — renders JSX so we can use bold, lists, etc.
// ---------------------------------------------------------------------------
interface FaqItem {
  id: string;
  question: string;
  answer: ReactNode;
  category: string;
  searchText: string; // plain-text mirror for search filtering
}

const faqData: FaqItem[] = [
  {
    id: "getting-started",
    question: "How do I create my first project in Nivel?",
    category: "Getting Started",
    searchText:
      "create first project navigate Projects page click New Project name description location dates budget activities",
    answer: (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>Follow these four steps to set up your first project:</p>
        <ol className="list-decimal list-inside space-y-2 ml-1">
          <li>
            Open the <strong>Projects</strong> page from the top navigation bar.
          </li>
          <li>
            Click the <strong>New Project</strong> button in the upper-right
            corner.
          </li>
          <li>
            Fill in the project details — <strong>name</strong>,{" "}
            <strong>description</strong>, <strong>location</strong>,{" "}
            <strong>start / end dates</strong>, and{" "}
            <strong>total budget</strong>.
          </li>
          <li>
            Once saved, you will land on the <strong>Project Dashboard</strong>{" "}
            where you can add activities, assign team members, and start
            tracking progress.
          </li>
        </ol>
        <p className="text-muted-foreground">
          Tip: you can always edit project details later from the project
          settings.
        </p>
      </div>
    ),
  },
  {
    id: "task-management",
    question: "How do I add and manage activities within a project?",
    category: "Project Management",
    searchText:
      "add manage activities tasks project dashboard phases status scheduling progress scheduled active complete at-risk",
    answer: (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>
          Activities (also called tasks) are the building blocks of your project
          schedule.
        </p>
        <ol className="list-decimal list-inside space-y-2 ml-1">
          <li>
            Open a project and click <strong>Add Activity</strong>.
          </li>
          <li>
            Enter a <strong>name</strong>, <strong>description</strong>,{" "}
            <strong>start / end dates</strong>, and an{" "}
            <strong>estimated cost</strong>.
          </li>
          <li>
            Assign a <strong>phase</strong> (e.g. Planning, Structural, MEP,
            Finishes) to group related work.
          </li>
          <li>
            As you add activities in sequence, Nivel <strong>automatically determines scheduling relationships</strong> and
            calculates the critical path to flag potential conflicts.
          </li>
        </ol>
        <p>
          Each activity has a <strong>status</strong> that updates as work
          progresses:
        </p>
        <div className="flex flex-wrap gap-2 mt-1">
          <Badge variant="outline" className="text-xs">Scheduled</Badge>
          <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">Active</Badge>
          <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">Complete</Badge>
          <Badge variant="outline" className="text-xs bg-amber-50 text-amber-700 border-amber-200">At-Risk</Badge>
        </div>
        {/* ── Mini Gantt Diagram ── */}
        <div className="rounded-lg border bg-muted/30 p-4 mt-2">
          <p className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wide">
            Example: Project Phases & Scheduling
          </p>
          <svg viewBox="0 0 480 148" className="w-full" aria-label="Gantt chart showing four sequential project phases">
            <defs>
              <marker id="gantt-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
              </marker>
            </defs>
            {/* Alternating row backgrounds */}
            <rect x="0" y="14" width="480" height="30" rx="4" fill="currentColor" fillOpacity="0.02" />
            <rect x="0" y="74" width="480" height="30" rx="4" fill="currentColor" fillOpacity="0.02" />
            {/* Row labels */}
            <text x="14" y="34" fontSize="12" fontWeight="600" className="fill-foreground">Planning</text>
            <text x="14" y="64" fontSize="12" fontWeight="600" className="fill-foreground">Structural</text>
            <text x="14" y="94" fontSize="12" fontWeight="600" className="fill-foreground">MEP</text>
            <text x="14" y="124" fontSize="12" fontWeight="600" className="fill-foreground">Finishes</text>
            {/* Grid lines */}
            {[44, 74, 104].map((y) => (
              <line key={y} x1="95" y1={y} x2="470" y2={y} stroke="currentColor" strokeOpacity="0.06" />
            ))}
            {/* Phase bars */}
            <rect x="100" y="22" width="90" height="22" rx="6" fill="#6366f1" fillOpacity="0.85" />
            <rect x="205" y="52" width="105" height="22" rx="6" fill="#3b82f6" fillOpacity="0.85" />
            <rect x="320" y="82" width="85" height="22" rx="6" fill="#f59e0b" fillOpacity="0.85" />
            <rect x="410" y="112" width="55" height="22" rx="6" fill="#22c55e" fillOpacity="0.85" />
            {/* Bar labels */}
            <text x="145" y="37" textAnchor="middle" fontSize="10" fill="white" fontWeight="600">Jan – Feb</text>
            <text x="258" y="67" textAnchor="middle" fontSize="10" fill="white" fontWeight="600">Mar – May</text>
            <text x="362" y="97" textAnchor="middle" fontSize="10" fill="white" fontWeight="600">Jun – Jul</text>
            <text x="438" y="127" textAnchor="middle" fontSize="10" fill="white" fontWeight="600">Aug</text>
            {/* Dependency arrows (L-shaped connectors) */}
            <path d="M190,33 L197,33 L197,63 L205,63" fill="none" stroke="#94a3b8" strokeWidth="1.5" markerEnd="url(#gantt-arrow)" />
            <path d="M310,63 L315,63 L315,93 L320,93" fill="none" stroke="#94a3b8" strokeWidth="1.5" markerEnd="url(#gantt-arrow)" />
            <path d="M405,93 L407,93 L407,123 L410,123" fill="none" stroke="#94a3b8" strokeWidth="1.5" markerEnd="url(#gantt-arrow)" />
          </svg>
        </div>
        <p className="text-muted-foreground">
          You can update progress percentages and actual costs at any time from
          the activity detail view.
        </p>
      </div>
    ),
  },
  {
    id: "earned-value",
    question: "What is Earned Value Management and how does Nivel calculate it?",
    category: "Analytics",
    searchText:
      "earned value management EVM planned value PV earned value EV actual cost AC SPI CPI schedule performance cost performance",
    answer: (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>
          <strong>Earned Value Management (EVM)</strong> is a standard method for
          measuring project performance by comparing what was planned, what has
          been accomplished, and what has actually been spent.
        </p>
        <p>Nivel automatically calculates three core values:</p>
        <ul className="space-y-2 ml-1">
          <li>
            <strong>Planned Value (PV)</strong> — the budgeted cost of work that
            should be completed by today according to the schedule.
          </li>
          <li>
            <strong>Earned Value (EV)</strong> — the budgeted cost of work
            actually completed. Calculated as{" "}
            <code className="text-xs bg-muted px-1 py-0.5 rounded">
              % complete x budget
            </code>{" "}
            for each activity.
          </li>
          <li>
            <strong>Actual Cost (AC)</strong> — the real money spent so far on
            completed work.
          </li>
        </ul>
        {/* ── S-Curve Diagram (Recharts) ── */}
        <div className="rounded-lg border bg-muted/30 p-4 mt-2">
          <p className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wide">
            Earned Value S-Curve
          </p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={evmChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={{ strokeOpacity: 0.2 }} />
                <YAxis fontSize={11} tickLine={false} axisLine={{ strokeOpacity: 0.2 }} tickFormatter={(v: number) => `$${v}k`} width={50} />
                <Tooltip
                  formatter={(value: number, name: string) => [`$${value}k`, name]}
                  contentStyle={{ borderRadius: "8px", fontSize: "12px", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
                  labelStyle={{ fontWeight: 600, marginBottom: 4 }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />
                <Line type="monotone" dataKey="pv" name="Planned Value (PV)" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3, strokeWidth: 0 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="ev" name="Earned Value (EV)" stroke="#22c55e" strokeWidth={2.5} dot={{ r: 3, strokeWidth: 0 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="ac" name="Actual Cost (AC)" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 3, strokeWidth: 0 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="flex gap-6 mt-2 text-[11px] text-muted-foreground justify-center">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2 h-2 rounded-full bg-red-500" />
              AC above PV = Over budget
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2 h-2 rounded-full bg-green-500" />
              EV below PV = Behind schedule
            </span>
          </div>
        </div>
        <p>From these, Nivel derives two key performance indexes:</p>
        <div className="grid grid-cols-2 gap-3 mt-1">
          <div className="rounded-lg border p-3">
            <p className="font-semibold text-foreground">SPI</p>
            <p className="text-xs text-muted-foreground">
              Schedule Performance Index = EV / PV
            </p>
            <p className="text-xs mt-1">
              <strong>&gt; 1.0</strong> = ahead of schedule
              <br />
              <strong>&lt; 1.0</strong> = behind schedule
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="font-semibold text-foreground">CPI</p>
            <p className="text-xs text-muted-foreground">
              Cost Performance Index = EV / AC
            </p>
            <p className="text-xs mt-1">
              <strong>&gt; 1.0</strong> = under budget
              <br />
              <strong>&lt; 1.0</strong> = over budget
            </p>
          </div>
        </div>
        <p className="text-muted-foreground">
          These metrics are calculated in real-time and displayed on every
          project dashboard.
        </p>
      </div>
    ),
  },
  {
    id: "budget-tracking",
    question: "How do I track project budgets and costs?",
    category: "Budget Management",
    searchText:
      "track project budgets costs estimated actual variance alerts change orders spending",
    answer: (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>Nivel tracks budgets through a simple three-step flow:</p>
        <ol className="list-decimal list-inside space-y-2 ml-1">
          <li>
            <strong>Estimate</strong> — Set an <em>estimated cost</em> for each
            activity when you create it. The project total budget is set at the
            project level.
          </li>
          <li>
            <strong>Record actuals</strong> — As work is performed, update the{" "}
            <em>actual cost</em> on each activity. Nivel logs every change so
            you have a full audit trail.
          </li>
          <li>
            <strong>Review variances</strong> — The dashboard shows real-time{" "}
            <em>cost variance</em> (budget vs. actual) and the{" "}
            <em>Cost Performance Index (CPI)</em> so you can spot overruns
            early.
          </li>
        </ol>
        {/* ── Budget Bar Diagram (Recharts) ── */}
        <div className="rounded-lg border bg-muted/30 p-4 mt-2">
          <p className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wide">
            Budget vs. Actual at a Glance
          </p>
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budgetChartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
                <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={{ strokeOpacity: 0.2 }} />
                <YAxis fontSize={11} tickLine={false} axisLine={{ strokeOpacity: 0.2 }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} width={55} />
                <Tooltip
                  formatter={(value: number) => [`$${value.toLocaleString()}`, "Amount"]}
                  contentStyle={{ borderRadius: "8px", fontSize: "12px", border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
                  labelStyle={{ fontWeight: 600, marginBottom: 4 }}
                />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {budgetChartData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={BUDGET_COLORS[index % BUDGET_COLORS.length]} fillOpacity={0.85} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-center text-xs font-semibold text-emerald-600 mt-2">
            Variance: +$175,000 under budget &middot; CPI = 1.54
          </p>
        </div>
        <p>
          <strong>Change Orders</strong> let you formally document scope or
          budget adjustments. They flow through a draft → pending → approved /
          rejected lifecycle and automatically update the approved project
          budget.
        </p>
      </div>
    ),
  },
  {
    id: "team-collaboration",
    question: "How do I add team members and manage permissions?",
    category: "Team Management",
    searchText:
      "add team members manage permissions roles Admin Manager Contributor Viewer invite users access",
    answer: (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>
          Nivel uses <strong>role-based access control</strong> so every team
          member sees exactly what they need.
        </p>
        <div className="space-y-2 mt-1">
          <div className="flex items-start gap-2">
            <Badge className="text-xs bg-purple-100 text-purple-700 border-purple-200 shrink-0">Admin</Badge>
            <span>Full access — create projects, manage users, approve budgets, configure settings.</span>
          </div>
          <div className="flex items-start gap-2">
            <Badge className="text-xs bg-blue-100 text-blue-700 border-blue-200 shrink-0">Manager</Badge>
            <span>Create and edit projects and activities, approve change orders, view reports.</span>
          </div>
          <div className="flex items-start gap-2">
            <Badge className="text-xs bg-emerald-100 text-emerald-700 border-emerald-200 shrink-0">Contributor</Badge>
            <span>Update activity progress and costs on assigned work.</span>
          </div>
          <div className="flex items-start gap-2">
            <Badge className="text-xs bg-gray-100 text-gray-700 border-gray-200 shrink-0">Viewer</Badge>
            <span>Read-only access to dashboards, schedules, and reports.</span>
          </div>
        </div>
        <p className="text-muted-foreground">
          To invite someone, go to <strong>Settings &gt; Users</strong> and
          click <strong>Invite User</strong>. They will be able to log in via
          your organization account credentials.
        </p>
      </div>
    ),
  },
  {
    id: "notifications",
    question: "How do I customize my notification preferences?",
    category: "Settings",
    searchText:
      "customize notification preferences alerts email push project updates deadlines",
    answer: (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>
          Navigate to your <strong>Profile</strong> page (click your avatar in
          the top-right corner) and select <strong>Notifications</strong>.
        </p>
        <p>Currently available notification types:</p>
        <ul className="list-disc list-inside space-y-1 ml-1">
          <li>Activity deadline reminders</li>
          <li>Budget threshold alerts</li>
          <li>Change order status updates</li>
          <li>Project milestone notifications</li>
        </ul>
        <p className="text-muted-foreground">
          In-app notifications appear in the bell icon in the navigation bar,
          and notification preferences on the Notifications page are saved to
          your account.
        </p>
      </div>
    ),
  },
  {
    id: "reports-export",
    question: "Can I export project data and generate reports?",
    category: "Reporting",
    searchText:
      "export project data generate reports PDF CSV Excel download print",
    answer: (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>
          Yes. Nivel provides multiple ways to export and share project data:
        </p>
        <ol className="list-decimal list-inside space-y-2 ml-1">
          <li>
            Go to the <strong>Reports</strong> page from the navigation bar.
          </li>
          <li>
            Select the project and date range you want to report on.
          </li>
          <li>
            Click <strong>Export</strong> and choose your format:
            <ul className="list-disc list-inside ml-5 mt-1 space-y-1">
              <li>
                <strong>PDF</strong> — presentation-ready summary with charts
              </li>
              <li>
                <strong>CSV</strong> — raw data for spreadsheet analysis
              </li>
            </ul>
          </li>
        </ol>
        <p className="text-muted-foreground">
          Reports include earned value metrics, budget summaries, schedule
          status, and change order history.
        </p>
      </div>
    ),
  },
  {
    id: "ai-features",
    question: "What insights features are available in Nivel?",
    category: "Insights & Analytics",
    searchText:
      "insights features analytics risk prediction schedule optimization coming soon",
    answer: (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>
          Nivel provides rules-based analytics today, with optional AI-assisted
          features planned for future releases.
        </p>
        <div className="rounded-lg border p-3">
          <p className="font-semibold text-foreground mb-1">Available now</p>
          <ul className="list-disc list-inside space-y-1 ml-1">
            <li>Earned value and budget analytics dashboards</li>
            <li>Status and trend visibility across projects and activities</li>
            <li>Exportable reports for project performance review</li>
          </ul>
        </div>
        <div className="rounded-lg border p-3">
          <p className="font-semibold text-foreground mb-1">
            Planned / Coming soon
          </p>
        <ul className="list-disc list-inside space-y-1 ml-1">
          <li>
            <strong>Project insight summaries</strong> — automated
            summaries of project health
          </li>
          <li>
            <strong>Risk prediction</strong> — early warnings based on schedule
            and cost trends
          </li>
          <li>
            <strong>Schedule optimization</strong> — suggestions for resource
            reallocation and sequencing
          </li>
          <li>
            <strong>Automated progress analysis</strong> — anomaly detection in
            reported progress
          </li>
        </ul>
        </div>
        <p className="text-muted-foreground">
          Use Contact Support if you want to request early access when these
          planned capabilities are released.
        </p>
      </div>
    ),
  },
  {
    id: "data-security",
    question: "How secure is my project data in Nivel?",
    category: "Security",
    searchText:
      "secure project data security encryption authentication RBAC backups privacy compliance",
    answer: (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>
          Your data security is a top priority. Nivel implements multiple
          layers of protection:
        </p>
        <ul className="list-disc list-inside space-y-1 ml-1">
          <li>
            <strong>Encrypted connections</strong> — all traffic is served over
            HTTPS / TLS
          </li>
          <li>
            <strong>Secure authentication</strong> — session-based account
            authentication with server-managed access controls
          </li>
          <li>
            <strong>Role-based access control (RBAC)</strong> — granular
            permissions per user role
          </li>
          <li>
            <strong>Audit logging</strong> — every significant action is
            recorded for accountability
          </li>
          <li>
            <strong>Regular backups</strong> — database snapshots protect
            against data loss
          </li>
        </ul>
        <p className="text-muted-foreground">
          For questions about data handling, see our{" "}
          <a href="/privacy" className="text-primary underline">
            Privacy Policy
          </a>
          .
        </p>
      </div>
    ),
  },
  {
    id: "integrations",
    question: "Does Nivel integrate with other tools?",
    category: "Integrations",
    searchText:
      "integrate tools CSV PDF export import API access third party",
    answer: (
      <div className="space-y-3 text-sm leading-relaxed">
        <p>Nivel currently supports the following integration points:</p>
        <ul className="list-disc list-inside space-y-1 ml-1">
          <li>
            <strong>CSV import / export</strong> — bulk-load activities from a
            spreadsheet or export data for external analysis.
          </li>
          <li>
            <strong>PDF report generation</strong> — create shareable,
            print-ready project reports.
          </li>
        </ul>
        <p className="font-semibold text-foreground">Planned / Coming soon</p>
        <p>
          REST API access, webhook notifications, and direct integrations with
          popular construction management platforms are planned for a future
          release.
        </p>
        <p className="text-muted-foreground">
          Have an integration request? Let us know through the Contact Support
          form.
        </p>
      </div>
    ),
  },
];

// Category icon mapping for visual enhancement
const categoryIcons: Record<string, ReactNode> = {
  "Getting Started": <FolderPlus className={CATEGORY_ICON_CLASS} />,
  "Project Management": <ListChecks className={CATEGORY_ICON_CLASS} />,
  "Analytics": <BarChart3 className={CATEGORY_ICON_CLASS} />,
  "Budget Management": <DollarSign className={CATEGORY_ICON_CLASS} />,
  "Team Management": <Users className={CATEGORY_ICON_CLASS} />,
  "Settings": <Bell className={CATEGORY_ICON_CLASS} />,
  "Reporting": <FileOutput className={CATEGORY_ICON_CLASS} />,
  "Insights & Analytics": <BarChart3 className={CATEGORY_ICON_CLASS} />,
  "Security": <Shield className={CATEGORY_ICON_CLASS} />,
  "Integrations": <Plug className={CATEGORY_ICON_CLASS} />,
};

const systemStatus = [
  { id: "api", name: "API & Webhooks", status: "operational", updated: "2 minutes ago" },
  { id: "dashboards", name: "Dashboards", status: "operational", updated: "5 minutes ago" },
  { id: "reports", name: "Reports Export", status: "operational", updated: "10 minutes ago" },
];

const supportCommitments = [
  { channel: "Critical incidents", response: "< 30 minutes", availability: "24/7 on-call" },
  { channel: "Standard tickets", response: "< 4 business hours", availability: "Mon-Fri 8am-6pm" },
];

export default function Help() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Contact form state
  const [contactForm, setContactForm] = useState({
    category: "",
    subject: "",
    message: "",
    priority: "normal",
  });

  // Fetch user's support tickets
  const { data: supportTickets, isLoading: isLoadingTickets } = useQuery({
    queryKey: ["/api/support-tickets"],
  });

  // Filter FAQs based on search and category
  const filteredFAQs = faqData.filter((faq) => {
    const matchesSearch =
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.searchText.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === "all" || faq.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Get unique categories
  const categories = [
    "all",
    ...Array.from(new Set(faqData.map((faq) => faq.category))),
  ];

  // Submit contact form mutation
  const submitContactMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/support-tickets", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Support Request Submitted",
        description:
          "We've received your message and will reply based on the priority response targets.",
      });
      setContactForm({
        category: "",
        subject: "",
        message: "",
        priority: "normal",
      });
    },
    onError: () => {
      toast({
        title: "Submission Failed",
        description:
          "Failed to submit your request. Please try again or use the floating support button.",
        variant: "destructive",
      });
    },
  });

  const handleContactSubmit = () => {
    if (!contactForm.category || !contactForm.subject || !contactForm.message) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }
    submitContactMutation.mutate(contactForm);
  };

  const handleInputChange = (field: string, value: string) => {
    setContactForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="pt-20 px-6 sm:px-8 lg:px-12 pb-16">
        <div className="max-w-7xl mx-auto">
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">
              Help & Support
            </h1>
            <p className="text-sm text-muted-foreground mt-2">
              Find answers to common questions or get in touch with our support
              team
            </p>
          </div>

          {/* ---------------------------------------------------------------- */}
          {/* Getting Started Quick Guide                                       */}
          {/* ---------------------------------------------------------------- */}
          <Card className="mb-8 border-primary/20 bg-primary/[0.02]">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <CheckCircle className={HEADER_ICON_CLASS} />
                Quick Start Guide
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  New to Nivel? Follow these four steps to get up and running.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => {
                    requestOnboardingTour();
                    toast({
                      title: "Onboarding started",
                      description:
                        "The guided onboarding tour is now open.",
                    });
                  }}
                >
                  <PlayCircle className="mr-2 h-4 w-4" />
                  Replay onboarding tour
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    step: 1,
                    icon: <FolderPlus className={`h-6 w-6 ${ICON_CLASS}`} />,
                    title: "Create a Project",
                    desc: "Go to Projects and click New Project. Enter a name, dates, and budget.",
                  },
                  {
                    step: 2,
                    icon: <ListChecks className={`h-6 w-6 ${ICON_CLASS}`} />,
                    title: "Add Activities",
                    desc: "Break work into activities with cost estimates and phases.",
                  },
                  {
                    step: 3,
                    icon: <BarChart3 className={`h-6 w-6 ${ICON_CLASS}`} />,
                    title: "Track Progress",
                    desc: "Update completion percentages and actual costs as work is performed.",
                  },
                  {
                    step: 4,
                    icon: <FileOutput className={`h-6 w-6 ${ICON_CLASS}`} />,
                    title: "Generate Reports",
                    desc: "Export PDF or CSV reports with earned value metrics and budget analysis.",
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="group relative rounded-xl border bg-card p-5 flex flex-col items-center text-center gap-3"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
                      {item.icon}
                    </div>
                    <div>
                      <p className="font-semibold text-foreground text-sm">
                        {item.title}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="absolute top-3 left-3 text-[10px] font-bold"
                    >
                      Step {item.step}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* ---------------------------------------------------------------- */}
          {/* Main Two-Column Layout                                            */}
          {/* ---------------------------------------------------------------- */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* ============================================================= */}
            {/* LEFT: Search + FAQ                                             */}
            {/* ============================================================= */}
            <div className="lg:col-span-2 space-y-6">
              {/* Search */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Search className={HEADER_ICON_CLASS} />
                    <CardTitle className="text-lg">
                      Search Help Articles
                    </CardTitle>
                  </div>
                  <div className="h-px bg-primary/40 w-full" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="relative">
                    <Input
                      placeholder="Search for help articles..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="rounded-full pl-10"
                    />
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {categories.map((category) => (
                      <Button
                        key={category}
                        variant={
                          selectedCategory === category ? "default" : "outline"
                        }
                        size="sm"
                        onClick={() => setSelectedCategory(category)}
                        className="rounded-full gap-1.5"
                      >
                        {category !== "all" && categoryIcons[category]}
                        {category === "all" ? "All Topics" : category}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* FAQ Section */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <HelpCircle className={HEADER_ICON_CLASS} />
                    <CardTitle className="text-lg">
                      Frequently Asked Questions
                    </CardTitle>
                  </div>
                  <div className="h-px bg-primary/40 w-full" />
                </CardHeader>
                <CardContent>
                  {filteredFAQs.length > 0 ? (
                    <Accordion
                      type="single"
                      collapsible
                      className="w-full"
                    >
                      {filteredFAQs.map((faq) => (
                        <AccordionItem key={faq.id} value={faq.id}>
                          <AccordionTrigger className="text-left hover:no-underline">
                            <div className="flex items-start gap-3">
                              <Badge
                                variant="secondary"
                                className="text-xs gap-1 shrink-0"
                              >
                                {categoryIcons[faq.category]}
                                {faq.category}
                              </Badge>
                              <span className="flex-1">{faq.question}</span>
                            </div>
                          </AccordionTrigger>
                          <AccordionContent className="pt-2 pl-1">
                            {faq.answer}
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  ) : (
                    <div className="text-center py-8">
                      <HelpCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">
                        No help articles found matching your search.
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Try different keywords or use the floating support
                        button in the bottom-right corner.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* ============================================================= */}
            {/* RIGHT: Contact, Resources, Tickets, Status                     */}
            {/* ============================================================= */}
            <div className="space-y-6">
              {/* Contact Form */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <MessageCircle className={HEADER_ICON_CLASS} />
                    <CardTitle className="text-lg">Contact Support</CardTitle>
                  </div>
                  <div className="h-px bg-primary/40 w-full" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="category">Category *</Label>
                    <Select
                      value={contactForm.category}
                      onValueChange={(value) =>
                        handleInputChange("category", value)
                      }
                    >
                      <SelectTrigger id="category" className="rounded-full">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="technical">
                          Technical Issue
                        </SelectItem>
                        <SelectItem value="feature">
                          Feature Request
                        </SelectItem>
                        <SelectItem value="account">
                          Account Support
                        </SelectItem>
                        <SelectItem value="general">
                          General Question
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="priority">Priority</Label>
                    <Select
                      value={contactForm.priority}
                      onValueChange={(value) =>
                        handleInputChange("priority", value)
                      }
                    >
                      <SelectTrigger id="priority" className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="subject">Subject *</Label>
                    <Input
                      id="subject"
                      placeholder="Brief description of your issue"
                      value={contactForm.subject}
                      onChange={(e) =>
                        handleInputChange("subject", e.target.value)
                      }
                      className="rounded-full"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="message">Message *</Label>
                    <Textarea
                      id="message"
                      placeholder="Please provide detailed information about your question or issue..."
                      value={contactForm.message}
                      onChange={(e) =>
                        handleInputChange("message", e.target.value)
                      }
                      className="min-h-[120px] resize-none"
                    />
                  </div>

                  <Button
                    onClick={handleContactSubmit}
                    className="w-full"
                    disabled={submitContactMutation.isPending}
                  >
                    <Send className="h-4 w-4 mr-2" />
                    {submitContactMutation.isPending
                      ? "Sending..."
                      : "Send Message"}
                  </Button>
                </CardContent>
              </Card>

              {/* Resources (temporarily hidden until links are activated) */}
              {false && (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Book className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">
                      Additional Resources
                    </CardTitle>
                  </div>
                  <div className="h-px bg-primary/40 w-full" />
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-3">
                    <div
                      className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
                      onClick={() => {
                        toast({
                          title: "User Guide",
                          description:
                            "Opening comprehensive user documentation...",
                        });
                        window.open("/docs/user-guide", "_blank");
                      }}
                    >
                      <FileText className="h-5 w-5 text-primary" />
                      <div className="flex-1">
                        <p className="font-medium text-sm">User Guide</p>
                        <p className="text-xs text-muted-foreground">
                          Complete documentation
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </div>

                    <div
                      className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
                      onClick={() => {
                        toast({
                          title: "Video Tutorials",
                          description:
                            "Video tutorials are planned for a future release.",
                        });
                      }}
                    >
                      <Video className="h-5 w-5 text-primary" />
                      <div className="flex-1">
                        <p className="font-medium text-sm">Video Tutorials</p>
                        <p className="text-xs text-muted-foreground">
                          Step-by-step guides (Coming Soon)
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
                      onClick={() => {
                        const quickStartContent = `# Nivel Quick Start Guide

## Getting Started
1. Create your first project from the Projects page
2. Add activities and set budgets for each
3. Track progress with earned value metrics
4. Generate reports to share with stakeholders

## Key Features
- Project dashboard with real-time EVM metrics
- Activity management with phases and scheduling
- Budget tracking with variance analysis and change orders
- Role-based team collaboration
- PDF and CSV report generation

For full documentation, visit the User Guide section.
`;
                        const blob = new Blob([quickStartContent], {
                          type: "text/plain",
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "nivel-quick-start-guide.txt";
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                        toast({
                          title: "Download Started",
                          description: "Quick start guide is downloading...",
                        });
                      }}
                    >
                      <Download className="h-5 w-5 text-primary" />
                      <div className="flex-1">
                        <p className="font-medium text-sm">
                          Quick Start Guide
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Essential getting started info
                        </p>
                      </div>
                      <Download className="h-4 w-4 text-muted-foreground" />
                    </div>

                    <div
                      className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
                      onClick={() => {
                        const templateData = `Project Name,Activity Name,Start Date,End Date,Estimated Cost,Dependencies
Sample Project,Permits & Planning,2025-01-15,2025-02-15,$15000,
Sample Project,Demolition,2025-02-16,2025-03-15,$45000,1
Sample Project,Structural Work,2025-03-16,2025-05-15,$125000,2
Sample Project,MEP Installation,2025-05-16,2025-07-15,$85000,3
Sample Project,Interior Finishes,2025-07-16,2025-08-30,$95000,4`;
                        const blob = new Blob([templateData], {
                          type: "text/csv",
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "nivel-project-template.csv";
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                        toast({
                          title: "Template Downloaded",
                          description:
                            "Project template CSV downloaded successfully.",
                        });
                      }}
                    >
                      <FileText className="h-5 w-5 text-primary" />
                      <div className="flex-1">
                        <p className="font-medium text-sm">Project Template</p>
                        <p className="text-xs text-muted-foreground">
                          CSV template for import
                        </p>
                      </div>
                      <Download className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                </CardContent>
              </Card>
              )}

              {/* Support Ticket History */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="h-5 w-5 text-primary" />
                    <CardTitle className="text-lg">
                      Your Support Tickets
                    </CardTitle>
                  </div>
                  <div className="h-px bg-primary/40 w-full" />
                </CardHeader>
                <CardContent>
                  {isLoadingTickets ? (
                    <div className="space-y-3">
                      {[...Array(3)].map((_, i) => (
                        <div key={i} className="animate-pulse">
                          <div className="h-16 bg-gray-200 dark:bg-gray-700 rounded" />
                        </div>
                      ))}
                    </div>
                  ) : supportTickets &&
                    Array.isArray(supportTickets) &&
                    supportTickets.length > 0 ? (
                    <div className="space-y-4">
                      {(supportTickets as any[]).map((ticket) => (
                        <div key={ticket.id} className="p-4 border rounded-lg">
                          <div className="flex items-start justify-between mb-2">
                            <div>
                              <h4 className="font-medium text-foreground">
                                {ticket.subject}
                              </h4>
                              <p className="text-sm text-muted-foreground capitalize">
                                {ticket.category} • Priority: {ticket.priority}
                              </p>
                            </div>
                            <Badge
                              variant={
                                ticket.status === "open"
                                  ? "destructive"
                                  : ticket.status === "in-progress"
                                    ? "default"
                                    : "secondary"
                              }
                            >
                              {ticket.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                            {ticket.message}
                          </p>
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>
                              Created:{" "}
                              {new Date(ticket.createdAt).toLocaleDateString()}
                            </span>
                            <span>
                              Updated:{" "}
                              {new Date(ticket.updatedAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <MessageCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <h3 className="font-medium text-foreground mb-2">
                        No support tickets yet
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Submit your first support request using the form above
                        and it will appear here.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Support Status */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className={HEADER_ICON_CLASS} />
                    <CardTitle className="text-lg">Support Hours</CardTitle>
                  </div>
                  <div className="h-px bg-primary/40 w-full" />
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <span className="text-sm">24/7 incident monitoring</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-blue-500" />
                      <span className="text-sm">
                        Standard tickets: under 4 business hours
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      <span className="text-sm">
                        Critical incidents: under 30 minutes
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* System Status & SLA */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className={HEADER_ICON_CLASS} />
                    <CardTitle className="text-lg">System Status</CardTitle>
                  </div>
                  <div className="h-px bg-primary/40 w-full" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3 text-sm">
                    {systemStatus.map((service) => (
                      <div
                        key={service.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div>
                          <p className="font-medium text-foreground">
                            {service.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Updated {service.updated}
                          </p>
                        </div>
                        <Badge
                          className={
                            service.status === "operational"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-700"
                          }
                        >
                          {service.status === "operational"
                            ? "Operational"
                            : "Degraded"}
                        </Badge>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 text-xs text-muted-foreground">
                    <p className="font-medium text-foreground">
                      Support response times
                    </p>
                    <div className="space-y-2">
                      {supportCommitments.map((commitment) => (
                        <div
                          key={commitment.channel}
                          className="flex items-center justify-between p-3 border rounded-lg"
                        >
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {commitment.channel}
                            </p>
                            <p>{commitment.availability}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-foreground">
                              {commitment.response}
                            </p>
                            <p>Target response</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-center text-muted-foreground">
                    All systems are monitored continuously. If you experience
                    issues, please contact support.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
