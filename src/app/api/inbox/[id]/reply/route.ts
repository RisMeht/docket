import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { CanvasActionError, replyToThread } from "@/lib/canvas/inbox-actions";

/** Sends a reply to a Canvas Inbox thread, then refreshes that thread. */
export async function POST(request: Request, ctx: RouteContext<"/api/inbox/[id]/reply">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    await replyToThread(user.id, id, String((await request.json())?.body ?? ""));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof CanvasActionError) return jsonError(err.message, err.status);
    return handleApiError(err);
  }
}
