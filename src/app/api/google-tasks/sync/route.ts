import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { GOOGLE_TASKS_EVERY_MS, syncGoogleTasks } from "@/lib/google-tasks";
import { googleTasksAllowed } from "@/lib/google-tasks-flag";

/** POST: sync now. ?soon=1 (the quiet sync on a visit) skips it if the last
 * one was under ten minutes ago. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!(await googleTasksAllowed(user))) return NextResponse.json({ changed: 0 });
    const soon = request.nextUrl.searchParams.get("soon") === "1";
    const result = await syncGoogleTasks(user.id, user.timezone, soon ? { ifOlderThanMs: GOOGLE_TASKS_EVERY_MS } : { force: true });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
