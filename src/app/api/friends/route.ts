import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { hit, tooMany } from "@/lib/rate-limit";
import { ownerOf } from "@/lib/referral";
import { parseInviteCode } from "@/lib/invite-code";
import { cheer, overview, pairsOf, raceAction, removeFriend, requestFriend, respond, sendGems } from "@/lib/friends";
import { NUDGES } from "@/lib/friends-rules";
import { unreadCount } from "@/lib/chat";

const nudge = z.enum(NUDGES.map((n) => n.id) as [string, ...string[]]);

/** Your friends, requests, and buddy streaks (paying any milestones reached).
 * `?count=1` is the cheap version for the sidebar and Summary: just how many
 * friends and how many requests are waiting for you. */
export async function GET(request: Request) {
  try {
    const user = await requireUser();
    if (new URL(request.url).searchParams.get("count")) {
      const pairs = await pairsOf(user.id);
      return NextResponse.json({ friends: pairs.filter((p) => p.status === "friends").length, requests: pairs.filter((p) => p.status === "pending" && p.from !== user.id).length, messages: await unreadCount(user.id).catch(() => 0) });
    }
    return NextResponse.json(await overview(user.id));
  } catch (err) {
    return handleApiError(err);
  }
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request"), userId: z.string().min(1).max(64).optional(), code: z.string().max(80).optional() }),
  z.object({ action: z.enum(["accept", "decline", "remove"]), userId: z.string().min(1).max(64) }),
  z.object({ action: z.literal("cheer"), userId: z.string().min(1).max(64), nudge: nudge.optional() }),
  z.object({ action: z.literal("gems"), userId: z.string().min(1).max(64), amount: z.number().int().min(1).max(100) }),
  z.object({ action: z.literal("race"), userId: z.string().min(1).max(64), step: z.enum(["start", "accept", "decline", "cancel"]), goal: z.number().int().min(1).max(20).optional() }),
]);

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const limit = await hit(`friends:${user.id}`, 60, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const parsed = Body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Something's off with that request", 400);
    const b = parsed.data;
    if (b.action === "request") {
      let target = b.userId ?? null;
      if (!target && b.code) {
        const code = parseInviteCode(b.code);
        const owner = code ? await ownerOf(code) : null;
        if (!owner) return jsonError("That code doesn't match anyone. It's 6 letters and numbers.", 404);
        target = owner.id;
      }
      if (!target) return jsonError("Who do you want to add?", 400);
      const r = await requestFriend(user.id, target);
      if (r.problem) return jsonError(r.problem, 409);
      return NextResponse.json({ ok: true, status: r.status });
    }
    if (b.action === "accept" || b.action === "decline") {
      const r = await respond(user.id, b.userId, b.action === "accept");
      if (r.problem) return jsonError(r.problem, 409);
      return NextResponse.json({ ok: true });
    }
    if (b.action === "race") {
      const problem = await raceAction(user.id, b.userId, b.step, b.goal);
      if (problem) return jsonError(problem, 409);
      return NextResponse.json({ ok: true });
    }
    if (b.action === "remove") {
      await removeFriend(user.id, b.userId);
      return NextResponse.json({ ok: true });
    }
    if (b.action === "gems") {
      const g = await hit(`gems:${user.id}`, 10, 3600);
      if (!g.ok) return tooMany(g.retryAfter);
      const problem = await sendGems(user.id, b.userId, b.amount);
      if (problem) return jsonError(problem, 409);
      return NextResponse.json({ ok: true });
    }
    const problem = await cheer(user.id, b.userId, (b.action === "cheer" ? b.nudge : undefined) as Parameters<typeof cheer>[2]);
    if (problem) return jsonError(problem, 409);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
