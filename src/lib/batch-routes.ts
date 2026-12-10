import { NextRequest } from "next/server";
import type { BATCHABLE } from "@/lib/batch-paths";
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


/** Each batchable read, answered by its own route (used by /api/batch and
 * by pages that render their first data on the server). */
type Handler = (request: NextRequest) => Promise<Response> | Response;
export const BATCH_ROUTES: Record<(typeof BATCHABLE)[number], Handler> = {
  "/api/auth/me": me, "/api/assignments": assignments, "/api/courses": courses, "/api/tasks": tasks, "/api/inbox": inbox,
  "/api/discussions": discussions, "/api/announcement": announcement, "/api/broadcasts": broadcasts, "/api/notifications": notifications,
  "/api/workspaces": workspaces, "/api/feed/read-state": readState, "/api/ics-calendars": icsCalendars, "/api/rewards": rewards,
  "/api/rewards/league": league, "/api/plan": plan, "/api/notes": notes, "/api/lists": lists, "/api/events": events, "/api/messages": messages,
};

/** Runs the given reads in this request (the signed-in student's cookies)
 * and returns their bodies keyed by URL, for SWR's fallback. A read that
 * fails is left out, so the page just fetches it as before. */
export async function preloadReads(urls: readonly string[], base: string, headers: Headers): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  await Promise.all(
    urls.map(async (u) => {
      const url = new URL(u, base);
      const handler = BATCH_ROUTES[url.pathname as keyof typeof BATCH_ROUTES];
      if (!handler) return;
      try {
        const res = await handler(new NextRequest(url, { headers }));
        if (res.ok) out[u] = await res.json();
      } catch {
        // left for the client
      }
    })
  );
  return out;
}
