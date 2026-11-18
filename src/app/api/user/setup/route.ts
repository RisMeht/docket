import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { withSetupState } from "@/lib/setup-state";

const body = z.object({ state: z.enum(["connected", "skipped"]) });

/** Marks onboarding finished: connected to Canvas, or continued without it. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const { state } = body.parse(await request.json());
    const row = await prisma.user.findUnique({ where: { id: user.id }, select: { workspaceEmoji: true } });
    await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: withSetupState(row?.workspaceEmoji, state) } });
    return NextResponse.json({ ok: true, state });
  } catch (error) {
    return handleApiError(error);
  }
}
