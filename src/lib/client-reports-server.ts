import { prisma } from "@/lib/prisma";

/*
 * The crash and glitch log behind Admin > Reports: one additive table,
 * created on first use (CREATE TABLE IF NOT EXISTS, the approved pattern of
 * lib/rewards/server.ts and admin-tables.ts). No foreign keys, nothing else
 * touched. Rows older than 60 days are dropped as new ones arrive.
 */
const sqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
const ph = (n: number) => (sqlite() ? "?" : `$${n}`);

const SQL = [
  `CREATE TABLE IF NOT EXISTS "ClientReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "message" TEXT NOT NULL DEFAULT '',
    "detail" TEXT,
    "note" TEXT,
    "screenshot" TEXT,
    "path" TEXT NOT NULL DEFAULT '',
    "build" TEXT,
    "device" TEXT,
    "createdAt" TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "ClientReport_createdAt_idx" ON "ClientReport"("createdAt")`,
];

let ready: Promise<boolean> | null = null;
export function clientReportsReady(): Promise<boolean> {
  ready ??= (async () => {
    try {
      for (const s of SQL) await prisma.$executeRawUnsafe(s);
      return true;
    } catch (err) {
      console.error("client reports table", err);
      ready = null;
      return false;
    }
  })();
  return ready;
}

export type ClientReportRow = {
  id: string; userId: string | null; kind: string; name: string; message: string; detail: string | null; note: string | null;
  screenshot: string | null; path: string; build: string | null; device: string | null; createdAt: string;
};

export async function saveClientReport(r: Omit<ClientReportRow, "id" | "createdAt">): Promise<void> {
  if (!(await clientReportsReady())) return;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const cols = ["id", "userId", "kind", "name", "message", "detail", "note", "screenshot", "path", "build", "device", "createdAt"];
  const vals = [id, r.userId, r.kind, r.name, r.message, r.detail, r.note, r.screenshot, r.path, r.build, r.device, now];
  await prisma.$executeRawUnsafe(`INSERT INTO "ClientReport" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${cols.map((_, i) => ph(i + 1)).join(", ")})`, ...vals);
  // Keep the log bounded.
  if (Math.random() < 0.05) {
    const cutoff = new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString();
    await prisma.$executeRawUnsafe(`DELETE FROM "ClientReport" WHERE "createdAt" < ${ph(1)}`, cutoff).catch(() => {});
  }
}

/** Newest first, without screenshots (they load one at a time). */
export async function listClientReports(limit = 300): Promise<(Omit<ClientReportRow, "screenshot"> & { hasShot: boolean })[]> {
  if (!(await clientReportsReady())) return [];
  const rows = await prisma.$queryRawUnsafe<(Omit<ClientReportRow, "screenshot"> & { hasShot: number | boolean | bigint })[]>(
    `SELECT "id", "userId", "kind", "name", "message", "detail", "note", "path", "build", "device", "createdAt", CASE WHEN "screenshot" IS NULL THEN 0 ELSE 1 END AS "hasShot" FROM "ClientReport" ORDER BY "createdAt" DESC LIMIT ${Math.max(1, Math.min(1000, Math.floor(limit)))}`,
  );
  return rows.map((r) => ({ ...r, hasShot: Number(r.hasShot) === 1 }));
}

export async function clientReportShot(id: string): Promise<string | null> {
  if (!(await clientReportsReady())) return null;
  const rows = await prisma.$queryRawUnsafe<{ screenshot: string | null }[]>(`SELECT "screenshot" FROM "ClientReport" WHERE "id" = ${ph(1)}`, id);
  return rows[0]?.screenshot ?? null;
}

export async function deleteClientReport(id: string): Promise<void> {
  if (!(await clientReportsReady())) return;
  await prisma.$executeRawUnsafe(`DELETE FROM "ClientReport" WHERE "id" = ${ph(1)}`, id);
}
