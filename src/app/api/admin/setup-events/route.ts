import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/admin";
import { docketEventsEnabled, ensureDocketEventsTable, resetDocketEventsProbe } from "@/lib/docket-events";

/*
 * One-time, admin-only switch for Docket's own calendar events: creates the
 * DocketEvent table if it doesn't exist yet. Additive and idempotent (every
 * statement is IF NOT EXISTS / guarded), so it never touches existing data
 * and clicking twice is harmless. It runs with the deployment's own
 * DATABASE_URL, so no credentials leave Vercel.
 */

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
    await ensureDocketEventsTable();
    resetDocketEventsProbe();
    return NextResponse.json({ enabled: await docketEventsEnabled() });
  } catch (err) {
    return handleApiError(err);
  }
}
