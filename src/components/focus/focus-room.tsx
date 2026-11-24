"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { Check, FileText, Pause, Play, RotateCcw, X } from "@/components/icons";
import { useAssignmentActions, useAssignments, useTasks } from "@/lib/hooks";
import { openAssignment, openTask } from "@/lib/open-item";
import { playRewardSound } from "@/lib/rewards/sounds";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useUiEvent } from "@/lib/ui-bus";

/*
 * Focus mode: one thing on screen, a timer, calm sound, and the two
 * buttons you need (the instructions, and "done"). Like Structured or
 * Forest, for Canvas work. Opened from Up next, the assignment window and
 * search. Sounds are made in the browser (no files): rain, brown noise or
 * a fireplace. Esc or the X leaves; nothing is lost.
 */
type Target = { kind: "assignment" | "task"; id: string };
const EVENT = "docket:focus-room";
export function openFocusRoom(kind: Target["kind"], id: string) {
  window.dispatchEvent(new CustomEvent<Target>(EVENT, { detail: { kind, id } }));
}

const LENGTHS = [15, 25, 45, 60] as const;
type Sound = "off" | "rain" | "brown" | "fire";

/** A looping ambience from shaped noise. Returns a stop function. */
function startAmbience(kind: Exclude<Sound, "off">): () => void {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return () => {};
  const c = new AC();
  const len = c.sampleRate * 4;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === "brown" || kind === "fire") {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    } else d[i] = w * 0.5;
    // A fireplace crackles now and then.
    if (kind === "fire" && Math.random() < 0.00012) for (let k = 0; k < 220 && i + k < len; k++) d[i + k] += (Math.random() * 2 - 1) * (1 - k / 220) * 0.9;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = kind === "rain" ? "highpass" : "lowpass";
  f.frequency.value = kind === "rain" ? 900 : kind === "fire" ? 1400 : 500;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(kind === "rain" ? 0.12 : 0.22, c.currentTime + 1.2);
  src.connect(f).connect(g).connect(c.destination);
  src.start();
  return () => {
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.4);
    setTimeout(() => void c.close(), 500);
  };
}

