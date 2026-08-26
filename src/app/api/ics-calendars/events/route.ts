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
        const events = await fetchIcsEvents(decryptSecret(c.icsUrl), 14);
        return { connectionId: c.id, label: c.label, provider: c.provider, events };
      })
    );

    const merged: (IcsEvent & { calendarLabel: string; provider: string })[] = [];
    await Promise.all(
      results.map(async (r, i) => {
        const c = connections[i];
        if (r.status === "fulfilled") {
          merged.push(...r.value.events.map((e) => ({ ...e, calendarLabel: r.value.label, provider: r.value.provider })));
          await prisma.icsCalendarConnection.update({ where: { id: c.id }, data: { lastSyncedAt: new Date(), lastSyncError: null } });
        } else {
          const message = r.reason instanceof Error ? r.reason.message : "Couldn't read that calendar feed";
          await prisma.icsCalendarConnection.update({ where: { id: c.id }, data: { lastSyncError: message } });
        }
      })
    );

    merged.sort((a, b) => a.start.localeCompare(b.start));
    return NextResponse.json({ events: merged.slice(0, 50) });
  } catch (err) {
    return handleApiError(err);
  }
}
