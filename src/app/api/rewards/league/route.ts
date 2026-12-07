import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { getSession } from "@/lib/auth";
import { globalView, joinLeague, leaguePeek, leagueView, leaveLeague, syncLeagueMembers } from "@/lib/rewards/league";
import { hit, tooMany } from "@/lib/rate-limit";
import { applyAction, readState } from "@/lib/rewards/server";

const body = z.object({ type: z.enum(["join", "leave", "sync"]) });

async function guard() {
  const user = await requireUser();
  if ((await getSession())?.via) return { user, blocked: true as const };
  return { user, blocked: false as const };
}

export async function GET(request: NextRequest) {
  try {
    const { user, blocked } = await guard();
    if (blocked) return NextResponse.json({ league: null });
    // A look at another league's top ten (?peek=<tier>).
    const peek = request.nextUrl.searchParams.get("peek");
    if (peek !== null) {
      const limit = await hit(`league-peek:${user.id}`, 60, 3600);
      if (!limit.ok) return tooMany(limit.retryAfter);
      const view = await leaguePeek(user.id, user.timezone, Number(peek));
      return view ? NextResponse.json({ peek: view }) : jsonError("That league doesn't exist", 404);
    }
    // This week's top three across every league (?global=1).
    if (request.nextUrl.searchParams.get("global") !== null) {
      const limit = await hit(`league-global:${user.id}`, 60, 3600);
      if (!limit.ok) return tooMany(limit.retryAfter);
      return NextResponse.json({ global: await globalView(user.id, user.timezone) });
    }
    const stored = await readState(user.id);
    if (!stored) return NextResponse.json({ league: null });
    // Put everyone with Canvas connected who was active this week on the board first (at most every five minutes),
    // so the list is complete the first time anyone looks, not only after each student opens the app.
    await syncLeagueMembers().catch(() => 0);
    // The student looking is in unless they opted out (or turned Rewards off).
    if (stored.prefs.enabled && !stored.prefs.leagueOut) await joinLeague(user.id, user.name, user.timezone);
    return NextResponse.json({ league: await leagueView(user.id, user.name, user.timezone) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, blocked } = await guard();
    if (blocked) return jsonError("Leagues are only for your own workspace", 403);
    const { type } = body.parse(await request.json());
    if (!(await readState(user.id))) return jsonError("Open Rewards first", 422);
    if (type === "join") {
      await applyAction(user.id, user.timezone, { type: "prefs", prefs: { leagueOut: false } });
      await joinLeague(user.id, user.name, user.timezone);
    }
    if (type === "leave") {
      await applyAction(user.id, user.timezone, { type: "prefs", prefs: { leagueOut: true } });
      await leaveLeague(user.id);
    }
    return NextResponse.json({ league: await leagueView(user.id, user.name, user.timezone, { sync: type !== "leave" }) });
  } catch (err) {
    return handleApiError(err);
  }
}
