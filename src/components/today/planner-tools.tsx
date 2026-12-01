"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { ArrowRight, BookOpen, CalendarDays, Clock, Palmtree, CalendarClock, CheckCircle2 } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { openUi, useUiEvent } from "@/lib/ui-bus";
import { useAssignmentActions, useTasks } from "@/lib/hooks";
import { useWorkItems } from "@/lib/use-work-items";
import { useRewards } from "@/lib/use-rewards";
import { CRUNCH_MINUTES, fitIn, reshuffle, spread, studyDays, workload, type WorkItem } from "@/lib/planner";
import { formatMinutes } from "@/lib/plan";
import { openAssignment, openTask } from "@/lib/open-item";
import { cn } from "@/lib/utils";

const open = (i: WorkItem) => (i.kind === "assignment" ? openAssignment(i.id) : openTask(i.id));
/** Study sessions carry this tag in their description, to find them again. */
const STUDY_TAG = "docket-study:";

type Tool = "workload" | "time" | "study" | "break";

/**
 * Planning tools, opened from anywhere (Calendar's Plan menu, search, the
 * assistant): how heavy the next two weeks are (and a tap to even out a
 * crunch day), "Got 20 minutes?", a study planner for tests and break mode.
 * They used to be a card on Today; Today stays as calm as production.
 */
export function PlannerHub() {
  const [tool, setToolState] = useState<Tool | null>(null);
  const [live, setLive] = useState(false);
  const setTool = (t: Tool | null) => {
    if (t) setLive(true);
    setToolState(t);
  };
  useUiEvent("planner-workload", () => setTool("workload"));
  useUiEvent("planner-time", () => setTool("time"));
  useUiEvent("planner-study", () => setTool("study"));
  useUiEvent("planner-break", () => setTool("break"));
  // The data hooks only start once a tool has been asked for; staying
  // mounted after that lets each window fade out properly.
  return live ? <PlannerDialogs tool={tool} setTool={setTool} /> : null;
}

function PlannerDialogs({ tool, setTool }: { tool: Tool | null; setTool: (t: Tool | null) => void }) {
  const { items, today, timezone } = useWorkItems();
  const load = useMemo(() => workload(items, today, 14), [items, today]);
  const [day, setDay] = useState<string | null>(null);
  const shown = tool;
  const setShown = setTool;
  const close = () => setTool(null);
  return (
    <>
      <WorkloadDialog open={shown === "workload"} onClose={close} load={load} today={today} onPick={setDay} onTool={(t) => setShown(t)} />
      <DayDialog day={day} onClose={() => setDay(null)} load={load} today={today} timezone={timezone} />
      <TimeDialog open={shown === "time"} onClose={close} items={items} today={today} />
      <StudyDialog open={shown === "study"} onClose={close} items={items} today={today} timezone={timezone} />
      <BreakDialog open={shown === "break"} onClose={close} today={today} />
    </>
  );
}

