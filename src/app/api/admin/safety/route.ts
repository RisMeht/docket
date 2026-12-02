import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { audit } from "@/lib/admin-tables";
import { closeReport, muteOf, removeMessages, reports, setMute } from "@/lib/chat";

/** Reported friend chats: who, why, and the conversation at the time. */
export async function GET() {
  try {
    await requireAdmin();
    const list = await reports();
    const ids = [...new Set(list.flatMap((r) => [r.by, r.about]))];
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } });
    const mutes = new Map(await Promise.all([...new Set(list.map((r) => r.about))].map(async (id) => [id, await muteOf(id)] as const)));
    return NextResponse.json({ reports: list, users: Object.fromEntries(users.map((u) => [u.id, { name: u.name, email: u.email }])), mutes: Object.fromEntries(mutes) });
  } catch (err) {
    return handleApiError(err);
  }
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("dismiss"), id: z.string().max(64) }),
  z.object({ action: z.literal("act"), id: z.string().max(64), remove: z.array(z.string().max(64)).max(100).default([]), muteDays: z.number().int().min(-1).max(365).nullable() }),
  z.object({ action: z.literal("unmute"), userId: z.string().max(64) }),
]);

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const b = Body.parse(await request.json());
    if (b.action === "unmute") {
      await setMute(b.userId, 0, "");
      await audit("chat-unmute", b.userId);
      return NextResponse.json({ ok: true });
    }
    if (b.action === "dismiss") {
      const r = await closeReport(b.id, "dismissed", "No action");
      if (!r) return jsonError("That report is gone", 404);
      await audit("chat-report-dismiss", r.about);
      return NextResponse.json({ ok: true });
    }
    // act: remove messages and/or pause their messages (-1 = until lifted)
    if (b.remove.length) await removeMessages(b.remove);
    const muted = b.muteDays !== null && b.muteDays !== 0;
    const parts = [b.remove.length ? `removed ${b.remove.length} message${b.remove.length === 1 ? "" : "s"}` : "", muted ? (b.muteDays === -1 ? "paused messages until lifted" : `paused messages for ${b.muteDays} days`) : ""].filter(Boolean);
    const r = await closeReport(b.id, "actioned", parts.join(", ") || "Reviewed");
    if (!r) return jsonError("That report is gone", 404);
    if (muted) await setMute(r.about, b.muteDays === -1 ? null : b.muteDays, `Report ${r.id}`);
    await audit("chat-report-action", r.about, parts.join(", "));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
