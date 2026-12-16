"use client";
import { SwapPanels } from "@/components/motion/swap-panels";
import { MOTION, CALM_EASE, SPRING } from "@/lib/motion";

import { openAssignment as openAssignmentWindow } from "@/lib/open-item";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DateTime } from "luxon";
import { ChevronLeft, ChevronRight, Plus } from "@/components/icons";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { PageHeading } from "@/components/page-heading";
import { usePlanDrop, usePlannedEntries } from "@/components/calendar/plan-tray";
import { DuePanel } from "@/components/calendar/due-panel";
import { TimezoneNote } from "@/components/calendar/timezone-note";
import { type TimelineItem } from "@/components/calendar/day-view";
import { TimeGrid } from "@/components/calendar/time-grid";
import { WeekBoard } from "@/components/calendar/week-board";
import { HiddenEventsButton } from "@/components/calendar/hidden-events";
import { EventDetailDialog, ItemDetails } from "@/components/calendar/event-detail-dialog";
import { DocketEventDialog } from "@/components/calendar/docket-event-dialog";
import { AgendaList, useCalendarItems } from "@/components/calendar/calendar-data";
import { CalendarFilter } from "@/components/calendar/calendar-filter";
import { ListView } from "@/components/calendar/list-view";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { setCalendarPrefs, useCalendarPrefs, type CalendarView } from "@/lib/calendar-prefs";
import { monthCapacity } from "@/lib/calendar-layout";
import { useAssignmentActions, useDocketEvents, useIcsCalendars, useMe } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { hasLocalLook, saveLookSoon } from "@/lib/look-client";
import { DayStrip } from "@/components/calendar/day-strip";
import { useBootEnv } from "@/components/boot-provider";

type View = CalendarView;
const VIEWS: readonly View[] = ["day", "week", "month", "list"];
const NARROW = "(max-width: 639px)";
const subscribeNarrow = (listener: () => void) => {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};

