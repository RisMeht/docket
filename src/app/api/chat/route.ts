import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { getSession } from "@/lib/auth";
import { hit, hitAll, tooMany } from "@/lib/rate-limit";
import { pairsOf } from "@/lib/friends";
import { block, blockedBy, conversation, report, send, threads, unblock, unreadCount } from "@/lib/chat";
import { REPORT_REASONS } from "@/lib/chat-filter";

/* Friend chat. `GET` lists your conversations; `GET ?with=<id>` opens one.
   Only friends can message each other, and only from their own account. */

async function me() {
  const user = await requireUser();
  return { user, shared: !!(await getSession())?.via };
}

export async function GET(request: NextRequest) {
  try {
    const { user, shared } = await me();
    if (shared) return jsonError("Messages are only for your own account", 403);
    const other = request.nextUrl.searchParams.get("with");
    if (other) {
      const limit = await hit(`chat-read:${user.id}`, 900, 3600);
      if (!limit.ok) return tooMany(limit.retryAfter);
      const c = await conversation(user.id, other.slice(0, 64));
      return c ? NextResponse.json(c) : jsonError("You can only message friends", 404);
    }
    const friendIds = (await pairsOf(user.id)).filter((p) => p.status === "friends").map((p) => (p.a === user.id ? p.b : p.a));
    const [list, unread, blockedList] = await Promise.all([threads(user.id, friendIds), unreadCount(user.id), blockedBy(user.id)]);
    return NextResponse.json({ threads: list, unread, blocked: blockedList });
  } catch (err) {
    return handleApiError(err);
  }
}

const id = z.string().min(1).max(64);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), to: id, body: z.string().max(2000) }),
  z.object({ action: z.enum(["block", "unblock"]), userId: id }),
  z.object({ action: z.literal("report"), userId: id, reason: z.enum(REPORT_REASONS.map((r) => r.id) as [string, ...string[]]), note: z.string().max(500).default(""), block: z.boolean().default(true) }),
]);

export async function POST(request: NextRequest) {
  try {
    const { user, shared } = await me();
    if (shared) return jsonError("Messages are only for your own account", 403);
    const parsed = Body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Something's off with that message", 400);
    const b = parsed.data;
    if (b.action === "send") {
      const limit = await hitAll([[`chat-send:${user.id}`, 20, 60], [`chat-day:${user.id}`, 400, 86_400]]);
      if (!limit.ok) return tooMany(limit.retryAfter, "You're sending a lot. Take a breath and try again in a minute.");
      const r = await send(user.id, b.to, b.body);
      if (r.problem) return jsonError(r.problem, 422);
      return NextResponse.json({ message: r.message, masked: r.masked });
    }
    const limit = await hit(`chat-safety:${user.id}`, 30, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    if (b.action === "block") await block(user.id, b.userId);
    else if (b.action === "unblock") await unblock(user.id, b.userId);
    else if (b.action === "report") await report(user.id, b.userId, b.reason as Parameters<typeof report>[2], b.note, b.block);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
