"use client";

import { useMemo, useState } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import Link from "next/link";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { MapPin, AlignLeft, Repeat, Bell, CalendarDays, Clock, Loader2, X, Check } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";

type RepeatKind = "none" | "daily" | "weekdays" | "weekly" | "monthly" | "yearly" | "custom";
type Unit = "DAILY" | "WEEKLY" | "MONTHLY";
type Ends = "never" | "on" | "after";
const DAY_CODES = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const REMINDERS: { label: string; value: number[] | null }[] = [
  { label: "Calendar default", value: null },
  { label: "None", value: [] },
  { label: "At start", value: [0] },
  { label: "10 min before", value: [10] },
  { label: "30 min before", value: [30] },
  { label: "1 hour before", value: [60] },
  { label: "1 day before", value: [1440] },
];
const EASE = [0.32, 0.72, 0, 1] as const;

interface Calendar {
  id: string;
  name: string;
  color: string | null;
  primary: boolean;
}

function durationLabel(mins: number) {
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = Math.round(mins % 60);
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ") || "0m";
}

const fmtDate = (d: DateTime) => d.toFormat("yyyy-LL-dd");
const fmtTime = (d: DateTime) => d.toFormat("HH:mm");

function buildRule(kind: RepeatKind, start: DateTime, custom: { every: number; unit: Unit; days: string[]; ends: Ends; until: string; count: number }): string[] {
  if (kind === "none") return [];
  const code = DAY_CODES[start.weekday - 1];
  let rule =
    kind === "daily"
      ? "FREQ=DAILY"
      : kind === "weekdays"
        ? "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"
        : kind === "weekly"
          ? `FREQ=WEEKLY;BYDAY=${code}`
          : kind === "monthly"
            ? `FREQ=MONTHLY;BYMONTHDAY=${start.day}`
            : kind === "yearly"
              ? "FREQ=YEARLY"
              : `FREQ=${custom.unit};INTERVAL=${Math.max(1, custom.every)}${custom.unit === "WEEKLY" ? `;BYDAY=${(custom.days.length ? custom.days : [code]).join(",")}` : ""}`;
  if (kind === "custom") {
    if (custom.ends === "on" && custom.until) rule += `;UNTIL=${custom.until.replace(/-/g, "")}T235959Z`;
    if (custom.ends === "after") rule += `;COUNT=${Math.max(1, custom.count)}`;
  }
  return [`RRULE:${rule}`];
}

/**
 * New event, Google Calendar-complete: one day or several, all-day or
 * timed, repeating (daily / weekdays / weekly / monthly / yearly / custom
 * with an end), location, notes, a reminder, and which calendar it goes on.
 * Saved straight to the student's Google Calendar.
 */
