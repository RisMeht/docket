import { NextResponse } from "next/server";
import { canvasOAuthBaseUrl, isCanvasOAuthConfigured } from "@/lib/canvas/oauth";

/** Only the public school address leaves the server. No parallel build-time feature flag. */
export function GET() {
  return NextResponse.json({ baseUrl: isCanvasOAuthConfigured() ? canvasOAuthBaseUrl() : null }, { headers: { "Cache-Control": "no-store" } });
}
