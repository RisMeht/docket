import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { BATCHABLE } from "@/lib/batch-paths";
import { withSharedUser } from "@/lib/auth";
import { GET as me } from "@/app/api/auth/me/route";
import { GET as assignments } from "@/app/api/assignments/route";
import { GET as courses } from "@/app/api/courses/route";
import { GET as tasks } from "@/app/api/tasks/route";
import { GET as inbox } from "@/app/api/inbox/route";
import { GET as discussions } from "@/app/api/discussions/route";
import { GET as announcement } from "@/app/api/announcement/route";
import { GET as broadcasts } from "@/app/api/broadcasts/route";
import { GET as notifications } from "@/app/api/notifications/route";
import { GET as workspaces } from "@/app/api/workspaces/route";
import { GET as readState } from "@/app/api/feed/read-state/route";
import { GET as icsCalendars } from "@/app/api/ics-calendars/route";
import { GET as rewards } from "@/app/api/rewards/route";
import { GET as league } from "@/app/api/rewards/league/route";
import { GET as plan } from "@/app/api/plan/route";
import { GET as notes } from "@/app/api/notes/route";
import { GET as lists } from "@/app/api/lists/route";
import { GET as events } from "@/app/api/events/route";
import { GET as messages } from "@/app/api/messages/route";

/*
 * Several reads in one request. Opening a page used to send about 18
 * separate requests (your account, assignments, classes, inbox, rewards,
 * notices...), and on Vercel each one is billed as its own function run,
 * which put Docket over the free plan's compute. The app now sends the
 * ones it needs at the same moment here, and each is answered by its own
 * route exactly as before. Only quick database reads are allowed (see
 * lib/batch-paths); anything that waits on Canvas stays separate.
 */
type Handler = (request: NextRequest) => Promise<Response> | Response;
const ROUTES: Record<(typeof BATCHABLE)[number], Handler> = {
  "/api/auth/me": me, "/api/assignments": assignments, "/api/courses": courses, "/api/tasks": tasks, "/api/inbox": inbox,
  "/api/discussions": discussions, "/api/announcement": announcement, "/api/broadcasts": broadcasts, "/api/notifications": notifications,
  "/api/workspaces": workspaces, "/api/feed/read-state": readState, "/api/ics-calendars": icsCalendars, "/api/rewards": rewards,
  "/api/rewards/league": league, "/api/plan": plan, "/api/notes": notes, "/api/lists": lists, "/api/events": events, "/api/messages": messages,
};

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
