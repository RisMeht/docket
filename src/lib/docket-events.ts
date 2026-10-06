import { z } from "zod";
import { prisma } from "@/lib/prisma";

let probe: { at: number; ok: boolean } | null = null;

/**
 * Docket events need the DocketEvent table, which production only gets
 * after a one-time `prisma db push` (see HANDOFF). Until then the calendar
 * explains that events turn on soon instead of erroring.
 */
export async function docketEventsEnabled(): Promise<boolean> {
  if (probe && (probe.ok || Date.now() - probe.at < 60_000)) return probe.ok;
  try {
    await prisma.docketEvent.findFirst({ select: { id: true } });
    probe = { at: Date.now(), ok: true };
  } catch {
    probe = { at: Date.now(), ok: false };
  }
  return probe.ok;
}

/** After creating the table, so the next request sees events as on. */
export function resetDocketEventsProbe() {
  probe = null;
}

export const docketEventSchema = z
  .object({
    title: z.string().trim().min(1, "Give the event a name").max(200),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    allDay: z.boolean().default(false),
    location: z.string().trim().max(300).nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  })
  .refine((e) => e.endAt >= e.startAt, { message: "The event ends before it starts", path: ["endAt"] });

export function docketEventDTO(e: { id: string; title: string; startAt: Date; endAt: Date; allDay: boolean; location: string | null; notes: string | null; color: string | null }) {
  return { id: e.id, title: e.title, startAt: e.startAt.toISOString(), endAt: e.endAt.toISOString(), allDay: e.allDay, location: e.location, notes: e.notes, color: e.color };
}
