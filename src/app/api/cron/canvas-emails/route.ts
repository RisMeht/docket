import { NextRequest, NextResponse } from "next/server";
import { flushCanvasEmails } from "@/lib/canvas-email/server";

export const maxDuration = 300;

/** Vercel Cron (vercel.json), early evening Pacific: sends the daily Canvas
 * digests and anything held. The GitHub tick also flushes, but GitHub
 * skips most of its scheduled runs (3 of 16 ran on Dec 8-9), so the
 * digest can't depend on it. Apps and the extension flush their own
 * student's mail when they sync, too. */
export async function GET(request: NextRequest) {
  const auth = request.headers.get("authorization");
  const ok = [process.env.CRON_SECRET, process.env.TICK_SECRET].some((s) => s && auth === `Bearer ${s}`);
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await flushCanvasEmails(240_000));
}
