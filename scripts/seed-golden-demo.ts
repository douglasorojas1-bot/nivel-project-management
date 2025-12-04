import { eq, sql } from "drizzle-orm";

import { db, pool } from "../server/db";
import { organizations, projects, tasks } from "../shared/schema";

const PROJECT_NAME = "Harbor Point Tower";
const PROJECT_SLUG = "harbor-point-demo";
const MS_PER_DAY = 1000 * 60 * 60 * 24;

type TaskSeed = {
  name: string;
  description: string;
  phase: "Planning" | "Demolition" | "Structural" | "MEP" | "Finishes" | "Other";
  status: "scheduled" | "active" | "complete" | "at-risk";
  progressPercent: number;
  estimatedCost: number;
  actualCost: number;
  startOffsetDays: number;
  endOffsetDays: number;
};

const dollars = (amount: number) => amount.toFixed(2);

const shiftFromToday = (daysFromToday: number) => {
  const now = new Date();
  now.setHours(12, 0, 0, 0); // normalize for deterministic seeding
  const shifted = new Date(now.getTime() + daysFromToday * MS_PER_DAY);
  return shifted;
};

const foundationTasks: TaskSeed[] = [
  {
    name: "Deep Foundation Excavation",
    description: "Excavate caissons and haul spoil for tower mat slab.",
    phase: "Structural",
    status: "complete",
    progressPercent: 100,
    estimatedCost: 320_000,
    actualCost: 384_000, // 20% over budget
    startOffsetDays: -90,
    endOffsetDays: -78,
  },
  {
    name: "Pile Driving & Load Testing",
    description: "Install driven piles and certify bearing capacity.",
    phase: "Structural",
    status: "complete",
    progressPercent: 100,
    estimatedCost: 280_000,
    actualCost: 336_000, // 20% over budget
    startOffsetDays: -82,
    endOffsetDays: -70,
  },
  {
    name: "Waterproofing & Drainage",
    description: "Install sub-grade waterproofing membranes and drains.",
    phase: "Structural",
    status: "complete",
    progressPercent: 100,
    estimatedCost: 210_000,
    actualCost: 210_000,
    startOffsetDays: -74,
    endOffsetDays: -62,
  },
  {
    name: "Mat Slab Pour",
    description: "Place high-strength concrete and finishing for mat slab.",
    phase: "Structural",
    status: "complete",
    progressPercent: 100,
    estimatedCost: 260_000,
    actualCost: 262_000,
    startOffsetDays: -68,
    endOffsetDays: -58,
  },
  {
    name: "Curing & Stress Relief",
    description: "Maintain curing regime and cut relief joints.",
    phase: "Structural",
    status: "complete",
    progressPercent: 100,
    estimatedCost: 180_000,
    actualCost: 179_000,
    startOffsetDays: -60,
    endOffsetDays: -52,
  },
];

const structureTasks: TaskSeed[] = [
  {
    name: "Core Formwork Cycle",
    description: "Jump-form cycle for elevator/stair cores (Level 10).",
    phase: "Structural",
    status: "active",
    progressPercent: 50,
    estimatedCost: 240_000,
    actualCost: 130_000,
    startOffsetDays: -40,
    endOffsetDays: -2,
  },
  {
    name: "Structural Steel Erection",
    description: "Set primary steel members for levels 6-12.",
    phase: "Structural",
    status: "active",
    progressPercent: 50,
    estimatedCost: 260_000,
    actualCost: 140_000,
    startOffsetDays: -38,
    endOffsetDays: -1,
  },
  {
    name: "Concrete Deck Placement",
    description: "Pour PT decks for podium amenity level.",
    phase: "Structural",
    status: "active",
    progressPercent: 50,
    estimatedCost: 220_000,
    actualCost: 120_000,
    startOffsetDays: -34,
    endOffsetDays: -1,
  },
  {
    name: "Curtain Wall Mock-up",
    description: "Fabricate and install onsite curtain wall mock-up.",
    phase: "Structural",
    status: "active",
    progressPercent: 50,
    estimatedCost: 200_000,
    actualCost: 110_000,
    startOffsetDays: -30,
    endOffsetDays: -1,
  },
  {
    name: "Mechanical Riser Rough-In",
    description: "Install chilled water and condenser risers.",
    phase: "MEP",
    status: "active",
    progressPercent: 50,
    estimatedCost: 210_000,
    actualCost: 105_000,
    startOffsetDays: -32,
    endOffsetDays: -1,
  },
];