export default function CalendarPage() {
  const { assignments, timezone, isLoading, toggleComplete } = useAssignmentActions();
  const tz = timezone ?? "America/New_York";
  // Calendar opens on Day, on today: the roomiest view. Once the student
  // picks another view it's remembered in this browser and on their account
  // (so it follows them to a new one). Search opens a date here with
  // ?date=YYYY-MM-DD (read once, on arrival).
  const [linked] = useState(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("date")));
  const linkedDay = linked && /^\d{4}-\d{2}-\d{2}$/.test(linked) ? linked : null;
  const prefs = useCalendarPrefs();
  const { data: meData } = useMe();
  const [chosenView, setChosenView] = useState<View | null>(linkedDay ? "day" : null);
  // Which way the last date move went; 0 after a view switch, so a view
  // that appears never replays a date slide from blank.
  const [dir, setDir] = useState<1 | -1 | 0>(0);
  const setView = useCallback((v: View) => {
    setChosenView(v);
    setDir(0);
    setCalendarPrefs({ view: v });
    // Only once this browser has its own look (a new one gets the account's
    // back first), so saving can't overwrite the account's theme.
    if (hasLocalLook()) saveLookSoon();
  }, []);
  const phoneGuess = useBootEnv().phone;
  const narrow = useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => phoneGuess);
  const view: View = chosenView ?? prefs.view ?? meData?.user?.look?.calView ?? "day";
  // The chosen date is kept as a plain date and rebuilt in the student's
  // timezone every render — building it before the timezone had loaded left
  // the grid on New York time, three hours off the events.
  const [anchorKey, setAnchorKey] = useState<string | null>(linkedDay);
  const anchor = anchorKey ? DateTime.fromISO(anchorKey, { zone: tz }) : DateTime.now().setZone(tz).startOf("day");
  const setAnchor = (next: DateTime | ((a: DateTime) => DateTime)) =>
    setAnchorKey((key) => (typeof next === "function" ? next(key ? DateTime.fromISO(key, { zone: tz }) : DateTime.now().setZone(tz).startOf("day")) : next).toISODate()!);
  // The side panel opens when you pick a day or an item, and closes again —
  // the week gets the full width the rest of the time.
  const [panelOpen, setPanelOpen] = useState(true);
  // What the side panel shows: the selected event/assignment, or a day's list.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const [isWide, setIsWide] = useState(false);
  useEffect(() => {
    const root = calendarRef.current;
    if (!root) return;
    // Week grid 720px + gap 20px + detail rail 336px. Match the CSS
    // container query so event details never target an invisible rail.
    const observer = new ResizeObserver(([entry]) => setIsWide(entry.contentRect.width >= 1076));
    observer.observe(root);
    return () => observer.disconnect();
  }, [isLoading]);

  const openAssignment = useCallback((id: string) => openAssignmentWindow(id), []);
  // Any calendar connected (Google or an iCal link)? If not, assignments
  // are the schedule and go right into the grid.
  const { connections: icsConnections } = useIcsCalendars();
  const hasCalendars = Boolean(meData?.googleCalendarConnection) || icsConnections.length > 0;
  // New / edit event window (Docket's own events).
  const [eventDialog, setEventDialog] = useState<{ open: boolean; id: string | null; at: DateTime | null }>({ open: false, id: null, at: null });
  const { events: docketEvents } = useDocketEvents();
  const editEvent = useCallback((id: string) => setEventDialog({ open: true, id, at: null }), []);
  const newEventAt = useCallback((at: DateTime | null) => setEventDialog({ open: true, id: null, at }), []);
  const byDay = useCalendarItems({ tz, assignments, onOpenAssignment: openAssignment, onToggleAssignment: toggleComplete, onEditEvent: editEvent });
  // Planned work ("Work on: …") sits on the day you planned it.
  const planned = usePlannedEntries();
  // What the Show menu can turn off: the kinds on the calendar, and each
  // linked calendar by name.
  const { kinds, calendars } = useMemo(() => {
    const kinds = new Set<string>();
    const cals = new Map<string, string>();
    for (const list of byDay.values())
      for (const i of list) {
        if (i.kind) kinds.add(i.kind);
        if (i.kind === "event" && !cals.has(i.source)) cals.set(i.source, i.baseColor ?? i.color);
      }
    if (planned.size) kinds.add("plan");
    return { kinds, calendars: [...cals].map(([name, color]) => ({ name, color })).sort((a, b) => a.name.localeCompare(b.name)) };
  }, [byDay, planned]);
  const { off, showDone } = prefs;
  const itemsOn = useCallback((d: DateTime): TimelineItem[] => {
    const key = d.toISODate()!;
    const shown = (i: TimelineItem) =>
      !(i.kind && off.includes(i.kind)) && !(i.kind === "event" && off.includes(`cal:${i.source}`)) && (showDone || !i.due?.done);
    const base = (byDay.get(key) ?? []).filter(shown);
    const mine = off.includes("plan") ? undefined : planned.get(key);
    if (!mine?.length) return base;
    return [
      ...base,
      ...mine.map((i) => ({
        id: `plan:${i.kind}:${i.id}`,
        title: `Work on: ${i.title}`,
        start: d.startOf("day"),
        end: d.endOf("day"),
        allDay: true,
        color: i.color ?? "var(--accent)",
        source: "Planned in Docket",
        kind: "plan" as const,
        description: i.due ? `Due ${DateTime.fromISO(i.due).toFormat("cccc, LLL d")}` : null,
      })),
    ];
  }, [byDay, planned, off, showDone]);
  // The hour grid when there's a schedule to put on it: a connected
  // calendar, or any timed events at all (Canvas class meetings, events made
  // in Docket). Only a student with deadlines and nothing timed gets the
  // board, where deadlines read as lists instead of blocks in empty hours.
  const hasTimed = useMemo(() => [...byDay.values()].some((list) => list.some((i) => !i.due && !i.allDay)), [byDay]);
  const useHourGrid = hasCalendars || hasTimed || prefs.dues === "grid";
  // Assignments in the hours at their due time, or in the Due lane above.
  // Automatic: in the hours until a calendar is linked, then in the lane so
  // classes and deadlines each get their own space.
  // Where deadlines go in Day and Week. Automatic: with a calendar linked,
  // the hours show the schedule and deadlines get their own list in the
  // side panel; with none, deadlines are the schedule and go in the hours.
  // Without room for the side panel, the list becomes a lane above the hours.
  const dueMode = prefs.dues === "auto" ? (hasCalendars ? "list" : "grid") : prefs.dues;
  const duesInGrid = dueMode === "grid";
  const dueLane = dueMode === "lane" || (dueMode === "list" && !isWide);
  // Work dragged from the due list can be dropped on any day to plan it.
  usePlanDrop();
  // "Today" in the student's timezone (not the computer's), everywhere.
  const today = DateTime.now().setZone(tz).startOf("day");
  const todayKey = today.toISODate()!;
  const [pickedDayKey, setPanelDayKey] = useState<string | null>(null);
  const panelDayKey = pickedDayKey ?? todayKey;
  const panelDay = view === "day" ? anchor : DateTime.fromISO(panelDayKey, { zone: tz });
  // In Week, the side panel lists the week's deadlines until you pick a day.
  const selected = useMemo(() => {
    if (!selectedId) return null;
    for (const list of byDay.values()) {
      const hit = list.find((i) => i.id === selectedId);
      if (hit) return hit;
    }
    return null;
  }, [byDay, selectedId]);
  // On narrower screens there's no side panel, so picking a day opens it
  // in a window instead of doing nothing visible.
  const [dayDialog, setDayDialog] = useState<string | null>(null);
  // In Day, the main column already is that day, so the panel shows the
  // week's deadlines instead of repeating it (picking one opens its day).
  const weekList = !selected && (view === "day" || (view === "week" && !pickedDayKey && !duesInGrid));
  function select(item: TimelineItem) {
    setPanelOpen(true);
    setDayDialog(null);
    setSelectedId(item.id);
    setPanelDayKey((item.due ? item.end : item.start).toISODate()!);
  }
  function showDay(d: DateTime) {
    setPanelOpen(true);
    setSelectedId(null);
    setPanelDayKey(d.toISODate()!);
  }
  function pickDay(d: DateTime) {
    showDay(d);
    if (!isWide) setDayDialog(d.toISODate()!);
  }

  function move(step: 1 | -1) {
    setDir(step);
    setAnchor((a) => (view === "month" ? a.plus({ months: step }).startOf("month") : a.plus({ days: view === "week" || view === "list" ? 7 * step : step })));
  }
  // "Today" jumps there and selects it: the mini month, the week's
  // highlighted column and the side panel all move to today.
  function goToday() {
    setDir(today >= anchor ? 1 : -1);
    setAnchor(today);
    // The week's side panel goes back to the week's deadlines; other views
    // show today.
    if (view === "week") {
      setSelectedId(null);
      setPanelDayKey(null);
    } else showDay(today);
  }
  function openDay(d: DateTime) {
    setDir(d >= anchor ? 1 : -1);
    setAnchor(d);
    setView("day");
  }

  // ← → to move, T for today — when you're not typing.
  const keys = useRef({ move, goToday });
  useEffect(() => {
    keys.current = { move, goToday };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      if (e.key === "ArrowLeft") keys.current.move(-1);
      else if (e.key === "ArrowRight") keys.current.move(1);
      else if (e.key.toLowerCase() === "t") keys.current.goToday();
      else if (e.key === "Escape") {
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Weeks run Sunday → Saturday, like Apple and Google Calendar.
  const weekStart = anchor.minus({ days: anchor.weekday % 7 });
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => weekStart.plus({ days: i })), [weekStart]);
  const weekEnd = weekStart.plus({ days: 6 });
  // The List starts at the anchor's week (today's, at first) and runs two weeks.
  const listStart = anchor.hasSame(today, "week") && view === "list" ? today : weekStart;
  const listDays = useMemo(() => Array.from({ length: 14 }, (_, i) => listStart.plus({ days: i })), [listStart]);
  const listEnd = listStart.plus({ days: 13 });
  const title =
    view === "month"
      ? anchor.toFormat("LLLL yyyy")
      : view === "week"
        ? weekEnd.month === weekStart.month
          ? weekStart.toFormat("LLLL yyyy")
          : `${weekStart.toFormat("LLL")} – ${weekEnd.toFormat("LLL yyyy")}`
        : view === "list"
          ? listEnd.month === listStart.month
            ? `${listStart.toFormat("LLLL d")} – ${listEnd.toFormat("d")}`
            : `${listStart.toFormat("LLL d")} – ${listEnd.toFormat("LLL d")}`
          : anchor.toFormat("cccc, LLLL d");
  const rangeDays = view === "week" ? weekDays : view === "day" ? [anchor] : view === "list" ? listDays : [];
  const rangeDue = rangeDays.reduce((n, d) => n + itemsOn(d).filter((i) => i.due && !i.due.done).length, 0);
  const rangeEvents = rangeDays.reduce((n, d) => n + itemsOn(d).filter((i) => !i.due && !i.id.startsWith("plan:")).length, 0);
  const subtitle =
    view === "month"
      ? "Pick a day to see everything on it"
      : [
          view === "day" && (anchor.hasSame(today, "day") ? "Today" : anchor.toRelativeCalendar({ base: today })),
          rangeDue ? `${rangeDue} due` : "Nothing due",
          rangeEvents ? `${rangeEvents} event${rangeEvents === 1 ? "" : "s"}` : null,
        ]
          .filter(Boolean)
          .join(" · ");

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1400px] px-4 pt-6 md:px-8 md:pt-9">
        <div className="h-9 w-64 animate-pulse rounded-full bg-overlay-hover" />
        <div className="mt-7 h-[calc(100dvh-17rem)] min-h-[520px] animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
      </div>
    );
  }

  return (
    <div ref={calendarRef} data-fit="page" className="@container/calendar mx-auto flex w-full max-w-[1440px] flex-col px-4 pb-6 pt-5 md:px-8 md:pt-7 fit:min-h-0 fit:flex-1">
      {/* Header: where you are in time, and the few controls you need. */}
      <PageHeading
        title={title}
        subtitle={subtitle || undefined}
        titleKey={`${view}-${anchor.toISODate()}`}
        actions={
          // At most about 60% of the heading, so on a laptop the controls wrap
          // onto two tidy rows instead of squeezing the month name.
          <div className="flex max-w-full flex-wrap items-center justify-start gap-2 @min-[36rem]/heading:max-w-[60cqw] @min-[36rem]/heading:justify-end">
            <div className="glass-control flex items-center rounded-full p-0.5">
              <button onClick={() => move(-1)} aria-label="Previous" className="flex size-8 max-sm:size-10 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
                <ChevronLeft className="size-4" />
              </button>
              <button onClick={goToday} className="h-8 max-sm:h-10 rounded-full px-3 text-[13px] font-semibold text-foreground transition-colors hover:bg-overlay-hover">
                Today
              </button>
              <button onClick={() => move(1)} aria-label="Next" className="flex size-8 max-sm:size-10 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
                <ChevronRight className="size-4" />
              </button>
            </div>
            {/* Phones: the views take a full row under the arrows and tools,
                so the heading is two rows instead of three. */}
            <SlidingSegment
              size="sm"
              fill={narrow}
              className="max-sm:order-last max-sm:w-full"
              value={view}
              onChange={setView}
              options={[
                { value: "day" as const, label: "Day" },
                { value: "week" as const, label: "Week" },
                { value: "month" as const, label: "Month" },
                { value: "list" as const, label: "List" },
              ]}
            />
            <CalendarFilter prefs={prefs} calendars={calendars} kinds={kinds} />
            <button
              onClick={() => newEventAt(null)}
              aria-label="New event"
              className="glass-tint flex h-9 items-center gap-1.5 rounded-full pl-3 pr-3.5 text-[13px] font-semibold text-accent-foreground max-sm:ml-auto max-sm:size-11 max-sm:justify-center max-sm:p-0"
            >
              <Plus className="size-4 max-sm:size-5" /><span className="max-sm:sr-only">Event</span>
            </button>
          </div>
        }
      />

      <TimezoneNote accountZone={timezone ?? null} />

      {/* On a laptop or desktop the calendar fills the window exactly and
          the page never scrolls (data-fit above). */}
      <div className="mt-5 flex items-start gap-5 fit:min-h-0 fit:flex-1 fit:items-stretch">
        {/* Every view you've opened stays mounted, so switching views cross-fades
            what's already drawn instead of building it again from blank. */}
        <SwapPanels
          value={view}
          order={VIEWS}
          fill
          className="min-w-0 flex-1 fit:flex fit:min-h-0 fit:flex-col"
          panelClassName="fit:flex fit:min-h-0 fit:flex-1 fit:flex-col"
          render={(v) => (
            <>
          {v === "week" && (
            // The glass card stays put; only what's inside slides to the new week
            // (fading the whole card in and out read as a flash).
            <div className="glass flex h-[calc(100dvh-17rem)] min-h-[520px] flex-col overflow-hidden rounded-[var(--radius-xl)] fit:h-auto! fit:min-h-0 fit:flex-1">
              <div key={`w-${weekStart.toISODate()}`} className={cn("flex min-h-0 flex-1 flex-col", dir === 1 ? "cal-slide-next" : dir === -1 ? "cal-slide-prev" : undefined)}>
                {useHourGrid ? (
                  <TimeGrid
                    days={weekDays}
                    itemsOn={itemsOn}
                    tz={tz}
                    onPickDay={pickDay}
                    onOpenDay={openDay}
                    onSlot={newEventAt}
                    onOpenEvent={select}
                    selectedId={selectedId}
                    selectedDay={pickedDayKey}
                    duesInGrid={duesInGrid}
                    dueLane={dueLane}
                  />
                ) : (
                  // No calendar connected: deadlines as a week board, not an empty hour grid.
                  <WeekBoard days={weekDays} today={today} itemsOn={itemsOn} onPickDay={pickDay} onOpenEvent={select} onAdd={newEventAt} selectedId={selectedId} />
                )}
              </div>
            </div>
          )}
          {v === "month" && <MonthView anchor={anchor} today={today} itemsOn={itemsOn} dir={dir} onPick={pickDay} onOpenDay={openDay} selectedDay={panelDayKey} />}
          {v === "list" && (
            <div className="glass flex h-[calc(100dvh-17rem)] min-h-[520px] flex-col overflow-hidden rounded-[var(--radius-xl)] fit:h-auto! fit:min-h-0 fit:flex-1">
              <div key={`l-${listStart.toISODate()}`} className={cn("flex min-h-0 flex-1 flex-col", dir === 1 ? "cal-slide-next" : dir === -1 ? "cal-slide-prev" : undefined)}>
                <ListView start={listStart} today={today} itemsOn={itemsOn} onSelect={select} onOpenDay={openDay} />
              </div>
            </div>
          )}
          {v === "day" && (
            <div className="glass flex h-[calc(100dvh-17rem)] min-h-[520px] flex-col overflow-hidden rounded-[var(--radius-xl)] fit:h-auto! fit:min-h-0 fit:flex-1">
              {/* The week around the day, for jumping a few days at a time. */}
              <DayStrip
                days={weekDays}
                selected={anchor}
                today={today}
                dueOn={(d) => itemsOn(d).filter((i) => i.due && !i.due.done).length}
                hasItems={(d) => itemsOn(d).length > 0}
                onPick={(d) => {
                  if (d.hasSame(anchor, "day")) return;
                  setDir(d > anchor ? 1 : -1);
                  setAnchor(d);
                  showDay(d);
                }}
              />
              <div key={`d-${anchor.toISODate()}`} className={cn("flex min-h-0 flex-1 flex-col", dir === 1 ? "cal-slide-next" : dir === -1 ? "cal-slide-prev" : undefined)}>
                {useHourGrid ? (
                  <TimeGrid
                    days={[anchor]}
                    itemsOn={itemsOn}
                    tz={tz}
                    onSlot={newEventAt}
                    onOpenEvent={select}
                    selectedId={selectedId}
                    duesInGrid={duesInGrid}
                    dueLane={dueLane}
                  />
                ) : (
                  <WeekBoard days={[anchor]} today={today} itemsOn={itemsOn} onOpenEvent={select} onAdd={newEventAt} selectedId={selectedId} />
                )}
              </div>
            </div>
          )}
            </>
          )}
        />

        {/* Right rail: a mini month to jump anywhere, then whatever you
            picked — a day's agenda, or one event's details. */}
        {panelOpen && (
          <aside className="glass relative sticky top-4 hidden h-[calc(100dvh-17rem)] min-h-[520px] w-[21rem] fit:h-auto! fit:min-h-0 shrink-0 flex-col overflow-hidden rounded-[var(--radius-xl)] @min-[67.25rem]/calendar:flex">
            <MiniMonth
              month={panelDay}
              today={today}
              selected={panelDay}
              hasItems={(d) => itemsOn(d).length > 0}
              onOpenDay={openDay}
              onPick={(d) => {
                setDir(d >= anchor ? 1 : -1);
                setAnchor(d);
                showDay(d);
              }}
            />
            <div className="min-h-0 flex-1 border-t border-border">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={selected ? selected.id : weekList ? `week-${weekStart.toISODate()}` : `day-${panelDay.toISODate()}`}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
                  className="flex h-full min-h-0 flex-col"
                >
                  {selected ? (
                    <>
                      <button
                        onClick={() => setSelectedId(null)}
                        className="flex shrink-0 items-center gap-1 px-4 pt-3 text-[13px] font-semibold text-foreground-muted transition-colors hover:text-foreground"
                      >
                        <ChevronLeft className="size-4" /> {view === "week" && !pickedDayKey && !duesInGrid ? "This week" : panelDay.hasSame(today, "day") ? "Today" : panelDay.toFormat("cccc, LLL d")}
                      </button>
                      <ItemDetails item={selected} />
                    </>
                  ) : weekList ? (
                    <DuePanel days={weekDays} today={today} itemsOn={itemsOn} onPickDay={view === "day" ? openDay : showDay} />
                  ) : (
                    <>
                      {view === "week" && !duesInGrid && (
                        <button
                          onClick={() => setPanelDayKey(null)}
                          className="flex shrink-0 items-center gap-1 px-4 pt-3 text-[13px] font-semibold text-foreground-muted transition-colors hover:text-foreground"
                        >
                          <ChevronLeft className="size-4" /> This week
                        </button>
                      )}
                      <DayPanel day={panelDay} today={today} items={itemsOn(panelDay)} onSelect={select} onOpenDay={view === "day" ? undefined : () => openDay(panelDay)} />
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
            <HiddenEventsButton className="shrink-0 border-t border-border px-4 py-2.5 text-left" />
          </aside>
        )}
      </div>

      <HiddenEventsButton className="mx-auto mt-3 block @min-[67.25rem]/calendar:hidden" />
      {/* Compact calendars open details in a window instead of squeezing the week. */}
      <EventDetailDialog item={!isWide ? selected : null} onClose={() => setSelectedId(null)} />
      <DayDialog
        day={dayDialog && !isWide ? DateTime.fromISO(dayDialog, { zone: tz }) : null}
        today={today}
        itemsOn={itemsOn}
        onClose={() => setDayDialog(null)}
        onSelect={select}
        onOpenDay={(d) => {
          setDayDialog(null);
          openDay(d);
        }}
      />
      <DocketEventDialog
        open={eventDialog.open}
        onOpenChange={(open) => {
          setEventDialog((d) => ({ ...d, open }));
          if (!open) setSelectedId(null);
        }}
        tz={tz}
        event={eventDialog.id ? (docketEvents.find((e) => e.id === eventDialog.id) ?? null) : null}
        at={eventDialog.at}
      />
    </div>
  );
}

/** A small month for jumping around: dots on days with something on them.
 * The selection circle glides from day to day; months slide in from the
 * side you moved toward. */
function MiniMonth({ month, today, selected, hasItems, onPick, onOpenDay }: { month: DateTime; today: DateTime; selected: DateTime; hasItems: (d: DateTime) => boolean; onPick: (d: DateTime) => void; onOpenDay: (d: DateTime) => void }) {
  const [shownKey, setShownKey] = useState(() => month.startOf("month").toISODate()!);
  const [slide, setSlide] = useState<1 | -1>(1);
  // Follow the selected day into other months.
  const [lastSel, setLastSel] = useState(selected.toISODate());
  if (lastSel !== selected.toISODate()) {
    setLastSel(selected.toISODate());
    const target = selected.startOf("month").toISODate()!;
    if (target !== shownKey) {
      setSlide(target > shownKey ? 1 : -1);
      setShownKey(target);
    }
  }
  const shown = DateTime.fromISO(shownKey, { zone: month.zone });
  const start = shown.minus({ days: shown.weekday % 7 });
  const days = Array.from({ length: 42 }, (_, i) => start.plus({ days: i }));
  const step = (n: 1 | -1) => {
    setSlide(n);
    setShownKey(shown.plus({ months: n }).toISODate()!);
  };
  return (
    <div className="shrink-0 overflow-hidden px-4 pb-3 pt-4">
      <div className="mb-2 flex items-center justify-between">
        <AnimatePresence mode="popLayout" initial={false} custom={slide}>
          <motion.p
            key={shownKey}
            custom={slide}
            initial={{ opacity: 0, y: slide * 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: slide * -8 }}
            transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
            className="text-[14px] font-semibold text-foreground"
          >
            {shown.toFormat("LLLL yyyy")}
          </motion.p>
        </AnimatePresence>
        <div className="-mr-1.5 flex">
          <button onClick={() => step(-1)} aria-label="Previous month" className="flex size-7 items-center justify-center rounded-full text-foreground-muted transition-[color,background-color,border-color,box-shadow,scale] hover:bg-overlay-hover hover:text-foreground active:scale-90">
            <ChevronLeft className="size-3.5" />
          </button>
          <button onClick={() => step(1)} aria-label="Next month" className="flex size-7 items-center justify-center rounded-full text-foreground-muted transition-[color,background-color,border-color,box-shadow,scale] hover:bg-overlay-hover hover:text-foreground active:scale-90">
            <ChevronRight className="size-3.5" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-foreground-subtle">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="pb-1">{d}</span>
        ))}
      </div>
      <AnimatePresence mode="popLayout" initial={false} custom={slide}>
        <motion.div
          key={shownKey}
          custom={slide}
          initial={{ opacity: 0, x: slide * 6 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: slide * -36 }}
          transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
          className="grid grid-cols-7 text-center"
        >
          {days.map((d) => {
            const inMonth = d.month === shown.month;
            const isToday = d.hasSame(today, "day");
            const isSel = d.hasSame(selected, "day");
            return (
              <button
                key={d.toISODate()}
                data-plan-day={d.toISODate()}
                onClick={() => onPick(d)}
                onDoubleClick={() => onOpenDay(d)}
                className={cn(
                  "relative mx-auto flex size-8 flex-col items-center justify-center rounded-full text-[13px] font-medium tabular-nums transition-colors duration-200",
                  !inMonth && "text-foreground-subtle/60",
                  inMonth && !isSel && !isToday && "text-foreground hover:bg-overlay-hover",
                  isToday && !isSel && "font-semibold text-accent hover:bg-accent-soft",
                  isSel && "font-semibold text-accent-foreground"
                )}
              >
                {isSel && (
                  <motion.span
                    layoutId="mini-sel"
                    aria-hidden
                    className="absolute inset-0 rounded-full bg-accent"
                    transition={SPRING.default}
                  />
                )}
                <span className="relative">{d.day}</span>
                {hasItems(d) && !isSel && <span className="absolute bottom-[3px] size-[3px] rounded-full bg-current opacity-50" />}
              </button>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** The side panel's default: everything on one day, in time order. */
function DayPanel({
  day,
  today,
  items,
  onSelect,
  onOpenDay,
  title: Title = "h3",
}: {
  day: DateTime;
  today: DateTime;
  items: TimelineItem[];
  onSelect: (i: TimelineItem) => void;
  onOpenDay?: () => void;
  title?: "h3" | typeof DialogTitle;
}) {
  const TitleTag = Title as React.ElementType;
  const events = items.filter((i) => !i.due).length;
  const open = items.filter((i) => i.due && !i.due.done).length;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* In a window, keep clear of the close button in the corner. */}
      <div className={cn("flex shrink-0 items-start justify-between gap-2 px-4 pb-2 pt-3.5", Title !== "h3" && "pr-14")}>
        <div>
          <TitleTag className="text-[15px] font-semibold tracking-tight text-foreground">
            {day.hasSame(today, "day") ? "Today" : day.toFormat("cccc")}
            <span className="ml-1.5 font-normal text-foreground-subtle">{day.toFormat("LLL d")}</span>
          </TitleTag>
          <p className="text-[12px] text-foreground-muted">
            {[events && `${events} event${events === 1 ? "" : "s"}`, open && `${open} due`].filter(Boolean).join(" · ") || "Nothing scheduled"}
          </p>
        </div>
        {onOpenDay && (
          <button onClick={onOpenDay} className="-mr-1 flex h-7 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[12px] font-semibold text-accent transition-colors hover:bg-accent-soft">
            Open day <ChevronRight className="size-3.5" />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {items.length === 0 && <p className="py-12 text-center text-[13px] text-foreground-subtle">A free day.</p>}
        {items.some((i) => i.due) && (
          <section className="mb-3">
            <p className="px-2 pb-1 text-[12px] font-semibold text-foreground-subtle">Due</p>
            <AgendaList items={[...items.filter((i) => i.due && !i.due.done), ...items.filter((i) => i.due?.done)]} />
          </section>
        )}
        {items.some((i) => !i.due) && (
          <section>
            <p className="px-2 pb-1 text-[12px] font-semibold text-foreground-subtle">Schedule</p>
            <AgendaList items={items.filter((i) => !i.due)} onOpenEvent={onSelect} />
          </section>
        )}
      </div>
    </div>
  );
}

/** A day's list in a window, for screens too narrow for the side panel. */
function DayDialog({ day, today, itemsOn, onClose, onSelect, onOpenDay }: { day: DateTime | null; today: DateTime; itemsOn: (d: DateTime) => TimelineItem[]; onClose: () => void; onSelect: (i: TimelineItem) => void; onOpenDay: (d: DateTime) => void }) {
  const [last, setLast] = useState<DateTime | null>(day);
  if (day && last?.toISODate() !== day.toISODate()) setLast(day);
  const shown = day ?? last;
  return (
    <Dialog open={!!day} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[min(640px,calc(100dvh-2rem))] max-w-md flex-col gap-0 overflow-hidden p-0 pt-2">
        {shown && <DayPanel day={shown} today={today} items={itemsOn(shown)} onSelect={onSelect} onOpenDay={() => onOpenDay(shown)} title={DialogTitle} />}
      </DialogContent>
    </Dialog>
  );
}

/** The month: one surface ruled into days (no floating tiles). Each day
 * shows its first few items on single lines; tap a day to see it in the
 * panel, double-tap to open it. */
function MonthView({
  anchor,
  today,
  itemsOn,
  dir,
  onPick,
  onOpenDay,
  selectedDay,
}: {
  anchor: DateTime;
  today: DateTime;
  itemsOn: (d: DateTime) => TimelineItem[];
  dir: 1 | -1 | 0;
  onPick: (d: DateTime) => void;
  onOpenDay: (d: DateTime) => void;
  selectedDay: string;
}) {
  const monthStart = anchor.startOf("month");
  // Weeks start on Sunday (Luxon's weeks start on Monday).
  const gridStart = monthStart.minus({ days: monthStart.weekday % 7 });
  const weeks = Math.ceil((monthStart.endOf("month").startOf("day").diff(gridStart, "days").days + 1) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => gridStart.plus({ days: i }));
  // Each day shows as many items as its cell has room for (not a fixed
  // two or three), so a tall screen shows more and nothing is hidden early.
  const gridRef = useRef<HTMLDivElement>(null);
  const [gridH, setGridH] = useState(0);
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setGridH(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const cellH = gridH ? gridH / weeks : weeks > 5 ? 80 : 96;
  return (
    <div className="glass flex h-[calc(100dvh-17rem)] min-h-[520px] flex-col overflow-hidden rounded-[var(--radius-xl)] fit:h-auto! fit:min-h-0 fit:flex-1">
      <div className="grid shrink-0 grid-cols-7 border-b border-border">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <span key={d} className="px-2.5 py-2 text-[12px] font-semibold text-foreground-subtle">
            {d}
          </span>
        ))}
      </div>
      <div
        ref={gridRef}
        key={`m-${monthStart.toISODate()}`}
        className={cn("grid min-h-0 flex-1 grid-cols-7", dir === 1 ? "cal-slide-next" : dir === -1 ? "cal-slide-prev" : undefined)}
        style={{ gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))` }}
      >
        {days.map((d, idx) => {
          // What's due comes first (that's what a month is for); a day's class
          // meetings fold into one line instead of crowding deadlines out.
          const all = itemsOn(d);
          const dues = [...all.filter((i) => i.due && !i.due.done), ...all.filter((i) => i.due?.done)];
          const timed = all.filter((i) => !i.due && !i.allDay);
          const allDay = all.filter((i) => !i.due && i.allDay);
          const meetings = timed.length > 2 ? timed : [];
          const items = [...dues, ...allDay, ...(meetings.length ? [] : timed)];
          const inMonth = d.month === monthStart.month;
          const isToday = d.hasSame(today, "day");
          const isSel = d.toISODate() === selectedDay;
          // The "N classes" line takes a row of its own.
          const max = monthCapacity(cellH - (meetings.length ? 18 : 0), items.length);
          return (
            <div
              key={d.toISODate()}
              data-plan-day={d.toISODate()}
              role="button"
              tabIndex={0}
              onClick={() => onPick(d)}
              onDoubleClick={() => onOpenDay(d)}
              onKeyDown={(e) => e.key === "Enter" && onPick(d)}
              className={cn(
                "flex min-h-0 min-w-0 cursor-pointer flex-col gap-[3px] overflow-hidden border-border p-1.5 text-left outline-none transition-colors",
                idx % 7 !== 0 && "border-l",
                idx >= 7 && "border-t",
                d.weekday >= 6 && "bg-overlay-hover/40",
                "relative",
                !isSel && "hover:bg-overlay-hover"
              )}
            >
              {isSel && <motion.span layoutId="month-sel" aria-hidden className="pointer-events-none absolute inset-0.5 rounded-[10px] bg-accent-soft/70 ring-1 ring-accent/40" transition={SPRING.default} />}
              <span
                className={cn(
                  "relative mb-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold tabular-nums",
                  isToday ? "bg-accent text-accent-foreground" : inMonth ? "text-foreground" : "text-foreground-subtle/60"
                )}
              >
                {d.day}
              </span>
              <span className={cn("relative hidden min-w-0 flex-col gap-[3px] sm:flex", !inMonth && "opacity-50")}>
                {items.slice(0, max).map((i) =>
                  i.due ? (
                    <span key={i.id} className={cn("flex min-w-0 items-center gap-1.5 px-0.5 text-[11px] font-medium leading-tight text-foreground", i.due.done && "line-through opacity-50")}>
                      <span className="size-[7px] shrink-0 rounded-full border-[1.5px]" style={{ borderColor: i.color, background: i.due.done ? i.color : undefined }} />
                      <span className="truncate">{i.title}</span>
                    </span>
                  ) : (
                    <span key={i.id} className="lane-chip truncate rounded-[5px] px-1.5 py-[1px] text-[11px] font-semibold leading-tight" style={{ ["--tag" as string]: i.color }}>
                      {i.title}
                    </span>
                  )
                )}
                {items.length > max && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPick(d);
                    }}
                    className="self-start rounded-[5px] px-1 text-[11px] font-semibold text-accent transition-colors hover:bg-accent-soft"
                  >
                    {items.length - max} more
                  </button>
                )}
                {meetings.length > 0 && <span className="truncate px-0.5 text-[11px] font-medium text-foreground-subtle">{meetings.length} classes</span>}
              </span>
              <span className="flex flex-wrap gap-1 sm:hidden">
                {[...items, ...meetings].slice(0, 5).map((i) => (
                  <span key={i.id} className="size-1.5 rounded-full" style={{ background: i.color }} />
                ))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
