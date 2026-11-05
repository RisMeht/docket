import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { fetchIcsEvents, type IcsEvent } from "@/lib/ics-calendar";

/*
 * Every linked calendar's events, merged. A feed read in the last 10
 * minutes is reused instead of fetched again (Google throttles feeds that
 * get hit often, and every Calendar visit used to re-download all of
 * them). If a feed can't be read, its last good copy (up to a day old) is
 * served, so one hiccup doesn't empty the calendar; the error is still
 * saved so Settings can say what's wrong.
 */
const FRESH_MS = 10 * 60_000;
const KEEP_MS = 24 * 3600_000;
const cache = new Map<string, { at: number; url: string; events: IcsEvent[] }>();

async function eventsFor(id: string, url: string): Promise<{ events: IcsEvent[]; stale: boolean; error?: string }> {
  const hit = cache.get(id);
  if (hit && hit.url === url && Date.now() - hit.at < FRESH_MS) return { events: hit.events, stale: false };
  try {
    const events = await fetchIcsEvents(url);
    cache.set(id, { at: Date.now(), url, events });
    return { events, stale: false };
  } catch (err) {
    const error = err instanceof Error ? err.message : "Couldn't read that calendar feed";
    if (hit && hit.url === url && Date.now() - hit.at < KEEP_MS) return { events: hit.events, stale: true, error };
    throw new Error(error);
  }
}

export async function GET() {
  try {
    const user = await requireUser();
    const connections = await prisma.icsCalendarConnection.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });

    const results = await Promise.allSettled(connections.map((c) => eventsFor(c.id, decryptSecret(c.icsUrl))));

    // Each linked calendar gets its own color, so they're easy to tell apart.
    const PALETTE = ["#8b5cf6", "#16a34a", "#f97316", "#0ea5e9", "#e11d48", "#ca8a04", "#14b8a6", "#6366f1"];
    const merged: (IcsEvent & { calendarLabel: string; provider: string; color: string; connectionId: string })[] = [];
    // Calendars that couldn't be read at all: the app keeps what it last had.
    const failed: string[] = [];
    await Promise.all(
      results.map(async (r, i) => {
        const c = connections[i];
        if (r.status === "fulfilled") {
          merged.push(...r.value.events.map((e) => ({ ...e, calendarLabel: c.label, provider: c.provider, color: PALETTE[i % PALETTE.length], connectionId: c.id })));
          if (r.value.error) await prisma.icsCalendarConnection.update({ where: { id: c.id }, data: { lastSyncError: r.value.error } });
          else if (!r.value.stale && (c.lastSyncError || !c.lastSyncedAt || Date.now() - c.lastSyncedAt.getTime() > FRESH_MS)) {
            await prisma.icsCalendarConnection.update({ where: { id: c.id }, data: { lastSyncedAt: new Date(), lastSyncError: null } });
          }
        } else {
          failed.push(c.id);
          const message = r.reason instanceof Error ? r.reason.message : "Couldn't read that calendar feed";
          if (message !== c.lastSyncError) await prisma.icsCalendarConnection.update({ where: { id: c.id }, data: { lastSyncError: message } });
        }
      })
    );

    merged.sort((a, b) => a.start.localeCompare(b.start));
    return NextResponse.json({ events: merged, failed });
  } catch (err) {
    return handleApiError(err);
  }
}
