"use client";

import { DateTime } from "luxon";
import { CalendarClock, Check, ChevronDown, Clock } from "@/components/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ESTIMATES, formatMinutes, planDayLabel } from "@/lib/plan";
import type { AssignmentDTO } from "@/lib/types";

/** How long it'll take, and when the student means to work on it. */
export function PlanControls({ assignment, timezone, onUpdated }: { assignment: AssignmentDTO; timezone: string; onUpdated: (id: string, patch: Partial<AssignmentDTO>) => void }) {
  const today = DateTime.now().setZone(timezone).startOf("day");
  const due = assignment.dueAt ? DateTime.fromISO(assignment.dueAt, { zone: "utc" }).setZone(timezone).startOf("day") : null;
  // Tonight through the day it's due (a week at most, at least tomorrow).
  const lastDay = due && due > today ? DateTime.min(due, today.plus({ days: 6 })) : today.plus({ days: 1 });
  const days: DateTime[] = [];
  for (let d = today; d <= lastDay; d = d.plus({ days: 1 })) days.push(d);
  const est = assignment.estimateMinutes ?? null;
  const planned = assignment.plannedFor ?? null;

  return (
    <div className="mt-1 divide-y divide-border/70">
      <Row icon={<Clock className="size-4" />} label="Time it'll take" value={est ? formatMinutes(est) : "Not set"}>
        {ESTIMATES.map((m) => (
          <DropdownMenuItem key={m} onSelect={() => onUpdated(assignment.id, { estimateMinutes: m })}>
            {formatMinutes(m)}
            {m === est && <Check className="ml-auto size-3.5" />}
          </DropdownMenuItem>
        ))}
        {est ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onUpdated(assignment.id, { estimateMinutes: null })}>No estimate</DropdownMenuItem>
          </>
        ) : null}
      </Row>
      <Row icon={<CalendarClock className="size-4" />} label="Work on it" value={planned ? planDayLabel(planned, timezone) : "Not planned"}>
        {days.map((d) => {
          const iso = d.toISODate()!;
          const isDue = due?.hasSame(d, "day");
          return (
            <DropdownMenuItem key={iso} onSelect={() => onUpdated(assignment.id, { plannedFor: iso })}>
              {planDayLabel(iso, timezone)}
              {isDue && <span className="text-[12px] text-foreground-subtle">due</span>}
              {iso === planned && <Check className="ml-auto size-3.5" />}
            </DropdownMenuItem>
          );
        })}
        {planned ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onUpdated(assignment.id, { plannedFor: null })}>Not planned</DropdownMenuItem>
          </>
        ) : null}
      </Row>
    </div>
  );
}

function Row({ icon, label, value, children }: { icon: React.ReactNode; label: string; value: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 text-[14px]">
      <span className="flex shrink-0 items-center gap-2 text-foreground-subtle">
        {icon} {label}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="-mr-2 flex h-8 min-w-0 items-center gap-1 rounded-full px-2.5 font-medium text-foreground transition-colors hover:bg-overlay-hover data-[state=open]:bg-overlay-hover">
            <span className="min-w-0 truncate">{value}</span>
            <ChevronDown className="size-3.5 shrink-0 text-foreground-subtle" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-[320px] overflow-y-auto">
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
