import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useUser } from "@/contexts/user-context";
import { ChevronRight, ChevronLeft, X } from "lucide-react";

/**
 * ONBOARDING DISPLAY RULES
 * ─────────────────────────
 * • New accounts  → always show (counter starts at 0)
 * • Existing users → show on the first 2 returns, then stop
 * • "Skip" immediately stops showing forever for that user
 * • State is per-user via:
 *   - `nivel_onboarding_views_{userId}`
 *   - `nivel_onboarding_dismissed_{userId}`
 * • Legacy boolean `nivel_onboarding_complete` is only used for migration
 */

const LEGACY_KEY = "nivel_onboarding_complete";
const MAX_AUTO_VIEWS = 2;
export const ONBOARDING_OPEN_EVENT = "nivel:onboarding:open";

function viewsKey(userId: string) {
  return `nivel_onboarding_views_${userId}`;
}

function dismissedKey(userId: string) {
  return `nivel_onboarding_dismissed_${userId}`;
}

function shouldShow(userId: string | undefined): boolean {
  if (!userId) return false;

  const dismissed = localStorage.getItem(dismissedKey(userId)) === "true";
  if (dismissed) {
    return false;
  }

  const key = viewsKey(userId);
  // Legacy migration: only honor legacy skip if this user already has
  // tracked onboarding history to avoid cross-user leakage from old global state.
  if (
    localStorage.getItem(LEGACY_KEY) === "true" &&
    localStorage.getItem(key) !== null
  ) {
    localStorage.setItem(dismissedKey(userId), "true");
    return false;
  }

  const raw = localStorage.getItem(key);
  if (raw === null) return true; // first return — show
  const count = parseInt(raw, 10);
  if (Number.isNaN(count)) return true;
  return count < MAX_AUTO_VIEWS;
}

function recordView(userId: string) {
  const key = viewsKey(userId);
  const raw = localStorage.getItem(key);
  const count = raw !== null ? parseInt(raw, 10) || 0 : 0;
  localStorage.setItem(key, String(count + 1));
}

function skipForever(userId: string) {
  localStorage.setItem(viewsKey(userId), String(MAX_AUTO_VIEWS));
  localStorage.setItem(dismissedKey(userId), "true");
}

export function requestOnboardingTour() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ONBOARDING_OPEN_EVENT));
}

/* ─── Nivel three-bar logo (matches nivel-logo.tsx) ────────────────────── */

function NivelMark({ size = 48 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <rect x="3" y="12" width="5" height="9" rx="1.5" fill="#94a3b8" />
      <rect x="9.5" y="8" width="5" height="13" rx="1.5" fill="#3b82f6" />
      <rect x="16" y="3" width="5" height="18" rx="1.5" fill="#0f172a" />
    </svg>
  );
}

/* ─── Step content ─────────────────────────────────────────────────────── */

interface OnboardingStep {
  tag: string;
  headline: string;
  body: string;
  bullets?: string[];
  detail?: string;
}

const STEPS: OnboardingStep[] = [
  {
    tag: "Welcome",
    headline: "Welcome to Nivel",
    body: "Nivel is a project controls platform built for construction. Manage schedules, track earned value, and keep budgets under control — from one place.",
    detail:
      "We've pre-loaded a sample project so you can explore right away.",
  },
  {
    tag: "Projects",
    headline: "Create & Manage Projects",
    body: "Start by creating a project with a name, location, dates, and budget. Each project is its own workspace with activities, reports, and analytics.",
    bullets: [
      "Create unlimited projects from the Projects page",
      "Set start/end dates and total budget",
      "Every metric updates automatically as you add data",
    ],
  },
  {
    tag: "Schedule",
    headline: "Build Your Schedule",
    body: "Add activities with dates, costs, and dependencies. Nivel calculates the critical path and tracks progress across multiple views.",
    bullets: [
      "Activity List — add, edit, and filter activities",
      "Gantt & Grid — visual timeline with inline editing",
      "Calendar — monthly view of all deadlines",
      "Network Diagram — dependency graph with critical path",
      "Progress — earned value tracking per activity",
    ],
  },
  {
    tag: "Dashboard",
    headline: "Real-Time Dashboard",
    body: "Your dashboard gives you an executive snapshot: schedule performance (SPI), cost performance (CPI), risk level, and overall progress — all updated in real time.",
    bullets: [
      "KPI cards with click-through explanations",
      "Budget breakdown with burn rate analysis",
      "Change order tracking and impact on BAC",
    ],
  },
  {
    tag: "Reports",
    headline: "Analytics & Exports",
    body: "Generate professional PDF and CSV reports, review earned-value S-curves, analyze cash-flow forecasts, and compare performance baselines over time.",
    bullets: [
      "PDF reports for stakeholder presentations",
      "CSV data export for external analysis",
      "Baseline snapshots and trend comparisons",
    ],
  },
  {
    tag: "Get started",
    headline: "You're All Set",
    body: "Head to Projects to create your first project, or jump into the sample we set up for you. You can always return to the Dashboard for an overview.",
  },
];

