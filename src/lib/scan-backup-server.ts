import { prisma } from "@/lib/prisma";

/*
 * Scan backups (3.23.0): each scan's PDF, kept with the student's account so
 * it's on every device they sign in on. Two additive tables, created on
 * first use (CREATE TABLE IF NOT EXISTS, the approved pattern of
 * client-reports-server.ts / admin-tables.ts): no foreign keys, nothing else
 * touched. The PDF is split into CHUNK_BYTES pieces, each stored as base64
 * text, so every request and response stays under the host's 4.5 MB
 * body limit and it works the same on SQLite (dev) and Postgres.
 */
export const CHUNK_BYTES = 2_400_000;
/** Per scan (matches MAX_SCAN_PDF) and per student. */
export const MAX_SCAN_BYTES = 10 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 150 * 1024 * 1024;
export const MAX_SCANS = 300;

const sqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
const ph = (n: number) => (sqlite() ? "?" : `$${n}`);

const SQL = [
  `CREATE TABLE IF NOT EXISTS "ScanBackup" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "pages" INTEGER NOT NULL DEFAULT 0,
    "size" INTEGER NOT NULL DEFAULT 0,
    "chunks" INTEGER NOT NULL DEFAULT 1,
    "assignmentId" TEXT,
    "assignmentName" TEXT,
    "courseName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'kept',
    "thumb" TEXT,
    "complete" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TEXT NOT NULL,
    "updatedAt" TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "ScanBackup_userId_idx" ON "ScanBackup"("userId")`,
  `CREATE TABLE IF NOT EXISTS "ScanChunk" (
    "scanId" TEXT NOT NULL,
    "idx" INTEGER NOT NULL,
    "data" TEXT NOT NULL,
    PRIMARY KEY ("scanId", "idx")
  )`,
];

let ready: Promise<boolean> | null = null;
export function scanBackupReady(): Promise<boolean> {
  ready ??= (async () => {
    try {
      for (const s of SQL) await prisma.$executeRawUnsafe(s);
      return true;
    } catch (err) {
      console.error("scan backup tables", err);
      ready = null;
      return false;
    }
  })();
  return ready;
}

export type ScanBackupRow = {
  id: string; name: string; pages: number; size: number; chunks: number;
  assignmentId: string | null; assignmentName: string | null; courseName: string | null;
  status: string; thumb: string | null; complete: number | boolean; createdAt: string; updatedAt: string;
};
export type ScanBackupMeta = Omit<ScanBackupRow, "complete"> & { complete: boolean };

const META_COLS = ["id", "name", "pages", "size", "chunks", "assignmentId", "assignmentName", "courseName", "status", "thumb", "complete", "createdAt", "updatedAt"];
const toMeta = (r: ScanBackupRow): ScanBackupMeta => ({ ...r, pages: Number(r.pages), size: Number(r.size), chunks: Number(r.chunks), complete: Number(r.complete) === 1 || r.complete === true });

export async function listScanBackups(userId: string): Promise<ScanBackupMeta[]> {
  if (!(await scanBackupReady())) return [];
  const rows = await prisma.$queryRawUnsafe<ScanBackupRow[]>(
    `SELECT ${META_COLS.map((c) => `"${c}"`).join(", ")} FROM "ScanBackup" WHERE "userId" = ${ph(1)} ORDER BY "createdAt" DESC`, userId,
  );
  return rows.map(toMeta);
}

export async function getScanBackup(userId: string, id: string): Promise<ScanBackupMeta | null> {
  if (!(await scanBackupReady())) return null;
  const rows = await prisma.$queryRawUnsafe<ScanBackupRow[]>(
    `SELECT ${META_COLS.map((c) => `"${c}"`).join(", ")} FROM "ScanBackup" WHERE "id" = ${ph(1)} AND "userId" = ${ph(2)}`, id, userId,
  );
  return rows[0] ? toMeta(rows[0]) : null;
}

/** What a student has stored, so one account can't fill the database. */
async function usage(userId: string, except: string): Promise<{ bytes: number; count: number }> {
  const rows = await prisma.$queryRawUnsafe<{ bytes: number | bigint | null; count: number | bigint }[]>(
    `SELECT SUM("size") AS "bytes", COUNT(*) AS "count" FROM "ScanBackup" WHERE "userId" = ${ph(1)} AND "id" <> ${ph(2)}`, userId, except,
  );
  return { bytes: Number(rows[0]?.bytes ?? 0), count: Number(rows[0]?.count ?? 0) };
}

export type NewBackup = {
  id: string; name: string; pages: number; size: number;
  assignmentId?: string | null; assignmentName?: string | null; courseName?: string | null; status?: string; thumb?: string | null; createdAt?: string;
};

