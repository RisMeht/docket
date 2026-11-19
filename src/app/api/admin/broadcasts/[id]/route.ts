import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { audit } from "@/lib/admin-tables";
import { readCampaign, writeCampaign } from "@/lib/referral";

/** Ending an invite push ends its gems boost too. */
async function endBoost(kind: string, title: string) {
  if (kind !== "invite") return;
  const c = await readCampaign();
  if (c && c.title === title) await writeCampaign(null);
}

/** End a broadcast now (it stays in the list with its stats). */
export async function PATCH(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    const b = await prisma.broadcast.update({ where: { id }, data: { active: false } });
    await endBoost(b.kind, b.title);
    await audit("broadcast_end", null, b.title);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    await prisma.broadcastView.deleteMany({ where: { broadcastId: id } });
    const b = await prisma.broadcast.delete({ where: { id } });
    await endBoost(b.kind, b.title);
    await audit("broadcast_delete", null, b.title);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
