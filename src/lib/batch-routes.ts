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
import { GET as friends } from "@/app/api/friends/route";
import { GET as referralGems } from "@/app/api/referrals/gems/route";
import { GET as shared } from "@/app/api/shared/route";
import { GET as canvasEvents } from "@/app/api/canvas/events/route";
import { GET as calendarHidden } from "@/app/api/calendar/hidden/route";
import { GET as canvasChanges } from "@/app/api/canvas/changes/route";
import { GET as holiday } from "@/app/api/rewards/holiday/route";
import { GET as goals } from "@/app/api/user/goals/route";
import { GET as family } from "@/app/api/user/family/route";
import { GET as coursePeople } from "@/app/api/courses/[id]/people/route";
import { GET as courseFiles } from "@/app/api/courses/[id]/files/route";
import { GET as courseModules } from "@/app/api/courses/[id]/modules/route";
import { GET as coursePages } from "@/app/api/courses/[id]/pages/route";


/** Each batchable read, answered by its own route (used by /api/batch and
 * by pages that render their first data on the server). */
type Handler = (request: NextRequest) => Promise<Response> | Response;
export const BATCH_ROUTES: Record<(typeof BATCHABLE)[number], Handler> = {
  "/api/auth/me": me, "/api/assignments": assignments, "/api/courses": courses, "/api/tasks": tasks, "/api/inbox": inbox,
  "/api/discussions": discussions, "/api/announcement": announcement, "/api/broadcasts": broadcasts, "/api/notifications": notifications,
  "/api/workspaces": workspaces, "/api/feed/read-state": readState, "/api/ics-calendars": icsCalendars, "/api/rewards": rewards,
  "/api/rewards/league": league, "/api/plan": plan, "/api/notes": notes, "/api/lists": lists, "/api/events": events, "/api/messages": messages,
};

/** Quick database reads the server also answers for a page's first paint,
 * but that aren't batched on the client (they have their own refresh
 * rules). */
const SSR_ONLY: Record<string, Handler> = {
  "/api/friends": friends, "/api/referrals/gems": referralGems, "/api/shared": shared,
  "/api/canvas/events": () => canvasEvents(), "/api/calendar/hidden": () => calendarHidden(), "/api/canvas/changes": () => canvasChanges(),
  "/api/rewards/holiday": () => holiday(), "/api/user/goals": () => goals(), "/api/user/family": family,
};

/** A class's own saved reads (people, files, modules, pages): database
 * only, already synced from Canvas. */
type CourseHandler = (request: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response> | Response;
const COURSE_READS: Record<string, CourseHandler> = {
  people: coursePeople as CourseHandler, files: courseFiles as CourseHandler, modules: courseModules as CourseHandler, pages: coursePages as CourseHandler,
};

function handlerFor(pathname: string): Handler | undefined {
  const direct = BATCH_ROUTES[pathname as keyof typeof BATCH_ROUTES] ?? SSR_ONLY[pathname];
  if (direct) return direct;
  const m = /^\/api\/courses\/([^/]+)\/(people|files|modules|pages)$/.exec(pathname);
  if (!m) return undefined;
  const [, id, what] = m;
  return (request) => COURSE_READS[what](request, { params: Promise.resolve({ id: decodeURIComponent(id) }) });
}

/** Runs the given reads in this request (the signed-in student's cookies)
 * and returns their bodies keyed by URL, for SWR's fallback. A read that
 * fails is left out, so the page just fetches it as before. */
export async function preloadReads(urls: readonly string[], base: string, headers: Headers): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  await Promise.all(
    urls.map(async (u) => {
      const url = new URL(u, base);
      const handler = handlerFor(url.pathname);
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
