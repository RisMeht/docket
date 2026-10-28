"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { CalendarClock, Check, Loader2, MapPin } from "@/components/icons";
import { CanvasConnectionNotice } from "@/components/canvas-connection-notice";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import { useAssignments, useCourses } from "@/lib/hooks";
import { canvasWrite, useCanvas } from "@/lib/use-canvas";
import { cn } from "@/lib/utils";

type Slot = {
  id: number;
  start_at: string;
  end_at: string;
  available_slots?: number | null;
  reserved?: boolean;
  child_events?: { id: number; own_reservation?: boolean }[];
};
type Group = {
  id: number;
  title: string;
  description?: string | null;
  location_name?: string | null;
  context_codes?: string[];
  participants_per_appointment?: number | null;
  appointments?: Slot[];
  reserved?: boolean;
};

export default function OfficeHoursPage() {
  const { courses } = useCourses();
  const { timezone } = useAssignments();
  const tz = timezone ?? "America/New_York";
  const codes = useMemo(() => courses.filter((c) => c.isActive && !c.archived).slice(0, 10).map((c) => `course_${c.canvasId}`), [courses]);
  const { data, loading, error, status, mutate } = useCanvas<Group[]>(codes.length ? "/appointment_groups" : null, { scope: "reservable", "context_codes[]": codes, "include[]": ["appointments", "child_events"], per_page: "50" });

  async function reserve(slot: Slot) {
    try {
      await canvasWrite("POST", `/calendar_events/${slot.id}/reservations`);
      toast.success("You're signed up");
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't sign you up");
    }
  }
  async function cancel(childId: number) {
    try {
      await canvasWrite("DELETE", `/calendar_events/${childId}`);
      toast.success("Cancelled");
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't cancel that");
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <PageHeading title="Office hours" subtitle="Sign up for the time slots your teachers open up." />
      <div className="mt-4 flex flex-col gap-4">
        {loading && (
          <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-foreground-muted">
            <Loader2 className="size-4 animate-spin" /> Looking for open slots
          </div>
        )}
        {error && <LoadError embedded title="Available times" description="We couldn’t load appointment times from Canvas." retry={mutate} />}
        {status === 409 && <CanvasConnectionNotice description="See the appointment times your teachers offer and book a slot from Docket." />}
        {(status === 403 || status === 404) && <p className="glass-note rounded-[14px] px-4 py-3 text-[14px] text-foreground-muted">Your school hasn’t made appointment times available here.</p>}
        {data && data.length === 0 && <p className="glass-note rounded-[14px] px-4 py-3 text-[14px] text-foreground-muted">Nobody has opened any slots right now.</p>}
        {(data ?? []).map((g) => {
          const course = courses.find((c) => g.context_codes?.includes(`course_${c.canvasId}`));
          const slots = (g.appointments ?? []).filter((s) => DateTime.fromISO(s.end_at) > DateTime.now());
          return (
            <section key={g.id} className="glass overflow-hidden rounded-[var(--radius-xl)]">
              <div className="flex items-start gap-3 px-4 pb-2 pt-4">
                <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: course?.color ?? "var(--accent)" }} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-[16px] font-semibold tracking-tight text-foreground">{g.title}</h2>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] text-foreground-muted">
                    {course && <span>{course.courseCode ?? course.name}</span>}
                    {g.location_name && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" />
                        {g.location_name}
                      </span>
                    )}
                  </p>
                  {g.description && <p className="mt-1.5 line-clamp-3 break-words text-[13px] text-foreground-muted">{g.description.replace(/<[^>]+>/g, " ").trim()}</p>}
                </div>
              </div>
              <ul className="grid gap-2 p-3 sm:grid-cols-2">
                {slots.length === 0 && <li className="px-1 pb-1 text-[13px] text-foreground-subtle">No upcoming slots.</li>}
                {slots.map((s) => {
                  const mine = s.child_events?.find((c) => c.own_reservation);
                  const full = s.available_slots != null && s.available_slots <= 0 && !mine;
                  const start = DateTime.fromISO(s.start_at).setZone(tz);
                  const end = DateTime.fromISO(s.end_at).setZone(tz);
                  return (
                    <li key={s.id} className={cn("flex items-center gap-3 rounded-[14px] px-3 py-2.5", mine ? "bg-success-soft" : "glass-control")}>
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-overlay-hover text-foreground-muted">
                        {mine ? <Check className="size-4 text-success" weight="bold" /> : <CalendarClock className="size-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-foreground">{start.toFormat("ccc, LLL d")}</span>
                        <span className="block text-[12px] tabular-nums text-foreground-muted">
                          {start.toFormat("h:mm")} to {end.toFormat("h:mm a")}
                        </span>
                      </span>
                      {mine ? (
                        <button onClick={() => void cancel(mine.id)} className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-danger hover:bg-danger-soft">
                          Cancel
                        </button>
                      ) : (
                        <button
                          onClick={() => void reserve(s)}
                          disabled={full}
                          className="glass-tint h-8 rounded-full px-3.5 text-[13px] font-semibold text-accent-foreground disabled:opacity-40"
                        >
                          {full ? "Full" : "Sign up"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
