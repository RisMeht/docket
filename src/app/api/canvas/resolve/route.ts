import { NextResponse, type NextRequest } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { resolveCanvasLink } from "@/lib/canvas/resolve-link";

/** What a Canvas link opens inside Docket (see src/lib/canvas/links.ts). */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = await request.json().catch(() => null);
    const href = typeof body?.href === "string" ? body.href.slice(0, 2000) : "";
    if (!href) return jsonError("href is required", 422);
    return NextResponse.json(await resolveCanvasLink(user.id, href, request.nextUrl.origin));
  } catch (err) {
    return handleApiError(err);
  }
}