export function FocusRoom() {
  const [target, setTarget] = useState<Target | null>(null);
  const { assignments } = useAssignments();
  const { tasks } = useTasks();
  // "Focus" from search: the soonest thing still to do.
  useUiEvent("focus", () => {
    const now = Date.now();
    const next = [
      ...assignments.filter((a) => a.dueAt && !a.hidden && a.status !== "completed" && a.status !== "excused" && Date.parse(a.dueAt) > now).map((a) => ({ kind: "assignment" as const, id: a.id, due: Date.parse(a.dueAt!) })),
      ...tasks.filter((t) => t.dueAt && !t.completed && Date.parse(t.dueAt) > now).map((t) => ({ kind: "task" as const, id: t.id, due: Date.parse(t.dueAt!) })),
    ].sort((x, y) => x.due - y.due)[0];
    if (next) setTarget({ kind: next.kind, id: next.id });
    else toast("Nothing due coming up. Enjoy the free time.");
  });
  useEffect(() => {
    const on = (e: Event) => setTarget((e as CustomEvent<Target>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(<AnimatePresence>{target && <Room key={`${target.kind}:${target.id}`} target={target} onClose={() => setTarget(null)} />}</AnimatePresence>, document.body);
}

function Room({ target, onClose }: { target: Target; onClose: () => void }) {
  const { assignments } = useAssignments();
  const { tasks } = useTasks();
  const { toggleComplete } = useAssignmentActions();
  const a = target.kind === "assignment" ? assignments.find((x) => x.id === target.id) : null;
  const t = target.kind === "task" ? tasks.find((x) => x.id === target.id) : null;
  const title = a?.name ?? t?.title ?? "Focus";
  const course = a?.course?.courseCode ?? a?.course?.name ?? null;
  const color = a?.course?.color ?? "var(--accent)";
  const dueAt = a?.dueAt ?? t?.dueAt ?? null;

  const [mins, setMins] = useState<(typeof LENGTHS)[number]>(25);
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(true);
  const [onBreak, setOnBreak] = useState(false);
  const [sound, setSound] = useState<Sound>(() => {
    try {
      return (localStorage.getItem("docket-focus-sound") as Sound) || "off";
    } catch {
      return "off";
    }
  });
  const worked = useRef(0);

  // The clock.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      if (!onBreak) worked.current += 1;
      setLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [running, onBreak]);
  // Time's up: a chime, then a break (or back to work after one).
  useEffect(() => {
    if (left > 0) return;
    playRewardSound("sound-chime");
    if (!onBreak) toast.success("Nice focus. Take a 5 minute break.");
    const next = !onBreak;
    queueMicrotask(() => {
      setOnBreak(next);
      setLeft(next ? 5 * 60 : mins * 60);
    });
  }, [left, onBreak, mins]);

  // The ambience.
  useEffect(() => {
    try {
      localStorage.setItem("docket-focus-sound", sound);
    } catch {}
    if (sound === "off" || !running) return;
    return startAmbience(sound);
  }, [sound, running]);

  const leave = useCallback(async () => {
    // Tasks keep a tally of focused minutes.
    const m = Math.floor(worked.current / 60);
    if (target.kind === "task" && m > 0) {
      await fetch(`/api/tasks/${target.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ addFocusMinutes: m }) }).catch(() => {});
      void globalMutate("/api/tasks");
    }
    onClose();
  }, [onClose, target]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") void leave();
      if (e.key === " " && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        setRunning((r) => !r);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [leave]);

  async function done() {
    if (target.kind === "assignment") await toggleComplete(target.id, true);
    else {
      await fetch(`/api/tasks/${target.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ completed: true }) });
      void globalMutate("/api/tasks");
    }
    toast.success("Done. That's one off the list.");
    void leave();
  }
  function setLength(m: (typeof LENGTHS)[number]) {
    setMins(m);
    setOnBreak(false);
    setLeft(m * 60);
  }

  const total = (onBreak ? 5 : mins) * 60;
  const pct = 1 - left / total;
  const R = 118, C = 2 * Math.PI * R;
  const mm = String(Math.floor(left / 60)).padStart(2, "0"), ss = String(left % 60).padStart(2, "0");

  return (
    <motion.div className="fixed inset-0 z-[90] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: CALM_EASE }} role="dialog" aria-modal aria-label={`Focus: ${title}`}>
      <div className="focus-veil absolute inset-0" onClick={() => void leave()} />
      <motion.div className="glass focus-card relative w-full max-w-[460px] rounded-[32px] p-6 text-center sm:p-8" initial={{ y: 16, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 8, opacity: 0 }} transition={{ duration: 0.35, ease: CALM_EASE }}>
        <button type="button" onClick={() => void leave()} aria-label="Leave focus mode" className="hover-surface absolute right-4 top-4 grid size-9 place-items-center rounded-full text-foreground-muted hover:text-foreground"><X className="size-5" /></button>
        <p className="flex items-center justify-center gap-2 text-[13px] font-medium text-foreground-muted">
          {course && <><span className="size-2 rounded-full" style={{ background: color }} />{course} · </>}
          {onBreak ? "Break time" : "Focus"}
          {dueAt && <> · due {DateTime.fromISO(dueAt).toRelative()}</>}
        </p>
        <h2 className="mx-auto mt-1.5 max-w-[24ch] text-balance text-[22px] font-semibold leading-snug tracking-[-0.02em] text-foreground [overflow-wrap:anywhere]">{onBreak ? "Stretch, drink some water" : title}</h2>

        <div className="relative mx-auto mt-5 size-[260px]">
          <svg viewBox="0 0 260 260" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="130" cy="130" r={R} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth="10" />
            <circle cx="130" cy="130" r={R} fill="none" stroke={onBreak ? "var(--success)" : color} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} style={{ transition: "stroke-dashoffset 1s linear" }} />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div>
              <p className="text-[56px] font-semibold leading-none tabular-nums tracking-[-0.04em] text-foreground">{mm}:{ss}</p>
              <p className="mt-2 text-[13px] text-foreground-muted">{running ? (onBreak ? "on break" : "focusing") : "paused"}</p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2">
          <button type="button" onClick={() => setLength(mins)} aria-label="Start over" className="glass-control grid size-11 place-items-center rounded-full text-foreground-muted hover:text-foreground"><RotateCcw className="size-5" /></button>
          <button type="button" onClick={() => setRunning((r) => !r)} aria-label={running ? "Pause" : "Resume"} className="glass-tint grid size-14 place-items-center rounded-full text-accent-foreground">{running ? <Pause className="size-6" /> : <Play className="size-6" />}</button>
          <button type="button" onClick={() => void done()} aria-label="Mark it done" className="glass-control grid size-11 place-items-center rounded-full text-success"><Check className="size-5" weight="bold" /></button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
          {LENGTHS.map((m) => (
            <button key={m} type="button" onClick={() => setLength(m)} className={cn("h-8 rounded-full px-3 text-[13px] font-semibold", mins === m && !onBreak ? "bg-accent-soft text-accent" : "text-foreground-muted hover:bg-overlay-hover")}>{m} min</button>
          ))}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
          {(["off", "rain", "brown", "fire"] as const).map((s) => (
            <button key={s} type="button" onClick={() => setSound(s)} className={cn("h-8 rounded-full px-3 text-[13px] font-semibold", sound === s ? "bg-accent-soft text-accent" : "text-foreground-muted hover:bg-overlay-hover")}>{s === "off" ? "Silence" : s === "rain" ? "Rain" : s === "brown" ? "Brown noise" : "Fireplace"}</button>
          ))}
        </div>

        <button type="button" onClick={() => { void leave(); (target.kind === "assignment" ? openAssignment : openTask)(target.id); }} className="mx-auto mt-5 flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
          <FileText className="size-4" /> {target.kind === "assignment" ? "Open the instructions" : "Open the task"}
        </button>
        <p className="mt-1 text-[12px] text-foreground-subtle">Space pauses · Esc leaves</p>
      </motion.div>
    </motion.div>
  );
}
