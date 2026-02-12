import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import {
  LayoutDashboard,
  CalendarRange,
  BarChart3,
  FolderKanban,
  Rocket,
  ChevronRight,
  ChevronLeft,
  X,
  Sparkles,
} from "lucide-react";

const ONBOARDING_KEY = "nivel_onboarding_complete";

interface OnboardingStep {
  icon: React.ReactNode;
  title: string;
  headline: string;
  description: string;
  visual: React.ReactNode;
}

/* ─── Step visuals (lightweight illustrative cards) ────────────────────── */

function WelcomeVisual() {
  return (
    <div className="grid grid-cols-2 gap-3 w-full max-w-sm mx-auto">
      {[
        { label: "Projects", value: "∞", color: "bg-blue-500" },
        { label: "Activities", value: "∞", color: "bg-emerald-500" },
        { label: "Budgets", value: "Live", color: "bg-violet-500" },
        { label: "Reports", value: "PDF", color: "bg-amber-500" },
      ].map((card) => (
        <div
          key={card.label}
          className="rounded-xl border border-white/20 bg-white/10 backdrop-blur-sm p-4 text-center"
        >
          <div
            className={`mx-auto mb-2 h-10 w-10 rounded-full ${card.color} flex items-center justify-center text-white text-sm font-bold`}
          >
            {card.value}
          </div>
          <p className="text-sm font-medium text-white/80">{card.label}</p>
        </div>
      ))}
    </div>
  );
}