/** Start (or restart) a backup. Throws "full" past the limits. */
export async function beginScanBackup(userId: string, b: NewBackup): Promise<{ chunks: number; chunkBytes: number }> {
  if (!(await scanBackupReady())) throw new Error("unavailable");
  if (b.size > MAX_SCAN_BYTES) throw new Error("too-big");
  const owner = await prisma.$queryRawUnsafe<{ userId: string }[]>(`SELECT "userId" FROM "ScanBackup" WHERE "id" = ${ph(1)}`, b.id);
  if (owner[0] && owner[0].userId !== userId) throw new Error("taken");
  const used = await usage(userId, b.id);
  if (used.count >= MAX_SCANS || used.bytes + b.size > MAX_TOTAL_BYTES) throw new Error("full");
  const chunks = Math.max(1, Math.ceil(b.size / CHUNK_BYTES));
  const now = new Date().toISOString();
  await prisma.$executeRawUnsafe(`DELETE FROM "ScanChunk" WHERE "scanId" = ${ph(1)}`, b.id);
  await prisma.$executeRawUnsafe(`DELETE FROM "ScanBackup" WHERE "id" = ${ph(1)} AND "userId" = ${ph(2)}`, b.id, userId);
  const cols = ["id", "userId", "name", "pages", "size", "chunks", "assignmentId", "assignmentName", "courseName", "status", "thumb", "complete", "createdAt", "updatedAt"];
  const vals = [b.id, userId, b.name, b.pages, b.size, chunks, b.assignmentId ?? null, b.assignmentName ?? null, b.courseName ?? null, b.status ?? "kept", b.thumb ?? null, 0, b.createdAt ?? now, now];
  await prisma.$executeRawUnsafe(`INSERT INTO "ScanBackup" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${cols.map((_, i) => ph(i + 1)).join(", ")})`, ...vals);
  return { chunks, chunkBytes: CHUNK_BYTES };
}

/** One piece of the PDF (base64). Marks the backup complete with the last one. */
export async function putScanChunk(userId: string, id: string, idx: number, data: string): Promise<{ complete: boolean }> {
  const meta = await getScanBackup(userId, id);
  if (!meta) throw new Error("missing");
  if (idx < 0 || idx >= meta.chunks) throw new Error("range");
  await prisma.$executeRawUnsafe(`DELETE FROM "ScanChunk" WHERE "scanId" = ${ph(1)} AND "idx" = ${ph(2)}`, id, idx);
  await prisma.$executeRawUnsafe(`INSERT INTO "ScanChunk" ("scanId", "idx", "data") VALUES (${ph(1)}, ${ph(2)}, ${ph(3)})`, id, idx, data);
  const have = await prisma.$queryRawUnsafe<{ n: number | bigint }[]>(`SELECT COUNT(*) AS "n" FROM "ScanChunk" WHERE "scanId" = ${ph(1)}`, id);
  const complete = Number(have[0]?.n ?? 0) >= meta.chunks;
  if (complete) await prisma.$executeRawUnsafe(`UPDATE "ScanBackup" SET "complete" = 1, "updatedAt" = ${ph(1)} WHERE "id" = ${ph(2)}`, new Date().toISOString(), id);
  return { complete };
}

export async function getScanChunk(userId: string, id: string, idx: number): Promise<string | null> {
  const meta = await getScanBackup(userId, id);
  if (!meta) return null;
  const rows = await prisma.$queryRawUnsafe<{ data: string }[]>(`SELECT "data" FROM "ScanChunk" WHERE "scanId" = ${ph(1)} AND "idx" = ${ph(2)}`, id, idx);
  return rows[0]?.data ?? null;
}

export async function updateScanBackup(userId: string, id: string, patch: { name?: string; status?: string }): Promise<boolean> {
  const meta = await getScanBackup(userId, id);
  if (!meta) return false;
  await prisma.$executeRawUnsafe(
    `UPDATE "ScanBackup" SET "name" = ${ph(1)}, "status" = ${ph(2)}, "updatedAt" = ${ph(3)} WHERE "id" = ${ph(4)} AND "userId" = ${ph(5)}`,
    patch.name ?? meta.name, patch.status ?? meta.status, new Date().toISOString(), id, userId,
  );
  return true;
}

export async function deleteScanBackup(userId: string, id: string): Promise<void> {
  if (!(await scanBackupReady())) return;
  const meta = await getScanBackup(userId, id);
  if (!meta) return;
  await prisma.$executeRawUnsafe(`DELETE FROM "ScanChunk" WHERE "scanId" = ${ph(1)}`, id);
  await prisma.$executeRawUnsafe(`DELETE FROM "ScanBackup" WHERE "id" = ${ph(1)} AND "userId" = ${ph(2)}`, id, userId);
}

/** Deleting an account takes its scans with it (no foreign key to cascade). */
export async function deleteAllScanBackups(userId: string): Promise<void> {
  if (!(await scanBackupReady())) return;
  await prisma.$executeRawUnsafe(`DELETE FROM "ScanChunk" WHERE "scanId" IN (SELECT "id" FROM "ScanBackup" WHERE "userId" = ${ph(1)})`, userId);
  await prisma.$executeRawUnsafe(`DELETE FROM "ScanBackup" WHERE "userId" = ${ph(1)}`, userId);
}
