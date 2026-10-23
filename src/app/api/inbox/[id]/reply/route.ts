import { NextResponse } from "next/server";
import { hit, tooMany } from "@/lib/rate-limit";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { CanvasActionError, replyToThread } from "@/lib/canvas/inbox-actions";

/** Sends a reply to a Canvas Inbox thread, then refreshes that thread. */
export async function POST(request: Request, ctx: RouteContext<"/api/inbox/[id]/reply">) {
  try {
    const user = await requireUser();
    const limit = await hit(`reply:${user.id}`, 60, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const { id } = await ctx.params;
    const input = (await request.json().catch(() => ({}))) as { body?: unknown; attachmentIds?: unknown };
    const ids = Array.isArray(input.attachmentIds) ? input.attachmentIds.map(String).filter((x) => /^\d+$/.test(x)).slice(0, 10) : [];
    await replyToThread(user.id, id, String(input.body ?? ""), ids);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof CanvasActionError) return jsonError(err.message, err.status);
    return handleApiError(err);
  }
}
