"use client";

import { useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, CalendarClock, ChevronDown, GraduationCap, ListPlus, RefreshCw, Check } from "@/components/icons";
import { Collapse } from "@/components/motion/presence";
import { fetcher } from "@/lib/types";
import { CHANGE_LABEL, type ChangeKind } from "@/lib/canvas/changes";
import { openAssignment } from "@/lib/open-item";
import { cn } from "@/lib/utils";

type Change = { id: string; kind: ChangeKind; assignmentId: string; title: string; body: string | null; at: string };

const ICON: Record<ChangeKind, typeof Check> = { grade: GraduationCap, regrade: RefreshCw, new: ListPlus, due: CalendarClock, excused: Check, missing: AlertTriangle };
const TINT: Record<ChangeKind, string> = { grade: "text-success", regrade: "text-accent", new: "text-accent", due: "text-warning", excused: "text-success", missing: "text-danger" };
const ORDER: ChangeKind[] = ["missing", "due", "new", "grade", "regrade", "excused"];

/** "What changed on Canvas": one calm line, open it for the list. */
export function CanvasChanges() {
  const { data } = useSWR<{ changes: Change[] }>("/api/canvas/changes", fetcher, { revalidateOnFocus: false, dedupingInterval: 120_000 });
  const [open, setOpen] = useState(false);
  const changes = data?.changes ?? [];
  if (!changes.length) return null;
  const counts = ORDER.map((k) => ({ k, n: changes.filter((c) => c.kind === k).length })).filter((x) => x.n);
  return (
    <section className="glass mb-4 overflow-hidden rounded-[var(--radius-xl)]">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="hover-surface flex w-full items-center gap-3 px-4 py-3.5 text-left sm:px-5">
        <RefreshCw className="size-5 shrink-0 text-accent" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-foreground">What changed on Canvas</span>
          <span className="block truncate text-[13px] text-foreground-muted">
            Last two weeks: {counts.map(({ k, n }) => `${n} ${CHANGE_LABEL[k][n === 1 ? 0 : 1]}`).join(" · ")}
          </span>
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-foreground-subtle transition-transform duration-300", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <Collapse key="list">
            <ul className="flex flex-col border-t border-[var(--hairline)] p-1.5">
              {changes.slice(0, 30).map((c) => {
                const Icon = ICON[c.kind];
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => openAssignment(c.assignmentId)} className="hover-surface flex w-full items-start gap-3 rounded-[14px] px-3 py-2.5 text-left">
                      <Icon className={cn("mt-0.5 size-4 shrink-0", TINT[c.kind])} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold text-foreground">{c.title}</span>
                        {c.body && <span className="block text-[13px] text-foreground-muted">{c.body}</span>}
                      </span>
                      <span className="shrink-0 text-[12px] text-foreground-subtle">{DateTime.fromISO(c.at).toRelative({ style: "short" })}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Collapse>
        )}
      </AnimatePresence>
    </section>
  );
}
