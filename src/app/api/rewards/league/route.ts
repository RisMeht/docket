import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { getSession } from "@/lib/auth";
import { joinLeague, leagueView, leaveLeague } from "@/lib/rewards/league";
import { readState } from "@/lib/rewards/server";

const body = z.object({ type: z.enum(["join", "leave", "sync"]) });

async function guard() {
  const user = await requireUser();
  if ((await getSession())?.via) return { user, blocked: true as const };
  return { user, blocked: false as const };
}

export async function GET() {
  try {
    const { user, blocked } = await guard();
    if (blocked) return NextResponse.json({ league: null });
    if (!(await readState(user.id))) return NextResponse.json({ league: null });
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
    if (type === "join") await joinLeague(user.id, user.name, user.timezone);
    if (type === "leave") await leaveLeague(user.id);
    return NextResponse.json({ league: await leagueView(user.id, user.name, user.timezone, { sync: type !== "leave" }) });
  } catch (err) {
    return handleApiError(err);
  }
}