function WorkloadDialog({ open: isOpen, onClose, load, today, onPick, onTool }: { open: boolean; onClose: () => void; load: ReturnType<typeof workload>; today: string; onPick: (d: string) => void; onTool: (t: Tool) => void }) {
  const r = useRewards();
  const max = Math.max(CRUNCH_MINUTES, ...load.map((d) => d.minutes));
  const crunch = load.filter((d) => d.minutes > CRUNCH_MINUTES);
  const total = load.reduce((n, d) => n + d.minutes, 0);
  const week = load.slice(0, 7).reduce((n, d) => n + d.minutes, 0);
  const brk = r.breakNow;
  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogTitle>Your next two weeks</DialogTitle>
        <DialogDescription>{total > 0 && <span className="font-semibold text-foreground">About {formatMinutes(Math.round(week / 30) * 30 || week)} this week, {formatMinutes(Math.round(total / 30) * 30 || total)} over two. </span>}{crunch.length ? `${crunch.length} heavy ${crunch.length === 1 ? "day" : "days"} coming up. Tap one to spread it out.` : "Nothing heavy coming up. Tap a day to see what's on it."}</DialogDescription>
        <ol className="mt-4 grid grid-cols-7 gap-1">
          {load.map((d, k) => {
            const dt = DateTime.fromISO(d.day);
            const heavy = d.minutes > CRUNCH_MINUTES;
            const rest = (brk && d.day >= brk.start && d.day <= brk.end) || false;
            return (
              <li key={d.day}>
                <button type="button" onClick={() => onPick(d.day)} className="hover-surface flex w-full flex-col items-center gap-1 rounded-[12px] px-0.5 py-1.5" aria-label={`${dt.toFormat("cccc LLL d")}: ${d.minutes ? formatMinutes(d.minutes) : "nothing"}`}>
                  <span className="relative flex h-14 w-full max-w-[26px] items-end overflow-hidden rounded-[8px] bg-overlay-hover">
                    <span className={cn("block w-full rounded-[8px] transition-[height] duration-500", heavy ? "bg-danger" : rest ? "bg-success/60" : "bg-accent")} style={{ height: `${d.minutes ? Math.max(8, (d.minutes / max) * 100) : 0}%` }} />
                  </span>
                  <span className={cn("text-[11px] font-semibold", d.day === today ? "text-foreground" : "text-foreground-muted")}>{k === 0 ? "Today" : dt.toFormat("ccc d")}</span>
                  <span className={cn("text-[10px] tabular-nums", heavy ? "font-semibold text-danger" : "text-foreground-subtle")}>{d.minutes ? formatMinutes(d.minutes) : "free"}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex flex-wrap gap-1.5">
          <ToolButton icon={<Clock className="size-4" />} label="Got 20 minutes?" onClick={() => onTool("time")} />
          <ToolButton icon={<BookOpen className="size-4" />} label="Study for a test" onClick={() => onTool("study")} />
          <ToolButton icon={<Palmtree className="size-4" />} label={brk ? "Break mode on" : "Break mode"} onClick={() => onTool("break")} active={!!brk} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Calendar's Plan menu. */
export function PlanMenu() {
  const item = "flex items-center gap-2.5";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" data-tour="plan-menu" aria-label="Plan" className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-foreground hover:bg-overlay-hover sm:px-3.5">
          <CalendarClock className="size-4" /> <span className="hidden sm:inline">Plan</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[220px]">
        <DropdownMenuItem className={item} onSelect={() => openUi("planner-workload")}><CalendarDays className="size-4" /> Next two weeks</DropdownMenuItem>
        <DropdownMenuItem className={item} onSelect={() => openUi("planner-time")}><Clock className="size-4" /> Got 20 minutes?</DropdownMenuItem>
        <DropdownMenuItem className={item} onSelect={() => openUi("planner-study")}><BookOpen className="size-4" /> Study for a test</DropdownMenuItem>
        <DropdownMenuItem className={item} onSelect={() => openUi("planner-break")}><Palmtree className="size-4" /> Break mode</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ToolButton({ icon, label, onClick, active }: { icon: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn("glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold", active ? "text-success" : "text-foreground")}>
      {icon}
      {label}
    </button>
  );
}

function ItemRow({ i, right }: { i: WorkItem; right?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-[14px] bg-overlay-hover px-3 py-2.5">
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: i.color ?? "var(--accent)" }} />
      <button type="button" onClick={() => open(i)} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[14px] font-semibold text-foreground">{i.title}</span>
        <span className="block truncate text-[12px] text-foreground-muted">
          {[i.course, i.due ? `due ${DateTime.fromISO(i.due).toFormat("ccc LLL d")}` : null, `${formatMinutes(i.minutes)}${i.estimated ? "" : " (guess)"}`].filter(Boolean).join(" · ")}
        </span>
      </button>
      {right}
    </li>
  );
}

/** One day: what's on it, and a tap to spread a heavy day out. */
function DayDialog({ day, onClose, load, today, timezone }: { day: string | null; onClose: () => void; load: ReturnType<typeof workload>; today: string; timezone: string }) {
  const { update } = useAssignmentActions();
  const [busy, setBusy] = useState(false);
  const d = load.find((x) => x.day === day);
  const moves = d ? spread(load, d.day, today).filter((m) => m.item.kind === "assignment") : [];
  async function apply() {
    setBusy(true);
    try {
      for (const m of moves) await update(m.item.id, { plannedFor: m.to });
      toast.success(`Moved ${moves.length} ${moves.length === 1 ? "thing" : "things"} to lighter days`);
      onClose();
    } catch {
      toast.error("Couldn't move everything. Try again.");
    } finally {
      setBusy(false);
    }
  }
  void timezone;
  return (
    <Dialog open={!!d} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        {d && (
          <>
            <DialogTitle>{d.day === today ? "Today" : DateTime.fromISO(d.day).toFormat("cccc, LLL d")}</DialogTitle>
            <DialogDescription>{d.minutes ? `About ${formatMinutes(d.minutes)} of work${d.minutes > CRUNCH_MINUTES ? ". That's a heavy day." : "."}` : "Nothing planned or due. A free day."}</DialogDescription>
            <ul className="mt-3 flex max-h-[45vh] flex-col gap-1.5 overflow-y-auto">
              {d.items.map((i) => <ItemRow key={`${i.kind}-${i.id}`} i={i} />)}
            </ul>
            {d.minutes > CRUNCH_MINUTES && (
              moves.length ? (
                <div className="mt-3 rounded-[16px] bg-overlay-hover p-3">
                  <p className="text-[14px] font-semibold text-foreground">Spread it out</p>
                  <ul className="mt-1 text-[13px] text-foreground-muted">
                    {moves.map((m) => <li key={m.item.id}>{m.item.title} → {m.to === today ? "today" : DateTime.fromISO(m.to).toFormat("cccc")}</li>)}
                  </ul>
                  <button type="button" disabled={busy} onClick={() => void apply()} className="glass-tint mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold text-accent-foreground disabled:opacity-60">
                    Move {moves.length === 1 ? "it" : `these ${moves.length}`} <ArrowRight className="size-4" />
                  </button>
                </div>
              ) : (
                <p className="mt-3 rounded-[14px] bg-overlay-hover px-3 py-2.5 text-[13px] text-foreground-muted">Everything here is due that day, so there&apos;s nowhere to move it. Starting a bit of it earlier helps.</p>
              )
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** "Got 20 minutes?" */
function TimeDialog({ open: isOpen, onClose, items, today }: { open: boolean; onClose: () => void; items: WorkItem[]; today: string }) {
  const [mins, setMins] = useState<"10" | "20" | "30" | "45" | "60">("20");
  const result = useMemo(() => fitIn(items, Number(mins), today), [items, mins, today]);
  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>How much time do you have?</DialogTitle>
        <DialogDescription>Docket picks the most pressing things that fit, by due date and how long they take.</DialogDescription>
        <SlidingSegment fill className="mt-3" value={mins} onChange={setMins} options={(["10", "20", "30", "45", "60"] as const).map((m) => ({ value: m, label: `${m}m` }))} />
        {result.picks.length ? (
          <>
            <ul className="mt-3 flex flex-col gap-1.5">{result.picks.map((i) => <ItemRow key={`${i.kind}-${i.id}`} i={i} />)}</ul>
            <p className="mt-2 text-[13px] text-foreground-muted">That&apos;s about {formatMinutes(result.used)}. Tap one to start.</p>
          </>
        ) : result.start ? (
          <>
            <p className="mt-3 text-[14px] text-foreground-muted">Nothing fits whole, so make a start on the most pressing one:</p>
            <ul className="mt-2 flex flex-col gap-1.5"><ItemRow i={result.start} /></ul>
          </>
        ) : (
          <p className="mt-4 flex items-center gap-2 rounded-[14px] bg-overlay-hover px-3 py-3 text-[14px] text-foreground"><CheckCircle2 className="size-4 text-success" /> You&apos;re all caught up. Enjoy the time.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Study planner: short sessions spread before a test, as tasks. */
function StudyDialog({ open: isOpen, onClose, items, today, timezone }: { open: boolean; onClose: () => void; items: WorkItem[]; today: string; timezone: string }) {
  const { tasks, mutate } = useTasks();
  const upcoming = items.filter((i) => i.kind === "assignment" && i.due && i.due > today).sort((a, b) => a.due!.localeCompare(b.due!)).slice(0, 30);
  const [pick, setPick] = useState<string>("");
  const [name, setName] = useState("");
  const [date, setDate] = useState(() => DateTime.fromISO(today).plus({ days: 7 }).toISODate()!);
  const [sessions, setSessions] = useState<"3" | "4" | "5" | "6">("4");
  const [length, setLength] = useState<"20" | "30" | "45">("30");
  const [busy, setBusy] = useState(false);
  const chosen = upcoming.find((i) => i.id === pick);
  const testName = chosen ? chosen.title : name.trim();
  const testDay = chosen ? chosen.due! : date;
  const days = testDay > today ? studyDays(testDay, today, Number(sessions)) : [];

  // Existing plans: sessions grouped by test, with any missed ones.
  const plans = useMemo(() => {
    const by = new Map<string, { title: string; test: string; open: typeof tasks; missed: typeof tasks }>();
    for (const t of tasks) {
      const m = t.description?.match(/docket-study:([^|]+)\|(\d{4}-\d{2}-\d{2})\|(.*)$/m);
      if (!m) continue;
      const key = `${m[1]}|${m[2]}`;
      const p = by.get(key) ?? { title: m[3], test: m[2], open: [], missed: [] };
      if (!t.completed) {
        p.open.push(t);
        const d = t.dueAt ? DateTime.fromISO(t.dueAt).setZone(timezone).toISODate()! : today;
        if (d < today) p.missed.push(t);
      }
      by.set(key, p);
    }
    return [...by.values()].filter((p) => p.test >= today);
  }, [tasks, today, timezone]);

  const at8pm = (d: string) => DateTime.fromISO(d, { zone: timezone }).set({ hour: 20 }).toUTC().toISO()!;

  async function create() {
    if (!testName || !days.length) return;
    setBusy(true);
    try {
      const key = chosen ? chosen.id : `t-${testName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}-${testDay}`;
      for (const [k, d] of days.entries()) {
        await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: `Study for ${testName} (${k + 1} of ${days.length})`, dueAt: at8pm(d), estimateMinutes: Number(length), description: `${STUDY_TAG}${key}|${testDay}|${testName}` }),
        });
      }
      await mutate();
      void globalMutate("/api/plan");
      toast.success(`${days.length} study sessions added before ${DateTime.fromISO(testDay).toFormat("cccc")}`);
      onClose();
    } catch {
      toast.error("Couldn't add the sessions. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function moveMissed(p: (typeof plans)[number]) {
    const taken = p.open.filter((t) => !p.missed.includes(t)).map((t) => DateTime.fromISO(t.dueAt!).setZone(timezone).toISODate()!);
    const to = reshuffle(p.missed.length, p.test, today, taken);
    for (const [k, t] of p.missed.entries()) await fetch(`/api/tasks/${t.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dueAt: at8pm(to[k]) }) });
    await mutate();
    toast.success("Missed sessions moved to the days left");
  }

  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>Study for a test</DialogTitle>
        <DialogDescription>Pick the test and Docket spreads short study sessions over the days before it, a little more often near the end.</DialogDescription>
        {plans.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1.5">
            {plans.map((p) => (
              <li key={`${p.title}${p.test}`} className="flex items-center gap-3 rounded-[14px] bg-overlay-hover px-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-foreground">{p.title}</span>
                  <span className="block text-[12px] text-foreground-muted">{p.open.length} sessions left · test {DateTime.fromISO(p.test).toFormat("ccc LLL d")}{p.missed.length ? ` · ${p.missed.length} missed` : ""}</span>
                </span>
                {p.missed.length > 0 && <button type="button" onClick={() => void moveMissed(p)} className="glass-control h-8 rounded-full px-3 text-[12px] font-semibold text-foreground">Reshuffle</button>}
              </li>
            ))}
          </ul>
        )}
        <label className="mt-4 block text-[13px] font-semibold text-foreground">Which test?</label>
        <select value={pick} onChange={(e) => setPick(e.target.value)} className="glass-field mt-1.5 h-11 w-full rounded-[14px] px-3 text-[15px] text-foreground">
          <option value="">Something else (type it below)</option>
          {upcoming.map((i) => <option key={i.id} value={i.id}>{i.title} · {DateTime.fromISO(i.due!).toFormat("LLL d")}</option>)}
        </select>
        {!chosen && (
          <div className="mt-2 flex gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bio final" className="glass-field h-11 min-w-0 flex-1 rounded-[14px] px-3 text-[16px] text-foreground sm:text-[15px]" />
            <input type="date" value={date} min={DateTime.fromISO(today).plus({ days: 1 }).toISODate()!} onChange={(e) => setDate(e.target.value)} className="glass-field h-11 rounded-[14px] px-3 text-[15px] text-foreground" />
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-foreground">Sessions</p>
            <SlidingSegment fill size="sm" value={sessions} onChange={setSessions} options={(["3", "4", "5", "6"] as const).map((v) => ({ value: v, label: v }))} />
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-foreground">Each</p>
            <SlidingSegment fill size="sm" value={length} onChange={setLength} options={(["20", "30", "45"] as const).map((v) => ({ value: v, label: `${v}m` }))} />
          </div>
        </div>
        {days.length > 0 && testName && (
          <p className="mt-3 flex items-start gap-2 text-[13px] text-foreground-muted">
            <CalendarDays className="mt-0.5 size-4 shrink-0" /> {days.map((d) => DateTime.fromISO(d).toFormat("ccc LLL d")).join(", ")}
          </p>
        )}
        <button type="button" disabled={busy || !testName || !days.length} onClick={() => void create()} className="glass-tint mt-4 flex h-11 w-full items-center justify-center rounded-full text-[15px] font-semibold text-accent-foreground disabled:opacity-50">
          Add {days.length || ""} study sessions
        </button>
      </DialogContent>
    </Dialog>
  );
}

/** Break mode: streaks hold and due-soon pings pause between two dates. */
function BreakDialog({ open: isOpen, onClose, today }: { open: boolean; onClose: () => void; today: string }) {
  const r = useRewards();
  const brk = r.breakNow;
  const [start, setStart] = useState(brk?.start ?? "2026-12-19");
  const [end, setEnd] = useState(brk?.end ?? "2027-01-04");
  const [busy, setBusy] = useState(false);
  async function save(on: boolean) {
    setBusy(true);
    const ok = await r.setBreak(on ? start : null, on ? end : null);
    setBusy(false);
    if (ok) onClose();
  }
  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>Break mode</DialogTitle>
        <DialogDescription>Set your break and Docket goes quiet: your streak holds, quests and League don&apos;t count against you, and due-soon and morning pings pause. The day before school, Today shows what&apos;s due first.</DialogDescription>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="text-[13px] font-semibold text-foreground">From<input type="date" value={start} min={today} onChange={(e) => setStart(e.target.value)} className="glass-field mt-1.5 h-11 w-full rounded-[14px] px-3 text-[15px] font-normal" /></label>
          <label className="text-[13px] font-semibold text-foreground">Back to school<input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className="glass-field mt-1.5 h-11 w-full rounded-[14px] px-3 text-[15px] font-normal" /></label>
        </div>
        <p className="mt-2 text-[12px] text-foreground-muted">Pick the last day of break as &quot;Back to school&quot; if you want that day off too. Up to a month.</p>
        <div className="mt-4 flex gap-2">
          {brk && <button type="button" disabled={busy} onClick={() => void save(false)} className="h-11 flex-1 rounded-full bg-overlay-hover text-[15px] font-semibold text-foreground">Turn off</button>}
          <button type="button" disabled={busy || !start || !end || end < start} onClick={() => void save(true)} className="glass-tint h-11 flex-1 rounded-full text-[15px] font-semibold text-accent-foreground disabled:opacity-50">{brk ? "Save" : "Turn on"}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
