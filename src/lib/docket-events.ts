import { z } from "zod";
import { prisma } from "@/lib/prisma";

let probe: { at: number; ok: boolean } | null = null;
let triedCreate = false;

/* The DocketEvent table, created on demand (Rishaan approved turning events
   on, Oct 6). Additive and idempotent: IF NOT EXISTS everywhere, nothing
   existing is touched. Postgres in production, SQLite locally. */
const POSTGRES_SQL = [
  `CREATE TABLE IF NOT EXISTS "DocketEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "allDay" BOOLEAN NOT NULL DEFAULT false,
    "location" TEXT,
    "notes" TEXT,
    "color" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DocketEvent_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "DocketEvent_userId_startAt_idx" ON "DocketEvent"("userId", "startAt")`,
  `DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DocketEvent_userId_fkey') THEN
      ALTER TABLE "DocketEvent" ADD CONSTRAINT "DocketEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
  END $$`,
];

const SQLITE_SQL = [
  `CREATE TABLE IF NOT EXISTS "DocketEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startAt" DATETIME NOT NULL,
    "endAt" DATETIME NOT NULL,
    "allDay" BOOLEAN NOT NULL DEFAULT false,
    "location" TEXT,
    "notes" TEXT,
    "color" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DocketEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "DocketEvent_userId_startAt_idx" ON "DocketEvent"("userId", "startAt")`,
];


export async function ensureDocketEventsTable() {
  const sqlite = (process.env.DATABASE_URL ?? "").startsWith("file:");
  for (const statement of sqlite ? SQLITE_SQL : POSTGRES_SQL) await prisma.$executeRawUnsafe(statement);
}

/**
 * Whether the DocketEvent table exists. The first time it's found missing,
 * this creates it (once per server instance), so events just turn on.
 */
export async function docketEventsEnabled(): Promise<boolean> {
  if (probe && (probe.ok || Date.now() - probe.at < 60_000)) return probe.ok;
  const check = async () => {
    await prisma.docketEvent.findFirst({ select: { id: true } });
  };
  try {
    await check();
    probe = { at: Date.now(), ok: true };
  } catch {
    let ok = false;
    if (!triedCreate) {
      triedCreate = true;
      try {
        await ensureDocketEventsTable();
        await check();
        ok = true;
      } catch {
        // Stays off; the admin button can retry.
      }
    }
    probe = { at: Date.now(), ok };
  }
  return probe.ok;
}

/** After creating the table, so the next request sees events as on. */
export function resetDocketEventsProbe() {
  probe = null;
}

export const docketEventSchema = z
  .object({
    title: z.string().trim().min(1, "Give the event a name").max(200),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    allDay: z.boolean().default(false),
    location: z.string().trim().max(300).nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  })
  .refine((e) => e.endAt >= e.startAt, { message: "The event ends before it starts", path: ["endAt"] });

export function docketEventDTO(e: { id: string; title: string; startAt: Date; endAt: Date; allDay: boolean; location: string | null; notes: string | null; color: string | null }) {
  return { id: e.id, title: e.title, startAt: e.startAt.toISOString(), endAt: e.endAt.toISOString(), allDay: e.allDay, location: e.location, notes: e.notes, color: e.color };
}
