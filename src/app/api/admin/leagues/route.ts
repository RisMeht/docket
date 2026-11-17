import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { adminBoards, applyLadderNow } from "@/lib/rewards/league";
import { saveLeagueConfig } from "@/lib/rewards/league-config";

/** This week's leagues, every tier and group, for the owner to watch. */
export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json(await adminBoards());
  } catch (err) {
    return handleApiError(err);
  }
}

const body = z.object({ tiers: z.array(z.number().int().min(0).max(9)).max(10), prizes: z.boolean() });

/** The owner's setup: which leagues are in use (Diamond always) and whether
 * weekly prizes are paid. Anyone in a league that's now off moves down to
 * the nearest one in use straight away. */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const next = body.parse(await request.json());
    const config = await saveLeagueConfig(next);
    const moved = await applyLadderNow(config.tiers);
    return NextResponse.json({ config, moved });
  } catch (err) {
    return handleApiError(err);
  }
}
