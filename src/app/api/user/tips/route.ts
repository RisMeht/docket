import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { TIP_IDS, withHiddenTip } from "@/lib/account-state";

const body = z.object({ id: z.enum(TIP_IDS) });

/** "Don't show this again" for a pop-up, on every device. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const { id } = body.parse(await request.json());
    const row = await prisma.user.findUnique({ where: { id: user.id }, select: { workspaceEmoji: true } });
    await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: withHiddenTip(row?.workspaceEmoji, id) } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
