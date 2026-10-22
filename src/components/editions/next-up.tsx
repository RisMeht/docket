"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { DateTime } from "luxon";
import { ArrowRight } from "@/components/icons";
import { useAssignments, useTasks } from "@/lib/hooks";
import { openAssignment, openTask } from "@/lib/open-item";

type Next = { kind: "assignment" | "task"; id: string; title: string; course: string | null; due: number };

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, "0");
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return d > 0 ? `${d}d ${hh}:${mm}` : `${hh}:${mm}:${ss}`;
}

/**
 * A floating pill at the bottom of Today: the next thing due, a live
 * countdown to it, and the shape of the next four weeks (one bar a day,
 * as tall as what's due that day). The ink end opens it.
 */
export function NextUpPill() {
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const minute = Math.floor(now / 60_000);
  const { next, bars } = useMemo(() => {
    const at = minute * 60_000;
    const items: Next[] = [];
    for (const a of assignments) {
      if (!a.dueAt || a.hidden || a.status === "completed" || a.status === "excused" || a.submittedAt) continue;
      items.push({ kind: "assignment", id: a.id, title: a.name, course: a.course.courseCode ?? a.course.name, due: Date.parse(a.dueAt) });
    }
    for (const t of tasks) {
      if (!t.dueAt || t.completed) continue;
      items.push({ kind: "task", id: t.id, title: t.title, course: null, due: Date.parse(t.dueAt) });
    }
    const upcoming = items.filter((i) => i.due > at).sort((a, b) => a.due - b.due);
    const start = DateTime.fromMillis(at, { zone: timezone ?? undefined }).startOf("day");
    const counts = Array.from({ length: 28 }, (_, d) => {
      const from = start.plus({ days: d }).toMillis();
      const to = start.plus({ days: d + 1 }).toMillis();
      return upcoming.filter((i) => i.due >= from && i.due < to).length;
    });
    return { next: upcoming[0] ?? null, bars: counts };
    // Rebuilt each minute, not each second.
  }, [assignments, tasks, timezone, minute]);

  if (!next) return null;
  const max = Math.max(1, ...bars);
  const open = () => (next.kind === "assignment" ? openAssignment(next.id) : openTask(next.id));

  return (
    <motion.div
      initial={{ y: 28, opacity: 0, scale: 0.96 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 320, damping: 30, delay: 0.35 }}
      className="ed-pill pointer-events-auto fixed bottom-[calc(var(--tabbar-clear)+12px)] left-4 z-30 flex h-[62px] w-[calc(100vw-100px)] overflow-hidden rounded-full md:bottom-7 md:left-[calc(50%+134px)] md:h-[72px] md:w-[440px] md:-translate-x-1/2"
    >
      <button onClick={open} className="flex min-w-0 flex-1 items-center gap-4 bg-[#f7845f] pl-5 pr-3 md:pl-6 md:pr-4 text-left text-[#1a0e09]">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[17px] font-bold tabular-nums md:text-[19px] leading-none">
            <span className="ed-pill-live size-2 rounded-full bg-[#1a0e09]" />
            {clock(next.due - now)}
          </span>
          <span className="mt-1.5 block truncate text-[12.5px] font-semibold opacity-80">
            {next.course ? `${next.course} · ` : ""}
            {next.title}
          </span>
        </span>
        <span aria-label="What's due over the next four weeks" className="hidden h-8 shrink-0 items-center gap-[2px] sm:flex">
          {bars.map((n, i) => (
            <motion.span
              key={i}
              initial={{ scaleY: 0.2 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.5 + i * 0.018, type: "spring", stiffness: 300, damping: 22 }}
              className="block w-[2px] origin-center rounded-full bg-[#1a0e09]"
              style={{ height: n ? `${8 + (n / max) * 24}px` : "3px", opacity: i === 0 ? 1 : 0.75 }}
            />
          ))}
        </span>
      </button>
      <button onClick={open} aria-label={`Open ${next.title}`} className="grid w-[62px] shrink-0 md:w-[76px] place-items-center bg-[#161513] text-[#fcfbf8] transition-colors hover:bg-black">
        <ArrowRight className="size-6" weight="bold" />
      </button>
    </motion.div>
  );
}
