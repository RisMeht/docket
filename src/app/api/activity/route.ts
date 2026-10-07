import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { adminTablesReady } from "@/lib/admin-tables";

const NEW_VISIT_GAP_MS = 20 * 60_000;

const body = z.object({
  tabId: z.string().min(8).max(64),
  path: z.string().max(200),
  idle: z.boolean().default(false),
  device: z.enum(["mobile", "tablet", "desktop"]).optional(),
  reason: z.enum(["open", "beat", "nav"]).default("beat"),
});

/** activity-ping.tsx beats every 5 minutes, so each active beat is worth 5. */
const BEAT_MINUTES = 5;

/** Heartbeat from an open, visible Docket tab (every 5 minutes, plus on
 * open and on every page change).
 * Visits are decided here from the stored last-active time, so they're
 * consistent across browsers and devices: any beat after 20+ minutes of
 * silence from every tab starts a new visit. Only non-idle regular beats
 * add active minutes. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const b = body.parse(await request.json());
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const prev = user.lastActiveAt ? new Date(user.lastActiveAt).getTime() : 0;
    const isNewVisit = !b.idle && now.getTime() - prev > NEW_VISIT_GAP_MS;
    const minute = !b.idle && b.reason === "beat" ? BEAT_MINUTES : 0;

    await prisma.$transaction([
      prisma.tabPresence.upsert({
        where: { tabId: b.tabId },
        create: { tabId: b.tabId, userId: user.id, path: b.path, idle: b.idle, device: b.device },
        update: { userId: user.id, path: b.path, idle: b.idle, device: b.device, lastSeenAt: now },
      }),
      ...(b.idle
        ? []
        : [
            prisma.user.update({
              where: { id: user.id },
              data: {
                lastActiveAt: now,
                lastPath: b.path,
                totalOpens: { increment: isNewVisit ? 1 : 0 },
                totalActiveMinutes: { increment: minute },
              },
            }),
            prisma.userActivityDay.upsert({
              where: { userId_day: { userId: user.id, day } },
              create: { userId: user.id, day, opens: isNewVisit ? 1 : 0, activeMinutes: minute },
              update: { opens: { increment: isNewVisit ? 1 : 0 }, activeMinutes: { increment: minute } },
            }),
          ]),
    ]);
    // Page history for the admin deep dive: one row per page opened.
    if (!b.idle && b.reason !== "beat" && (await adminTablesReady())) {
      const last = await prisma.pageView.findFirst({ where: { userId: user.id }, orderBy: { at: "desc" }, select: { path: true, at: true } }).catch(() => null);
      if (!last || last.path !== b.path || now.getTime() - last.at.getTime() > 2 * 60_000) {
        await prisma.pageView.create({ data: { userId: user.id, path: b.path, device: b.device ?? null } }).catch(() => {});
      }
      if (Math.random() < 0.01) await prisma.pageView.deleteMany({ where: { at: { lt: new Date(Date.now() - 30 * 86400_000) } } }).catch(() => {});
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Tab closed or hidden: drop it from "online now" immediately. */
export async function DELETE(request: NextRequest) {
  try {
    await requireUser();
    const tabId = request.nextUrl.searchParams.get("tabId");
    if (tabId) await prisma.tabPresence.deleteMany({ where: { tabId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
