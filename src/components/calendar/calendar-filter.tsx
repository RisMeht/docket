"use client";

import { BookOpen, CalendarDays, Clock, MoreHorizontal, Palmtree, SlidersHorizontal } from "@/components/icons";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { openUi } from "@/lib/ui-bus";
import { setCalendarPrefs, toggleShown, type CalendarPrefs, type DuePlacement } from "@/lib/calendar-prefs";
import { cn } from "@/lib/utils";

const ITEM = "flex items-center gap-2.5";

const KINDS = [
  { key: "assignment", label: "Assignments" },
  { key: "task", label: "Your tasks" },
  { key: "canvas", label: "Canvas events" },
  { key: "docket", label: "Events made in Docket" },
  { key: "plan", label: "Planned work" },
] as const;

/**
 * Calendar's one "•••" menu (3.25.4; was two buttons, Show and Plan): the
 * planning tools first, then "What to show" (assignments, tasks, each
 * linked calendar, finished work, and where assignments sit in Day and
 * Week; remembered on this device). A dot on the button while something
 * is hidden.
 */
export function CalendarFilter({ prefs, calendars, kinds }: { prefs: CalendarPrefs; calendars: { name: string; color: string }[]; kinds: Set<string> }) {
  const hiding = prefs.off.length > 0 || !prefs.showDone;
  const keep = (e: Event) => e.preventDefault();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-tour="plan-menu"
          aria-label="Plan and what to show"
          className="glass-control relative grid size-9 place-items-center rounded-full text-foreground hover:bg-overlay-hover"
        >
          <MoreHorizontal className="size-[18px]" />
          {hiding && <span aria-hidden className="absolute right-1 top-1 size-1.5 rounded-full bg-accent" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[230px]">
        <DropdownMenuItem className={ITEM} onSelect={() => openUi("planner-workload")}><CalendarDays className="size-4" /> Next two weeks</DropdownMenuItem>
        <DropdownMenuItem className={ITEM} onSelect={() => openUi("planner-time")}><Clock className="size-4" /> Got 20 minutes?</DropdownMenuItem>
        <DropdownMenuItem className={ITEM} onSelect={() => openUi("planner-study")}><BookOpen className="size-4" /> Study for a test</DropdownMenuItem>
        <DropdownMenuItem className={ITEM} onSelect={() => openUi("planner-break")}><Palmtree className="size-4" /> Break mode</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className={cn(ITEM, hiding && "text-accent")}>
            <SlidersHorizontal className="size-4" /> What to show
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="max-h-[min(70vh,560px)] min-w-[250px] overflow-y-auto">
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
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
