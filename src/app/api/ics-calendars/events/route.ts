import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { fetchIcsEvents, type IcsEvent } from "@/lib/ics-calendar";

export async function GET() {
  try {
    const user = await requireUser();
    const connections = await prisma.icsCalendarConnection.findMany({ where: { userId: user.id } });

    const results = await Promise.allSettled(
      connections.map(async (c) => {
        const events = await fetchIcsEvents(decryptSecret(c.icsUrl));
        return { connectionId: c.id, label: c.label, provider: c.provider, events };
      })
    );

    // Each linked calendar gets its own color, so they're easy to tell apart.
    const PALETTE = ["#8b5cf6", "#16a34a", "#f97316", "#0ea5e9", "#e11d48", "#ca8a04", "#14b8a6", "#6366f1"];
    const merged: (IcsEvent & { calendarLabel: string; provider: string; color: string })[] = [];
    await Promise.all(
      results.map(async (r, i) => {
        const c = connections[i];
        if (r.status === "fulfilled") {
          merged.push(...r.value.events.map((e) => ({ ...e, calendarLabel: r.value.label, provider: r.value.provider, color: PALETTE[i % PALETTE.length] })));
          await prisma.icsCalendarConnection.update({ where: { id: c.id }, data: { lastSyncedAt: new Date(), lastSyncError: null } });
        } else {
          const message = r.reason instanceof Error ? r.reason.message : "Couldn't read that calendar feed";
          await prisma.icsCalendarConnection.update({ where: { id: c.id }, data: { lastSyncError: message } });
        }
      })
    );

    merged.sort((a, b) => a.start.localeCompare(b.start));
    return NextResponse.json({ events: merged });
  } catch (err) {
    return handleApiError(err);
  }
}
