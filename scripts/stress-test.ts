import { eq } from "drizzle-orm";
import { performance } from "node:perf_hooks";

import { db, pool } from "../server/db";
import { organizations, projects, tasks } from "../shared/schema";
import { projectService } from "../server/services/project.service";

const PROJECT_COUNT = 50;
const TASKS_PER_PROJECT = 20;
const STRESS_ORG_NAME = "Stress Test Org";
const STRESS_ORG_SLUG = "stress-test-org";

const randomBetween = (min: number, max: number) =>
  Math.random() * (max - min) + min;

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const toMoney = (value: number) => value.toFixed(2);

const ensureStressOrg = async () => {
  const existingOrg = await db.query.organizations.findFirst({
    where: eq(organizations.slug, STRESS_ORG_SLUG),
  });

  if (existingOrg) {
    // Clean up existing stress-test projects (cascade deletes tasks)
    await db.delete(projects).where(eq(projects.organizationId, existingOrg.id));
    return existingOrg.id;
  }

  const [org] = await db
    .insert(organizations)
    .values({
      name: STRESS_ORG_NAME,
      slug: STRESS_ORG_SLUG,
    })
    .returning({ id: organizations.id });

  return org.id;
};

const buildTaskPayloads = (projectId: number, projectStart: Date, projectEnd: Date) => {
  const totalDays = Math.max(
    30,
    Math.round((projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24))
  );

  return Array.from({ length: TASKS_PER_PROJECT }).map((_, index) => {
    const startOffset = Math.floor(randomBetween(0, totalDays / 2));
    const taskStart = addDays(projectStart, startOffset);
    const duration = Math.max(7, Math.floor(randomBetween(14, 45)));
    const taskEnd = addDays(taskStart, duration);
    const baselineVariance = Math.floor(randomBetween(-5, 5));

    const estimatedCost = randomBetween(25_000, 75_000);
    const actualCostVariance = randomBetween(-0.15, 0.2);
    const actualCost = estimatedCost * (1 + actualCostVariance);
    const progressPercent = Math.min(
      100,
      Math.max(0, Math.floor(randomBetween(30, 100)))
    );
    const status =
      progressPercent >= 100
        ? "complete"
        : progressPercent >= 70
        ? "active"
        : "active";

    return {
      projectId,
      name: `Task ${index + 1}`,
      description: "Stress test activity",
      startDate: taskStart,
      endDate: taskEnd,
      baselineStartDate: addDays(taskStart, baselineVariance),
      baselineEndDate: addDays(taskEnd, baselineVariance),
      estimatedCost: toMoney(estimatedCost),
      actualCost: toMoney(actualCost),
      progressPercent,
      status,
      phase: "Structural",
    };
  });
};

async function runStressTest() {
  let exitCode = 0;

  try {
    const organizationId = await ensureStressOrg();
    console.log(`📦 Using organization ${organizationId} (${STRESS_ORG_NAME})`);

    const insertedProjectIds: number[] = [];
    console.time("Database Insert");

    for (let i = 0; i < PROJECT_COUNT; i++) {
      const start = addDays(new Date(), -Math.floor(randomBetween(120, 365)));
      const durationDays = Math.floor(randomBetween(120, 240));
      const end = addDays(start, durationDays);
      const totalBudget = toMoney(randomBetween(1_000_000, 5_000_000));

      const [project] = await db
        .insert(projects)
        .values({
          organizationId,
          name: `Stress Project ${i + 1}`,
          description: "Enterprise scale benchmark project",
          location: "Benchmark City",
          startDate: start,
          endDate: end,
          totalBudget,
        })
        .returning({ id: projects.id });

      insertedProjectIds.push(project.id);

      const taskPayloads = buildTaskPayloads(project.id, start, end);
      await db.insert(tasks).values(taskPayloads);
    }

    console.timeEnd("Database Insert");
    console.log(
      `✅ Inserted ${PROJECT_COUNT} projects and ${
        PROJECT_COUNT * TASKS_PER_PROJECT
      } tasks for organization ${organizationId}`
    );

    const sampleProjectId =
      insertedProjectIds[Math.floor(Math.random() * insertedProjectIds.length)];

    console.time("Dashboard Query");
    const queryStart = performance.now();
    const dashboardData = await projectService.getDashboard(sampleProjectId);
    const queryDuration = performance.now() - queryStart;
    console.timeEnd("Dashboard Query");

    console.log(
      `📊 Dashboard payload – Project: ${dashboardData.project.name}, Tasks: ${dashboardData.tasks.length}`
    );
    console.log(
      `⏱️  Dashboard Query Duration (ms): ${queryDuration.toFixed(2)}`
    );

    if (queryDuration > 200) {
      console.warn(
        `⚠️ Query exceeded threshold (200ms). Observed: ${queryDuration.toFixed(2)}ms`
      );
    } else {
      console.log("🚀 Pass: Query time under 200ms.");
    }
  } catch (error) {
    exitCode = 1;
    console.error("Stress test failed:", error);
  } finally {
    await pool.end().catch(() => undefined);
    process.exit(exitCode);
  }
}

runStressTest();


























