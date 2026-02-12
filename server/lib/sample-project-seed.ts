import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { projects, tasks } from "@shared/schema";

const SAMPLE_PROJECT_NAME = "Sample Project —";

type TaskTemplate = {
  key: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  estimatedCost: string;
  phase: "Planning" | "Demolition" | "Structural" | "MEP" | "Finishes" | "Other";
  dependencies?: string[];
};

/**
 * Task layout forms a network diagram with two parallel paths:
 *
 *  [Permits] → [Sitework] → [Foundation] ─→ [Structural] → [Exterior]     ──→ [Final Inspection]
 *                                          └→ [MEP]       → [Int. Finishes] ─┘
 *
 * Path A (top):    Foundation → Structural Framing → Exterior Envelope
 * Path B (bottom): Foundation → MEP Rough-In       → Interior Finishes
 * Both paths converge into Final Inspection & Closeout.
 */
const SAMPLE_TASKS: TaskTemplate[] = [
  // ── Linear entry sequence ──────────────────────────────────
  {
    key: "permits",
    name: "Permits and Preconstruction",
    description: "Secure permits, mobilize team, and finalize baseline schedule.",
    startDate: "2026-01-06",
    endDate: "2026-01-24",
    estimatedCost: "35000.00",
    phase: "Planning",
  },
  {
    key: "sitework",
    name: "Site Preparation and Layout",
    description: "Site setup, safety controls, and layout staking.",
    startDate: "2026-01-27",
    endDate: "2026-02-07",
    estimatedCost: "60000.00",
    phase: "Demolition",
    dependencies: ["permits"],
  },
  {
    key: "foundation",
    name: "Foundation and Slab",
    description: "Excavation, formwork, rebar, and concrete pour.",
    startDate: "2026-02-10",
    endDate: "2026-03-14",
    estimatedCost: "210000.00",
    phase: "Structural",
    dependencies: ["sitework"],
  },

  // ── Path A: Structural → Exterior (critical path) ─────────
  {
    key: "structure",
    name: "Structural Framing",
    description: "Primary framing, decking, and lateral system installation.",
    startDate: "2026-03-17",
    endDate: "2026-04-25",
    estimatedCost: "180000.00",
    phase: "Structural",
    dependencies: ["foundation"],
  },
  {
    key: "exterior",
    name: "Exterior Envelope",
    description: "Roofing, cladding, waterproofing, and window installation.",
    startDate: "2026-04-28",
    endDate: "2026-06-06",
    estimatedCost: "120000.00",
    phase: "Finishes",
    dependencies: ["structure"],
  },

  // ── Path B: MEP → Interior Finishes (parallel path) ───────
  {
    key: "mep",
    name: "MEP Rough-In",
    description: "Mechanical, electrical, and plumbing rough-in work.",
    startDate: "2026-03-17",
    endDate: "2026-04-18",
    estimatedCost: "140000.00",
    phase: "MEP",
    dependencies: ["foundation"],
  },
  {
    key: "finishes",
    name: "Interior Finishes",
    description: "Drywall, paint, flooring, fixtures, and punch list.",
    startDate: "2026-04-21",
    endDate: "2026-05-30",
    estimatedCost: "110000.00",
    phase: "Finishes",
    dependencies: ["mep"],
  },

  // ── Convergence: both paths merge ─────────────────────────
  {
    key: "inspection",
    name: "Final Inspection and Closeout",
    description: "Punch list completion, final inspections, commissioning, and handover.",
    startDate: "2026-06-09",
    endDate: "2026-07-11",
    estimatedCost: "90000.00",
    phase: "Other",
    dependencies: ["exterior", "finishes"],
  },
];

/**
 * Creates a per-organization sample project for new accounts.
 * Safe to call multiple times: no-op if the sample already exists.
 */
export async function seedSampleProjectForOrganization(
  organizationId: number,
): Promise<void> {
  const existingSample = await db.query.projects.findFirst({
    where: and(
      eq(projects.organizationId, organizationId),
      eq(projects.name, SAMPLE_PROJECT_NAME),
    ),
  });
  if (existingSample) return;

  const [project] = await db
    .insert(projects)
    .values({
      organizationId,
      name: SAMPLE_PROJECT_NAME,
      description:
        "Sample project seeded for this workspace. Edit, complete, or delete it anytime.",
      location: "Sample Site",
      startDate: new Date("2026-01-06"),
      endDate: new Date("2026-07-11"),
      totalBudget: "945000.00",
      status: "active",
    })
    .returning();

  const insertedTaskIdsByKey = new Map<string, number>();

  for (const template of SAMPLE_TASKS) {
    const dependencyIds = (template.dependencies ?? [])
      .map((depKey) => insertedTaskIdsByKey.get(depKey))
      .filter((id): id is number => Number.isInteger(id));

    const [task] = await db
      .insert(tasks)
      .values({
        projectId: project.id,
        name: template.name,
        description: template.description,
        startDate: new Date(template.startDate),
        endDate: new Date(template.endDate),
        baselineStartDate: new Date(template.startDate),
        baselineEndDate: new Date(template.endDate),
        estimatedCost: template.estimatedCost,
        actualCost: "0.00",
        progressPercent: 0,
        status: "scheduled",
        phase: template.phase,
        dependencies: dependencyIds.length ? dependencyIds.join(",") : null,
      })
      .returning();

    insertedTaskIdsByKey.set(template.key, task.id);
  }
}
