import { NextResponse } from "next/server";
import { clientReportsReady } from "@/lib/client-reports-server";
import { scanBackupReady } from "@/lib/scan-backup-server";

/** For checking a deploy: makes sure the tables created at runtime are there
 * and says so. Public: two booleans, no data. Creating is additive and
 * happens once per server instance. */
export async function GET() {
  const [scans, crashLog] = await Promise.all([scanBackupReady(), clientReportsReady()]);
  return NextResponse.json({ scans, crashLog }, { status: scans && crashLog ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