function DashboardVisual() {
  return (
    <div className="w-full max-w-sm mx-auto space-y-3">
      <div className="flex gap-3">
        <div className="flex-1 rounded-xl bg-white/10 border border-white/20 p-3">
          <div className="text-xs text-white/60 mb-1">SPI</div>
          <div className="text-xl font-bold text-white">1.02</div>
          <div className="mt-2 h-1.5 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full w-3/4 rounded-full bg-emerald-400" />
          </div>
        </div>
        <div className="flex-1 rounded-xl bg-white/10 border border-white/20 p-3">
          <div className="text-xs text-white/60 mb-1">CPI</div>
          <div className="text-xl font-bold text-white">0.97</div>
          <div className="mt-2 h-1.5 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-amber-400" />
          </div>
        </div>
      </div>
      <div className="rounded-xl bg-white/10 border border-white/20 p-3">
        <div className="text-xs text-white/60 mb-2">Project Progress</div>
        <div className="flex items-end gap-1">
          {[30, 45, 55, 70, 60, 80, 90].map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t bg-blue-400/80"
              style={{ height: `${h * 0.5}px` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ScheduleVisual() {
  const bars = [
    { label: "Permits", w: "45%", left: "0%", color: "bg-blue-400" },
    { label: "Sitework", w: "25%", left: "20%", color: "bg-emerald-400" },
    { label: "Foundation", w: "35%", left: "25%", color: "bg-violet-400" },
    { label: "Framing", w: "30%", left: "40%", color: "bg-amber-400" },
    { label: "MEP", w: "25%", left: "40%", color: "bg-rose-400" },
  ];
  return (
    <div className="w-full max-w-sm mx-auto space-y-2.5">
      {bars.map((bar) => (
        <div key={bar.label} className="flex items-center gap-3">
          <span className="text-xs text-white/70 w-20 text-right truncate">
            {bar.label}
          </span>
          <div className="flex-1 h-5 rounded-full bg-white/10 relative overflow-hidden">
            <div
              className={`absolute h-full rounded-full ${bar.color}`}
              style={{ width: bar.w, left: bar.left }}
            />
          </div>
        </div>
      ))}
      <p className="text-[10px] text-white/40 text-center pt-1">
        Gantt · Network Diagram · Calendar · Activity List
      </p>
    </div>
  );
}

function ReportsVisual() {
  return (
    <div className="w-full max-w-sm mx-auto space-y-3">
      <div className="rounded-xl bg-white/10 border border-white/20 p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="h-3 w-3 rounded-full bg-emerald-400" />
          <span className="text-xs font-medium text-white/80">
            Earned Value Analysis
          </span>
        </div>
        <div className="flex items-end gap-0.5 h-12">
          {[20, 35, 30, 50, 45, 60, 55, 70, 65, 80].map((h, i) => (
            <div key={i} className="flex-1 flex flex-col justify-end gap-0.5">
              <div
                className="w-full rounded-sm bg-blue-400/60"
                style={{ height: `${h * 0.5}px` }}
              />
              <div
                className="w-full rounded-sm bg-emerald-400/60"
                style={{ height: `${h * 0.4}px` }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <div className="flex-1 rounded-lg bg-white/10 border border-white/20 px-3 py-2 text-center">
          <div className="text-[10px] text-white/50">PDF</div>
          <div className="text-xs font-semibold text-white/80">Export</div>
        </div>
        <div className="flex-1 rounded-lg bg-white/10 border border-white/20 px-3 py-2 text-center">
          <div className="text-[10px] text-white/50">CSV</div>
          <div className="text-xs font-semibold text-white/80">Data</div>
        </div>
        <div className="flex-1 rounded-lg bg-white/10 border border-white/20 px-3 py-2 text-center">
          <div className="text-[10px] text-white/50">EVM</div>
          <div className="text-xs font-semibold text-white/80">Metrics</div>
        </div>
      </div>
    </div>
  );
}

function GetStartedVisual() {
  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="rounded-xl bg-white/10 border border-white/20 p-5 space-y-3">
        {[
          {
            num: "1",
            text: "Explore the sample project we created for you",
            done: true,
          },
          { num: "2", text: "Add activities, budgets, and dates", done: false },
          {
            num: "3",
            text: "Track progress and generate reports",
            done: false,
          },
        ].map((step) => (
          <div key={step.num} className="flex items-center gap-3">
            <div
              className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold ${
                step.done
                  ? "bg-emerald-500 text-white"
                  : "bg-white/20 text-white/70"
              }`}
            >
              {step.done ? "✓" : step.num}
            </div>
            <span
              className={`text-sm ${
                step.done ? "text-white/90" : "text-white/60"
              }`}
            >
              {step.text}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Step definitions ─────────────────────────────────────────────────── */

const STEPS: OnboardingStep[] = [
  {
    icon: <Sparkles className="h-6 w-6" />,
    title: "Welcome",
    headline: "Welcome to Nivel",
    description:
      "Your construction project intelligence platform. Monitor budgets, track schedules, and deliver projects on time — all from one place.",
    visual: <WelcomeVisual />,
  },
  {
    icon: <LayoutDashboard className="h-6 w-6" />,
    title: "Dashboard",
    headline: "Your Command Center",
    description:
      "The dashboard gives you a real-time snapshot of every project: earned value metrics, budget health, schedule performance, and risk indicators at a glance.",
    visual: <DashboardVisual />,
  },
  {
    icon: <CalendarRange className="h-6 w-6" />,
    title: "Schedule",
    headline: "Plan and Track Activities",
    description:
      "Build schedules with dependencies, view Gantt charts and network diagrams, track critical paths, and update progress — all in real time.",
    visual: <ScheduleVisual />,
  },
  {
    icon: <BarChart3 className="h-6 w-6" />,
    title: "Reports",
    headline: "Analytics & Reporting",
    description:
      "Generate professional PDF reports, analyze earned value metrics, forecast cash flow, and export data for stakeholder presentations.",
    visual: <ReportsVisual />,
  },
  {
    icon: <Rocket className="h-6 w-6" />,
    title: "Get Started",
    headline: "You're All Set",
    description:
      "We've created a sample project for you to explore. When you're ready, head to Projects to create your own — or dive right into the sample.",
    visual: <GetStartedVisual />,
  },
];

const GRADIENT_BG = [
  "from-slate-900 via-blue-950 to-slate-900",
  "from-blue-950 via-indigo-950 to-slate-900",
  "from-indigo-950 via-violet-950 to-slate-900",
  "from-violet-950 via-purple-950 to-slate-900",
  "from-emerald-950 via-teal-950 to-slate-900",
];

/* ─── Component ────────────────────────────────────────────────────────── */

export function OnboardingTour() {
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [, navigate] = useLocation();

  useEffect(() => {
    const completed = localStorage.getItem(ONBOARDING_KEY);
    if (!completed) {
      setShow(true);
    }
  }, []);

  const dismiss = useCallback(() => {
    localStorage.setItem(ONBOARDING_KEY, "true");
    setShow(false);
  }, []);

  const goTo = useCallback(
    (next: number) => {
      if (animating) return;
      setAnimating(true);
      // Short transition delay
      setTimeout(() => {
        setStep(next);
        setAnimating(false);
      }, 150);
    },
    [animating],
  );

  const handleNext = useCallback(() => {
    if (step < STEPS.length - 1) {
      goTo(step + 1);
    } else {
      dismiss();
      navigate("/projects");
    }
  }, [step, goTo, dismiss, navigate]);

  const handlePrev = useCallback(() => {
    if (step > 0) goTo(step - 1);
  }, [step, goTo]);

  const handleSkip = useCallback(() => {
    dismiss();
  }, [dismiss]);

  const handleExplore = useCallback(() => {
    dismiss();
    navigate("/dashboard");
  }, [dismiss, navigate]);

  if (!show) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Card */}
      <div
        className={`
          relative z-10 w-full max-w-lg mx-4
          rounded-2xl shadow-2xl overflow-hidden
          bg-gradient-to-br ${GRADIENT_BG[step]}
          border border-white/10
          transition-all duration-300 ease-out
        `}
      >
        {/* Skip button */}
        <button
          onClick={handleSkip}
          className="absolute top-4 right-4 z-20 flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-medium text-white/70 hover:text-white transition-all"
          aria-label="Skip onboarding"
        >
          Skip
          <X className="h-3.5 w-3.5" />
        </button>

        {/* Content */}
        <div
          className={`px-8 pt-10 pb-8 transition-opacity duration-150 ${
            animating ? "opacity-0" : "opacity-100"
          }`}
        >
          {/* Step icon */}
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-white">
              {current.icon}
            </div>
            <span className="text-xs font-semibold uppercase tracking-widest text-white/50">
              {current.title}
            </span>
          </div>

          {/* Headline */}
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 leading-tight">
            {current.headline}
          </h2>

          {/* Description */}
          <p className="text-sm sm:text-base text-white/70 leading-relaxed mb-8">
            {current.description}
          </p>

          {/* Visual */}
          <div className="mb-8">{current.visual}</div>

          {/* Navigation */}
          <div className="flex items-center justify-between">
            {/* Step indicators */}
            <div className="flex items-center gap-2">
              {STEPS.map((_, i) => (
                <button
                  key={i}
                  onClick={() => goTo(i)}
                  aria-label={`Go to step ${i + 1}`}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    i === step
                      ? "w-6 bg-white"
                      : i < step
                        ? "w-2 bg-white/50"
                        : "w-2 bg-white/20"
                  }`}
                />
              ))}
            </div>

            {/* Buttons */}
            <div className="flex items-center gap-2">
              {step > 0 && (
                <button
                  onClick={handlePrev}
                  className="flex items-center gap-1 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 px-4 py-2 text-sm font-medium text-white/80 hover:text-white transition-all"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Back
                </button>
              )}
              {isLast ? (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExplore}
                    className="rounded-full border border-white/20 bg-white/5 hover:bg-white/10 px-4 py-2 text-sm font-medium text-white/80 hover:text-white transition-all"
                  >
                    Explore Sample
                  </button>
                  <button
                    onClick={handleNext}
                    className="flex items-center gap-1.5 rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-900 hover:bg-white/90 transition-all shadow-lg"
                  >
                    <FolderKanban className="h-4 w-4" />
                    Create a Project
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleNext}
                  className="flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-5 py-2 text-sm font-semibold text-white transition-all"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
