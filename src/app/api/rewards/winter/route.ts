import { NextResponse } from "next/server";
import { DateTime } from "luxon";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { pairsOf } from "@/lib/friends";
import { giftRushBoard } from "@/lib/rewards/server";
import { winterAccess } from "@/lib/rewards/winter-flag";
import { mondayOf } from "@/lib/rewards/winter";

/** Gift Rush: this week's best scores, yours and your friends'. */
export async function GET() {
  try {
    const user = await requireUser();
    if (!(await winterAccess(user))) return jsonError("Winter Break isn't on for you yet", 404);
    const week = mondayOf(DateTime.now().setZone(user.timezone || "UTC").toISODate()!);
    const friends = (await pairsOf(user.id)).filter((p) => p.status === "friends").map((p) => (p.a === user.id ? p.b : p.a));
    return NextResponse.json({ week, board: await giftRushBoard(user.id, week, friends) });
  } catch (err) {
    return handleApiError(err);
  }
}