/* ─── Progress bar ─────────────────────────────────────────────────────── */

function StepBar({
  total,
  current,
  onJump,
}: {
  total: number;
  current: number;
  onJump: (i: number) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <button
          key={i}
          onClick={() => onJump(i)}
          aria-label={`Step ${i + 1}`}
          className={`h-1 rounded-full transition-all duration-300 ${
            i === current
              ? "w-8 bg-slate-900"
              : i < current
                ? "w-3 bg-slate-400"
                : "w-3 bg-slate-200"
          }`}
        />
      ))}
    </div>
  );
}

/* ─── Main component ───────────────────────────────────────────────────── */

export function OnboardingTour() {
  const { user } = useUser();
  const userId = user?.id;

  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);
  const [fading, setFading] = useState(false);
  const [, navigate] = useLocation();

  // Decide whether to show once we know the user
  useEffect(() => {
    if (!userId) return;
    if (shouldShow(userId)) {
      setShow(true);
      recordView(userId);
    }
  }, [userId]);

  // Manual trigger (e.g., Help page replay button)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const openTour = () => {
      setStep(0);
      setShow(true);
    };

    window.addEventListener(ONBOARDING_OPEN_EVENT, openTour);
    return () => {
      window.removeEventListener(ONBOARDING_OPEN_EVENT, openTour);
    };
  }, []);

  const dismiss = useCallback(() => {
    if (userId) skipForever(userId);
    setShow(false);
  }, [userId]);

  const close = useCallback(() => {
    // Close without skipping forever — will show again next login if under limit
    setShow(false);
  }, []);

  const goTo = useCallback(
    (next: number) => {
      if (fading || next === step) return;
      setFading(true);
      setTimeout(() => {
        setStep(next);
        setFading(false);
      }, 120);
    },
    [fading, step],
  );

  const next = useCallback(() => {
    if (step < STEPS.length - 1) goTo(step + 1);
  }, [step, goTo]);

  const prev = useCallback(() => {
    if (step > 0) goTo(step - 1);
  }, [step, goTo]);

  if (!show) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <div className="relative w-full max-w-md mx-4 rounded-2xl bg-white shadow-2xl ring-1 ring-black/5 overflow-hidden">
        {/* ── Top accent line ────────────────────────── */}
        <div className="h-1 bg-gradient-to-r from-slate-400 via-blue-500 to-slate-900" />

        {/* ── Skip forever ───────────────────────────── */}
        <button
          onClick={dismiss}
          className="absolute top-5 right-5 z-10 flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors"
          aria-label="Don't show again"
        >
          Don't show again
          <X className="h-3.5 w-3.5" />
        </button>

        {/* ── Body ───────────────────────────────────── */}
        <div className="px-8 pt-8 pb-6">
          {/* Logo + step tag */}
          <div className="flex items-center gap-3 mb-6">
            <NivelMark size={36} />
            <div className="h-5 w-px bg-slate-200" />
            <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              {current.tag}
            </span>
          </div>

          {/* Content — fades on transition */}
          <div
            className={`transition-opacity duration-120 min-h-[210px] ${fading ? "opacity-0" : "opacity-100"}`}
          >
            <h2 className="text-xl font-semibold text-slate-900 leading-snug mb-3">
              {current.headline}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 mb-2">
              {current.body}
            </p>
            {current.bullets && (
              <ul className="space-y-1.5 mt-3">
                {current.bullets.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-500">
                    <span className="mt-1 h-1 w-1 rounded-full bg-slate-300 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            )}
            {current.detail && (
              <p className="text-xs leading-relaxed text-slate-400 mt-3">
                {current.detail}
              </p>
            )}
          </div>
        </div>

        {/* ── Footer ─────────────────────────────────── */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-8 py-4">
          <StepBar total={STEPS.length} current={step} onJump={goTo} />

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                onClick={prev}
                className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}

            {isLast ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    close();
                    navigate("/dashboard");
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Explore Sample
                </button>
                <button
                  onClick={() => {
                    close();
                    navigate("/projects");
                  }}
                  className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  Create Project
                </button>
              </div>
            ) : (
              <button
                onClick={next}
                className="flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
