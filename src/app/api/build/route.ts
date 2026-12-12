import { NextResponse } from "next/server";

/** The deployment now live, so an open tab can tell it's on an old build
 * (components/stale-build-guard.tsx). Public, tiny, never cached. */
export function GET() {
  const dpl = process.env.VERCEL_DEPLOYMENT_ID ?? process.env.NEXT_DEPLOYMENT_ID ?? null;
  return NextResponse.json({ dpl }, { headers: { "Cache-Control": "no-store" } });
}
