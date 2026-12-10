import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { withSharedUser } from "@/lib/auth";
import { BATCH_ROUTES as ROUTES } from "@/lib/batch-routes";

/*
 * Several reads in one request. Opening a page used to send about 18
 * separate requests (your account, assignments, classes, inbox, rewards,
 * notices...), and on Vercel each one is billed as its own function run,
 * which put Docket over the free plan's compute. The app now sends the
 * ones it needs at the same moment here, and each is answered by its own
 * route exactly as before. Only quick database reads are allowed (see
 * lib/batch-paths); anything that waits on Canvas stays separate.
 */

export async function POST(request: NextRequest) {
  return withSharedUser(() => answer(request));
}

async function answer(request: NextRequest) {
  try {
    await requireUser();
    const body = (await request.json().catch(() => null)) as { urls?: unknown } | null;
    const urls = Array.isArray(body?.urls) ? body.urls.filter((u): u is string => typeof u === "string").slice(0, 30) : [];
    if (!urls.length) return jsonError("Nothing to load", 422);
    const results = await Promise.all(
      urls.map(async (u) => {
        const url = new URL(u, request.url);
        const handler = url.origin === request.nextUrl.origin ? ROUTES[url.pathname as keyof typeof ROUTES] : undefined;
        if (!handler) return { status: 404, body: { error: "Not available" } };
        try {
          const res = await handler(new NextRequest(url, { headers: request.headers }));
          const text = await res.text();
          let parsed: unknown = null;
          try { parsed = text ? JSON.parse(text) : null; } catch { parsed = { error: "Bad response" }; }
          return { status: res.status, body: parsed };
        } catch {
          return { status: 500, body: { error: "Something went wrong" } };
        }
      })
    );
    return NextResponse.json({ results }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleApiError(err);
  }
}
