import { ne } from "drizzle-orm";

import { db, pool } from "../server/db";
import { projects } from "../shared/schema";

const KEEP_PROJECT = "Sample Project - Commercial Office";

async function main() {
  let exitCode = 0;

  try {
    // Show what exists before cleanup
    const allProjects = await db.query.projects.findMany();
    console.log(`Found ${allProjects.length} project(s) in the database:`);
    for (const p of allProjects) {
      console.log(`  - [id=${p.id}] "${p.name}"`);
    }

    const toDelete = allProjects.filter((p) => p.name !== KEEP_PROJECT);
    if (toDelete.length === 0) {
      console.log(`\nNothing to delete. Only "${KEEP_PROJECT}" exists.`);
      return;
    }

    console.log(`\nDeleting ${toDelete.length} project(s) (keeping "${KEEP_PROJECT}")...`);
    console.log("(Dependent rows — tasks, change orders, baselines, scenarios, chat messages — will cascade-delete automatically.)\n");

    const result = await db
      .delete(projects)
      .where(ne(projects.name, KEEP_PROJECT))
      .returning({ id: projects.id, name: projects.name });

    for (const row of result) {
      console.log(`  Deleted: [id=${row.id}] "${row.name}"`);
    }

    console.log(`\nDone. ${result.length} project(s) removed.`);
  } catch (error) {
    exitCode = 1;
    console.error("Cleanup failed:", error);
  } finally {
    await pool.end().catch(() => undefined);
    process.exit(exitCode);
  }
}

main();