export function NewEventDialog({ open, onOpenChange, at, tz }: { open: boolean; onOpenChange: (v: boolean) => void; at: DateTime | null; tz: string }) {
  const { data, error } = useSWR<{ calendars: Calendar[] }>(open ? "/api/google-calendar/calendars" : null, fetcher);
  const calendars = data?.calendars ?? [];

  const initial = () => {
    const base = at ?? DateTime.now().setZone(tz).plus({ hours: 1 }).startOf("hour");
    return { start: base, end: base.plus({ hours: 1 }) };
  };
  const [title, setTitle] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [startDate, setStartDate] = useState(() => fmtDate(initial().start));
  const [startTime, setStartTime] = useState(() => fmtTime(initial().start));
  const [endDate, setEndDate] = useState(() => fmtDate(initial().end));
  const [endTime, setEndTime] = useState(() => fmtTime(initial().end));
  const [repeat, setRepeat] = useState<RepeatKind>("none");
  const [custom, setCustom] = useState({ every: 1, unit: "WEEKLY" as Unit, days: [] as string[], ends: "never" as Ends, until: "", count: 10 });
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [reminder, setReminder] = useState(0);
  const [calendarId, setCalendarId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [needsReconnect, setNeedsReconnect] = useState(false);

  // A fresh form each time it opens, starting at the slot that was clicked.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      const { start, end } = initial();
      setTitle("");
      setAllDay(false);
      setStartDate(fmtDate(start));
      setStartTime(fmtTime(start));
      setEndDate(fmtDate(end));
      setEndTime(fmtTime(end));
      setRepeat("none");
      setLocation("");
      setNotes("");
      setReminder(0);
      setNeedsReconnect(false);
    }
  }

  const start = DateTime.fromISO(`${startDate}T${startTime || "00:00"}`, { zone: tz });
  const end = DateTime.fromISO(`${endDate}T${endTime || "00:00"}`, { zone: tz });
  const valid = title.trim() && start.isValid && end.isValid && (allDay ? endDate >= startDate : end > start);
  const chosenCalendar = calendars.find((c) => c.id === calendarId) ?? calendars.find((c) => c.primary) ?? calendars[0];
  const multiDay = endDate !== startDate;

  const repeatLabels = useMemo(
    () => [
      { key: "none" as const, label: "Doesn't repeat" },
      { key: "daily" as const, label: "Every day" },
      { key: "weekdays" as const, label: "Every weekday" },
      { key: "weekly" as const, label: start.isValid ? `Weekly on ${start.toFormat("cccc")}` : "Weekly" },
      { key: "monthly" as const, label: start.isValid ? `Monthly on the ${start.toFormat("d")}${["th", "st", "nd", "rd"][start.day % 10 > 3 || [11, 12, 13].includes(start.day) ? 0 : start.day % 10]}` : "Monthly" },
      { key: "yearly" as const, label: start.isValid ? `Yearly on ${start.toFormat("LLL d")}` : "Yearly" },
      { key: "custom" as const, label: "Custom…" },
    ],
    [start]
  );

  // Moving the start keeps the same length, like every calendar app.
  function moveStart(date: string, time: string) {
    const before = DateTime.fromISO(`${startDate}T${startTime || "00:00"}`, { zone: tz });
    const after = DateTime.fromISO(`${date}T${time || "00:00"}`, { zone: tz });
    if (before.isValid && after.isValid && end.isValid) {
      const next = end.plus(after.diff(before));
      setEndDate(fmtDate(next));
      setEndTime(fmtTime(next));
    }
    setStartDate(date);
    setStartTime(time);
  }

  async function save() {
    if (!valid || !chosenCalendar || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/google-calendar/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          calendarId: chosenCalendar.id,
          title: title.trim(),
          allDay,
          start: allDay ? startDate : `${startDate}T${startTime}`,
          end: allDay ? endDate : `${endDate}T${endTime}`,
          timeZone: tz,
          location: location.trim() || null,
          description: notes.trim() || null,
          recurrence: buildRule(repeat, start, custom),
          reminders: REMINDERS[reminder].value,
        }),
      });
      const data = await res.json();
      if (data.needsReconnect) {
        setNeedsReconnect(true);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Couldn't create the event");
      void globalMutate("/api/google-calendar/events");
      toast.success(`Added to ${chosenCalendar.name}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't create the event");
    } finally {
      setSaving(false);
    }
  }

  const field = "glass-field h-10 rounded-[12px] px-3 text-[14px] text-foreground outline-none";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showClose={false} className="flex max-h-[min(720px,calc(100dvh-2rem))] max-w-lg flex-col gap-0 overflow-hidden p-0">
        <header className="flex shrink-0 items-start gap-3 px-5 pb-3 pt-5">
          <span className="mt-2 size-3.5 shrink-0 rounded-full" style={{ background: chosenCalendar?.color ?? "var(--accent)" }} />
          <DialogTitle asChild>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && void save()}
              placeholder="Add a title"
              className="min-w-0 flex-1 bg-transparent text-[21px] font-semibold tracking-tight text-foreground outline-none placeholder:font-medium placeholder:text-foreground-subtle"
            />
          </DialogTitle>
          <button onClick={() => onOpenChange(false)} aria-label="Close" className="glass-control flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-pill)] text-foreground-subtle hover:text-foreground">
            <X className="size-3.5" />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pb-5">
          {error ? (
            <p className="rounded-[14px] bg-overlay-hover px-4 py-3 text-[13px] text-foreground-muted">
              Connect Google Calendar to add events —{" "}
              <Link href="/settings" onClick={() => onOpenChange(false)} className="font-semibold text-accent hover:underline">
                open Settings
              </Link>
              .
            </p>
          ) : null}
          {needsReconnect && (
            <p className="rounded-[14px] border border-warning/30 bg-warning/10 px-4 py-3 text-[13px] text-foreground">
              Docket needs permission to add events to your Google Calendar. In{" "}
              <Link href="/settings" onClick={() => onOpenChange(false)} className="font-semibold text-accent hover:underline">
                Settings → Google Calendar
              </Link>
              , disconnect and connect again, then try once more.
            </p>
          )}

          {/* When */}
          <section className="glass-control flex flex-col gap-3 rounded-[18px] p-3.5">
            <label className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[13.5px] font-medium text-foreground">
                <Clock className="size-4 text-foreground-subtle" /> All day
              </span>
              <Switch checked={allDay} onCheckedChange={setAllDay} />
            </label>
            <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
              <span className="w-10 text-[12px] font-semibold text-foreground-subtle">Starts</span>
              <input type="date" value={startDate} onChange={(e) => moveStart(e.target.value, startTime)} className={field} />
              {!allDay && <input type="time" value={startTime} onChange={(e) => moveStart(startDate, e.target.value)} className={cn(field, "w-[8.75rem]")} />}
              <span className="w-10 text-[12px] font-semibold text-foreground-subtle">Ends</span>
              <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} className={field} />
              {!allDay && <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={cn(field, "w-[8.75rem]")} />}
            </div>
            {valid && (
              <p className="text-[12px] text-foreground-muted">
                {allDay
                  ? multiDay
                    ? `${Math.round(DateTime.fromISO(endDate).diff(DateTime.fromISO(startDate), "days").days) + 1} days`
                    : "All day"
                  : durationLabel(end.diff(start, "minutes").minutes)}
                {multiDay && " · spans several days"}
              </p>
            )}
            {!valid && title.trim() && <p className="text-[12px] font-medium text-danger">The event needs to end after it starts.</p>}
          </section>

          {/* Repeat */}
          <section className="glass-control flex flex-col gap-2.5 rounded-[18px] p-3.5">
            <span className="flex items-center gap-2 text-[13.5px] font-medium text-foreground">
              <Repeat className="size-4 text-foreground-subtle" /> Repeat
            </span>
            <div className="flex flex-wrap gap-1.5">
              {repeatLabels.map((r) => (
                <button
                  key={r.key}
                  onClick={() => setRepeat(r.key)}
                  className={cn(
                    "h-8 rounded-[var(--radius-pill)] px-3 text-[12.5px] font-medium transition-[background-color,color] duration-200 active:scale-95",
                    repeat === r.key ? "glass-tint text-accent-foreground" : "bg-overlay-hover text-foreground-muted hover:text-foreground"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <AnimatePresence initial={false}>
              {repeat === "custom" && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: EASE }} className="overflow-hidden">
                  <div className="flex flex-col gap-2.5 pt-1">
                    <div className="flex items-center gap-2 text-[13px] text-foreground">
                      Every
                      <input type="number" min={1} max={99} value={custom.every} onChange={(e) => setCustom({ ...custom, every: Number(e.target.value) || 1 })} className={cn(field, "h-9 w-16 text-center")} />
                      <select value={custom.unit} onChange={(e) => setCustom({ ...custom, unit: e.target.value as Unit })} className={cn(field, "h-9")}>
                        <option value="DAILY">{custom.every === 1 ? "day" : "days"}</option>
                        <option value="WEEKLY">{custom.every === 1 ? "week" : "weeks"}</option>
                        <option value="MONTHLY">{custom.every === 1 ? "month" : "months"}</option>
                      </select>
                    </div>
                    {custom.unit === "WEEKLY" && (
                      <div className="flex gap-1.5">
                        {DAY_CODES.map((c, i) => {
                          const on = custom.days.includes(c) || (custom.days.length === 0 && start.isValid && DAY_CODES[start.weekday - 1] === c);
                          return (
                            <button
                              key={c}
                              onClick={() => {
                                const base = custom.days.length ? custom.days : start.isValid ? [DAY_CODES[start.weekday - 1]] : [];
                                setCustom({ ...custom, days: base.includes(c) ? base.filter((d) => d !== c) : [...base, c] });
                              }}
                              className={cn("flex size-8 items-center justify-center rounded-full text-[12px] font-semibold transition-colors", on ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground-muted")}
                            >
                              {DAY_LETTERS[i]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-[13px] text-foreground">
                      Ends
                      {(["never", "on", "after"] as const).map((k) => (
                        <button
                          key={k}
                          onClick={() => setCustom({ ...custom, ends: k })}
                          className={cn("h-8 rounded-[var(--radius-pill)] px-3 text-[12.5px] font-medium", custom.ends === k ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted")}
                        >
                          {k === "never" ? "Never" : k === "on" ? "On a date" : "After"}
                        </button>
                      ))}
                      {custom.ends === "on" && <input type="date" value={custom.until} min={startDate} onChange={(e) => setCustom({ ...custom, until: e.target.value })} className={cn(field, "h-9")} />}
                      {custom.ends === "after" && (
                        <span className="flex items-center gap-1.5">
                          <input type="number" min={1} max={500} value={custom.count} onChange={(e) => setCustom({ ...custom, count: Number(e.target.value) || 1 })} className={cn(field, "h-9 w-16 text-center")} />
                          times
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Where, notes, reminder, calendar */}
          <section className="glass-control flex flex-col divide-y divide-border/60 rounded-[18px]">
            <label className="flex items-center gap-3 px-3.5 py-2.5">
              <MapPin className="size-4 shrink-0 text-foreground-subtle" />
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Add location" className="min-w-0 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-foreground-subtle" />
            </label>
            <label className="flex items-start gap-3 px-3.5 py-2.5">
              <AlignLeft className="mt-0.5 size-4 shrink-0 text-foreground-subtle" />
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add description" rows={2} className="field-sizing-content max-h-40 min-h-6 min-w-0 flex-1 resize-none bg-transparent text-[14px] leading-relaxed text-foreground outline-none placeholder:text-foreground-subtle" />
            </label>
            <label className="flex items-center gap-3 px-3.5 py-2.5">
              <Bell className="size-4 shrink-0 text-foreground-subtle" />
              <select value={reminder} onChange={(e) => setReminder(Number(e.target.value))} className="min-w-0 flex-1 cursor-pointer bg-transparent text-[14px] text-foreground outline-none">
                {REMINDERS.map((r, i) => (
                  <option key={r.label} value={i}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-start gap-3 px-3.5 py-2.5">
              <CalendarDays className="mt-1.5 size-4 shrink-0 text-foreground-subtle" />
              <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                {!data && !error && <span className="py-1.5 text-[13px] text-foreground-subtle">Loading your calendars…</span>}
                {calendars.map((c) => {
                  const on = chosenCalendar?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => setCalendarId(c.id)}
                      className={cn(
                        "flex h-8 max-w-full items-center gap-1.5 rounded-[var(--radius-pill)] px-3 text-[12.5px] font-medium transition-[background-color,box-shadow,color] duration-200",
                        on ? "bg-accent-soft text-foreground shadow-[inset_0_0_0_1.5px_var(--accent)]" : "bg-overlay-hover text-foreground-muted hover:text-foreground"
                      )}
                    >
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: c.color ?? "var(--accent)" }} />
                      <span className="truncate">{c.name}</span>
                      {on && <Check className="size-3.5 shrink-0 text-accent" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        <footer className="flex shrink-0 items-center gap-2 border-t border-border px-5 py-3">
          <span className="min-w-0 flex-1 truncate text-[12px] text-foreground-subtle">{chosenCalendar ? `Saves to ${chosenCalendar.name} in Google Calendar` : ""}</span>
          <button onClick={() => onOpenChange(false)} className="h-10 rounded-[var(--radius-pill)] px-4 text-[13.5px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
            Cancel
          </button>
          <button
            onClick={() => void save()}
            disabled={!valid || !chosenCalendar || saving}
            className={cn(
              "flex h-10 items-center gap-1.5 rounded-[var(--radius-pill)] px-5 text-[14px] font-semibold transition-[filter,transform,opacity] active:scale-[0.97]",
              valid && chosenCalendar ? "glass-tint text-accent-foreground hover:brightness-105" : "glass-control text-foreground-subtle"
            )}
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            Save
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
