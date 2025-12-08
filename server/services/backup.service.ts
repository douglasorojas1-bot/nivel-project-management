import { promises as fs } from "fs";
import path from "path";
import { sql } from "drizzle-orm";

import { db } from "../db";
import { organizations, projects, tasks, users } from "@shared/schema";

const BACKUP_DIR = path.resolve(process.cwd(), "storage", "backups");

type BackupPayload = {
  organizations: typeof organizations.$inferSelect[];
  projects: typeof projects.$inferSelect[];
  tasks: typeof tasks.$inferSelect[];
  users: typeof users.$inferSelect[];
  taskHistory: Record<string, unknown>[];
};

const formatTimestamp = () => {
  const now = new Date();
  const pad = (num: number) => String(num).padStart(2, "0");

  return [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
  ].join("-") + "_" + [
    pad(now.getHours()),
    pad(now.getMinutes()),
  ].join("-");
};

const readTaskHistory = async (): Promise<Record<string, unknown>[]> => {
  try {
    const result: any = await db.execute(sql`select * from task_history order by id`);
    if (result?.rows) {
      return result.rows as Record<string, unknown>[];
    }
    return Array.isArray(result) ? result : [];
  } catch (error: any) {
    if (error?.code === "42P01") {
      console.warn("⚠️ task_history table not found; exporting empty history array.");
      return [];
    }
    throw error;
  }
};

export const performBackup = async () => {
  await fs.mkdir(BACKUP_DIR, { recursive: true });

  const [orgs, projectList, taskList, userList, taskHistory] = await Promise.all([
    db.select().from(organizations),
    db.select().from(projects),
    db.select().from(tasks),
    db.select().from(users),
    readTaskHistory(),
  ]);

  const payload: BackupPayload = {
    organizations: orgs,
    projects: projectList,
    tasks: taskList,
    users: userList,
    taskHistory,
  };

  const filename = `backup_${formatTimestamp()}.json`;
  const filePath = path.join(BACKUP_DIR, filename);

  await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf-8");

  return {
    filename,
    filePath,
    message: `Backup complete: ${filename}`,
  };
};


























