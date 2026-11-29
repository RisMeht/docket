"use client";

import { SlidersHorizontal } from "@/components/icons";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setCalendarPrefs, toggleShown, type CalendarPrefs, type DuePlacement } from "@/lib/calendar-prefs";
import { cn } from "@/lib/utils";

const KINDS = [
  { key: "assignment", label: "Assignments" },
  { key: "task", label: "Your tasks" },
  { key: "canvas", label: "Canvas events" },
  { key: "docket", label: "Events made in Docket" },
  { key: "plan", label: "Planned work" },
] as const;

/**
 * The Show menu: pick what the Calendar shows (assignments, tasks, each
 * linked calendar, finished work) and where assignments sit in Day and
 * Week. Remembered on this device.
 */
export function CalendarFilter({ prefs, calendars, kinds }: { prefs: CalendarPrefs; calendars: { name: string; color: string }[]; kinds: Set<string> }) {
  const hiding = prefs.off.length > 0 || !prefs.showDone;
  const keep = (e: Event) => e.preventDefault();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="What to show"
          className={cn("glass-control relative flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold hover:bg-overlay-hover", hiding ? "text-accent" : "text-foreground")}
        >
          <SlidersHorizontal className="size-4" />
          <span className="hidden sm:inline">Show</span>
          {hiding && <span aria-hidden className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-accent" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[min(70vh,560px)] min-w-[250px] overflow-y-auto">
        <DropdownMenuLabel>Show on the calendar</DropdownMenuLabel>
        {KINDS.filter((k) => kinds.has(k.key) || prefs.off.includes(k.key) || k.key === "assignment").map((k) => (
          <DropdownMenuCheckboxItem key={k.key} checked={!prefs.off.includes(k.key)} onSelect={keep} onCheckedChange={() => toggleShown(k.key)}>
            {k.label}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuCheckboxItem checked={prefs.showDone} onSelect={keep} onCheckedChange={(v) => setCalendarPrefs({ showDone: v === true })}>
          Finished work
        </DropdownMenuCheckboxItem>
        {calendars.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Calendars</DropdownMenuLabel>
            {calendars.map((c) => (
              <DropdownMenuCheckboxItem key={c.name} checked={!prefs.off.includes(`cal:${c.name}`)} onSelect={keep} onCheckedChange={() => toggleShown(`cal:${c.name}`)}>
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                <span className="truncate">{c.name}</span>
              </DropdownMenuCheckboxItem>
            ))}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Assignments in Day and Week</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={prefs.dues} onValueChange={(v) => setCalendarPrefs({ dues: v as DuePlacement })}>
          <DropdownMenuRadioItem value="auto" onSelect={keep}>
            Automatic
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="list" onSelect={keep}>
            In a list beside the week
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="lane" onSelect={keep}>
            In a row above the hours
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="grid" onSelect={keep}>
            In the hours, at their due time
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        {hiding && (
          <>
            <DropdownMenuSeparator />
            <button
              type="button"
              onClick={() => setCalendarPrefs({ off: [], showDone: true })}
              className="w-full rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-[13px] font-semibold text-accent transition-colors hover:bg-overlay-hover"
            >
              Show everything
            </button>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
