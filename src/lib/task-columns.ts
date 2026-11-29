import type { PrismaClient } from "@prisma/client";

/*
 * Columns added to Task on Oct 7 2026 (Rishaan approved adding them to
 * production). Additive and idempotent: ADD COLUMN IF NOT EXISTS, all
 * nullable, nothing existing touched. src/lib/prisma.ts runs this once per
 * server instance before the first Task query, so code that reads tasks
 * never sees a missing column. Keep in step with model Task in
 * prisma/schema.prisma.
 */
const COLUMNS: [name: string, pg: string, sqlite: string][] = [
  ["subtasks", "TEXT", "TEXT"],
  ["courseId", "TEXT", "TEXT"],
  ["reminderAt", "TIMESTAMP(3)", "DATETIME"],
  ["reminderPushedAt", "TIMESTAMP(3)", "DATETIME"],
  ["repeat", "TEXT", "TEXT"],
  ["estimateMinutes", "INTEGER", "INTEGER"],
  ["focusMinutes", "INTEGER", "INTEGER"],
  // Nov 29 2026 (detailed personal tasks): links JSON and an "In progress" status.
  ["links", "TEXT", "TEXT"],
  ["status", "TEXT", "TEXT"],
];

let ready: Promise<void> | null = null;

export function ensureTaskColumns(client: PrismaClient): Promise<void> {
  ready ??= (async () => {
    const pg = !(process.env.DATABASE_URL ?? "").startsWith("file:");
    if (pg) {
      for (const [name, type] of COLUMNS) await client.$executeRawUnsafe(`ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "${name}" ${type}`);
      return;
    }
    // SQLite has no ADD COLUMN IF NOT EXISTS.
    const have = new Set(((await client.$queryRawUnsafe(`PRAGMA table_info("Task")`)) as { name: string }[]).map((c) => c.name));
    for (const [name, , type] of COLUMNS) if (!have.has(name)) await client.$executeRawUnsafe(`ALTER TABLE "Task" ADD COLUMN "${name}" ${type}`);
  })().catch((err) => {
    ready = null; // try again on the next request
    throw err;
  });
  return ready;
}
