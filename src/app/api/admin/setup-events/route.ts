import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { docketEventsEnabled, resetDocketEventsProbe } from "@/lib/docket-events";

/*
 * One-time, admin-only switch for Docket's own calendar events: creates the
 * DocketEvent table if it doesn't exist yet. Additive and idempotent (every
 * statement is IF NOT EXISTS / guarded), so it never touches existing data
 * and clicking twice is harmless. It runs with the deployment's own
 * DATABASE_URL, so no credentials leave Vercel.
 */

const POSTGRES = [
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

const SQLITE = [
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

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ enabled: await docketEventsEnabled() });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    await requireAdmin();
    const sqlite = (process.env.DATABASE_URL ?? "").startsWith("file:");
    for (const sql of sqlite ? SQLITE : POSTGRES) await prisma.$executeRawUnsafe(sql);
    resetDocketEventsProbe();
    return NextResponse.json({ enabled: await docketEventsEnabled() });
  } catch (err) {
    return handleApiError(err);
  }
}
