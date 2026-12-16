import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { disconnectGoogleTasks, googleTasksStatus, setGoogleListOn } from "@/lib/google-tasks";
import { googleTasksAllowed } from "@/lib/google-tasks-flag";

export async function GET() {
  try {
    const user = await requireUser();
    if (!(await googleTasksAllowed(user))) return NextResponse.json({ configured: false, connected: false });
    return NextResponse.json(await googleTasksStatus(user.id));
  } catch (err) {
    return handleApiError(err);
  }
}

const patch = z.object({ listId: z.string().min(1).max(200), on: z.boolean() });

/** Turn one Google list on or off. */
export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!(await googleTasksAllowed(user))) return NextResponse.json({ error: "Not available" }, { status: 404 });
    const body = patch.parse(await request.json());
    await setGoogleListOn(user.id, body.listId, body.on);
    return NextResponse.json(await googleTasksStatus(user.id));
  } catch (err) {
    return handleApiError(err);
  }
}

/** Disconnect. ?remove=1 also deletes the tasks that came from Google. */
export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser();
    await disconnectGoogleTasks(user.id, request.nextUrl.searchParams.get("remove") === "1");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