const interiorTasks: TaskSeed[] = [
  {
    name: "Lobby Design Release",
    description: "Issue IFC drawings for lobby millwork and lighting.",
    phase: "Finishes",
    status: "scheduled",
    progressPercent: 0,
    estimatedCost: 120_000,
    actualCost: 0,
    startOffsetDays: 1,
    endOffsetDays: 12,
  },
  {
    name: "Residential Mock-Up Suite",
    description: "Build full mock-up for executive review.",
    phase: "Finishes",
    status: "scheduled",
    progressPercent: 0,
    estimatedCost: 150_000,
    actualCost: 0,
    startOffsetDays: 5,
    endOffsetDays: 20,
  },
  {
    name: "MEP Trim Kits",
    description: "Procure fixtures and trim kits for levels 4-8.",
    phase: "MEP",
    status: "scheduled",
    progressPercent: 0,
    estimatedCost: 140_000,
    actualCost: 0,
    startOffsetDays: 8,
    endOffsetDays: 25,
  },
  {
    name: "Amenity Deck Build-Out",
    description: "Coordinate pool waterproofing and outdoor kitchens.",
    phase: "Finishes",
    status: "scheduled",
    progressPercent: 0,
    estimatedCost: 220_000,
    actualCost: 0,
    startOffsetDays: 12,
    endOffsetDays: 35,
  },
  {
    name: "Penthouse Interior Package",
    description: "Release high-end finishes for penthouse levels.",
    phase: "Finishes",
    status: "scheduled",
    progressPercent: 0,
    estimatedCost: 210_000,
    actualCost: 0,
    startOffsetDays: 18,
    endOffsetDays: 45,
  },
];

const buildTaskPayloads = (projectId: number) => {
  const seeds = [...foundationTasks, ...structureTasks, ...interiorTasks];

  return seeds.map((seed) => {
    const startDate = shiftFromToday(seed.startOffsetDays);
    const endDate = shiftFromToday(seed.endOffsetDays);

    return {
      projectId,
      name: seed.name,
      description: seed.description,
      startDate,
      endDate,
      baselineStartDate: startDate,
      baselineEndDate: endDate,
      estimatedCost: dollars(seed.estimatedCost),
      actualCost: dollars(seed.actualCost),
      progressPercent: seed.progressPercent,
      status: seed.status,
      phase: seed.phase,
    };
  });
};

const repairOrganizationSequence = async () => {
  await db.execute(sql`
    SELECT setval(
      pg_get_serial_sequence('organizations', 'id'),
      COALESCE((SELECT MAX(id) FROM organizations), 0)
    );
  `);
};

const ensureDemoOrganization = async () => {
  const existing = await db.query.organizations.findFirst({
    where: eq(organizations.slug, PROJECT_SLUG),
  });

  if (existing) {
    return existing.id;
  }

  const insertOrg = async () => {
    const [inserted] = await db.insert(organizations).values({
      name: "Harbor Point Partners",
      slug: PROJECT_SLUG,
    }).returning({ id: organizations.id });
    return inserted.id;
  };

  try {
    return await insertOrg();
  } catch (error: unknown) {
    const dbError = error as { code?: string; constraint?: string };
    if (dbError?.code === "23505" && dbError.constraint === "organizations_pkey") {
      console.warn("Organization sequence desynced. Repairing and retrying...");
      await repairOrganizationSequence();
      return await insertOrg();
    }
    throw error;
  }
};

const seedProject = async (organizationId: number) => {
  const projectStart = shiftFromToday(-90);
  const projectEnd = shiftFromToday(90);

  return db.transaction(async (trx) => {
    const existingProject = await trx.query.projects.findFirst({
      where: eq(projects.name, PROJECT_NAME),
    });

    if (existingProject) {
      console.log(`♻️  Removing existing data for "${PROJECT_NAME}"...`);
      await trx.delete(tasks).where(eq(tasks.projectId, existingProject.id));
      await trx.delete(projects).where(eq(projects.id, existingProject.id));
    }

    const [project] = await trx.insert(projects).values({
      organizationId,
      name: PROJECT_NAME,
      description: "Iconic waterfront tower used for Golden Demo earned-value showcase.",
      location: "Baltimore, MD",
      startDate: projectStart,
      endDate: projectEnd,
      totalBudget: dollars(2_500_000),
    }).returning({ id: projects.id });

    const taskPayloads = buildTaskPayloads(project.id);
    await trx.insert(tasks).values(taskPayloads);

    return project.id;
  });
};

async function main() {
  let exitCode = 0;

  try {
    const organizationId = await ensureDemoOrganization();
    const projectId = await seedProject(organizationId);

    console.log(`Harbor Point Tower Project ID: ${projectId}`);
    console.log("Seed Complete: Harbor Point Tower created.");
  } catch (error) {
    exitCode = 1;
    console.error("Failed to seed Harbor Point Tower:", error);
  } finally {
    await pool.end().catch(() => undefined);
    process.exit(exitCode);
  }
}

main();

