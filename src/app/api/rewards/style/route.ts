import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { hit, tooMany } from "@/lib/rate-limit";
import { styleAction, styleView } from "@/lib/rewards/style-contest-server";

/** The weekly style contest in your League group. */
export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json(await styleView(user.id, user.timezone));
  } catch (err) {
    return handleApiError(err);
  }
}

const Body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("enter") }),
  z.object({ type: z.literal("leave") }),
  z.object({ type: z.literal("vote"), ids: z.array(z.string().max(64)).max(3) }),
]);

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const limit = await hit(`style:${user.id}`, 60, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const b = Body.safeParse(await request.json().catch(() => null));
    if (!b.success) return jsonError("Something's off with that request", 400);
    const problem = await styleAction(user.id, user.timezone, b.data);
    if (problem) return jsonError(problem, 409);
    return NextResponse.json(await styleView(user.id, user.timezone));
  } catch (err) {
    return handleApiError(err);
  }
}
