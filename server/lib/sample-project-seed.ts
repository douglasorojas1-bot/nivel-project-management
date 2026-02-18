import { eq, and, inArray } from "drizzle-orm";
import { db } from "../db";
import { projects, tasks, auditLog, users } from "@shared/schema";
import { computeAuditEntryHash } from "./audit-chain";

const SAMPLE_PROJECT_NAME = "Sample Project - Commercial Office";
const LEGACY_SAMPLE_PROJECT_NAMES = new Set([
  "Sample Project —",
  "Sample Construction Project",
  "sample project- commercial office build.",
  SAMPLE_PROJECT_NAME,
]);

type TaskTemplate = {
  key: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  estimatedCost: string;
  actualCost: string;
  progressPercent: number;
  status: "scheduled" | "active" | "complete" | "at-risk";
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
    actualCost: "38000.00",
    progressPercent: 100,
    status: "complete",
    phase: "Planning",
  },
  {
    key: "sitework",
    name: "Site Preparation and Layout",
    description: "Site setup, safety controls, and layout staking.",
    startDate: "2026-01-27",
    endDate: "2026-02-07",
    estimatedCost: "60000.00",
    actualCost: "67000.00",
    progressPercent: 100,
    status: "complete",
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
    actualCost: "20000.00",
    progressPercent: 5,
    status: "active",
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
    actualCost: "0.00",
    progressPercent: 0,
    status: "scheduled",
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
    actualCost: "0.00",
    progressPercent: 0,
    status: "scheduled",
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
    actualCost: "0.00",
    progressPercent: 0,
    status: "scheduled",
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
    actualCost: "0.00",
    progressPercent: 0,
    status: "scheduled",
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
    actualCost: "0.00",
    progressPercent: 0,
    status: "scheduled",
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
  const orgProjects = await db.query.projects.findMany({
    where: eq(projects.organizationId, organizationId),
  });
  const existingSample =
    orgProjects.find((project) => LEGACY_SAMPLE_PROJECT_NAMES.has(project.name)) ??
    null;
  if (existingSample) {
    if (existingSample.name !== SAMPLE_PROJECT_NAME) {
      await db
        .update(projects)
        .set({ name: SAMPLE_PROJECT_NAME })
        .where(eq(projects.id, existingSample.id));
    }

    const existingTasks = await db.query.tasks.findMany({
      where: eq(tasks.projectId, existingSample.id),
    });

    // Backfill legacy sample projects only when all metrics are still untouched.
    // This preserves user-edited sample projects.
    const hasOnlyZeroMetrics =
      existingTasks.length > 0 &&
      existingTasks.every((task) => {
        const progress = Number(task.progressPercent ?? 0);
        const actualCost = Number.parseFloat(task.actualCost ?? "0");
        return progress <= 0 && (!Number.isFinite(actualCost) || actualCost <= 0);
      });

    if (hasOnlyZeroMetrics) {
      const templateByName = new Map(SAMPLE_TASKS.map((template) => [template.name, template]));

      for (const existingTask of existingTasks) {
        const template = templateByName.get(existingTask.name);
        if (!template) continue;

        await db
          .update(tasks)
          .set({
            actualCost: template.actualCost,
            progressPercent: template.progressPercent,
            status: template.status,
          })
          .where(eq(tasks.id, existingTask.id));
      }
    }

    const existingAuditEntry = await db.query.auditLog.findFirst({
      where: and(
        eq(auditLog.entityType, "Project"),
        eq(auditLog.entityId, String(existingSample.id)),
        inArray(auditLog.action, ["PROJECT_CREATE", "PROJECT_OWNER_ASSIGN"]),
      ),
    });
    if (!existingAuditEntry) {
      const orgUser = await db.query.users.findFirst({
        where: eq(users.organizationId, organizationId),
      });
      if (orgUser) {
        await insertProjectCreateAuditEntry(existingSample.id, orgUser.id);
      }
    }

    return;
  }

  const orgUser = await db.query.users.findFirst({
    where: eq(users.organizationId, organizationId),
  });
  const ownerUserId = orgUser?.id ?? null;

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

  if (ownerUserId !== null) {
    await insertProjectCreateAuditEntry(project.id, ownerUserId);
  }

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
        actualCost: template.actualCost,
        progressPercent: template.progressPercent,
        status: template.status,
        phase: template.phase,
        dependencies: dependencyIds.length ? dependencyIds.join(",") : null,
      })
      .returning();

    insertedTaskIdsByKey.set(template.key, task.id);
  }
}

async function insertProjectCreateAuditEntry(
  projectId: number,
  userId: number,
): Promise<void> {
  const entityId = String(projectId);
  const entryHash = computeAuditEntryHash({
    userId,
    action: "PROJECT_CREATE",
    entityType: "Project",
    entityId,
    oldValue: null,
    newValue: null,
    prevHash: null,
    chainVersion: 1,
  });

  await db.insert(auditLog).values({
    action: "PROJECT_CREATE",
    entityType: "Project",
    entityId,
    userId,
    oldValue: null,
    newValue: null,
    prevHash: null,
    entryHash,
    chainVersion: 1,
  });
}

export async function backfillSampleProjectOwners(): Promise<number> {
  const allSampleProjects = await db.query.projects.findMany();
  const sampleProjects = allSampleProjects.filter(
    (p) =>
      LEGACY_SAMPLE_PROJECT_NAMES.has(p.name) ||
      p.name === SAMPLE_PROJECT_NAME,
  );

  let backfilledCount = 0;

  for (const project of sampleProjects) {
    const existingEntry = await db.query.auditLog.findFirst({
      where: and(
        eq(auditLog.entityType, "Project"),
        eq(auditLog.entityId, String(project.id)),
        inArray(auditLog.action, ["PROJECT_CREATE", "PROJECT_OWNER_ASSIGN"]),
      ),
    });

    if (existingEntry) continue;

    const orgUser = await db.query.users.findFirst({
      where: eq(users.organizationId, project.organizationId),
    });

    if (!orgUser) continue;

    await insertProjectCreateAuditEntry(project.id, orgUser.id);
    backfilledCount++;
  }

  return backfilledCount;
}
