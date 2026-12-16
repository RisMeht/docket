"use client";

import Link from "next/link";
import { memo, useEffect, useState, type ReactNode } from "react";
import type { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { Mail, Star } from "@/components/icons";
import { CatchUpRow, type CatchUpItem } from "@/components/today/catch-up";
import type { Update } from "@/components/today/needs-you";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { Collapse, RowList } from "@/components/motion/presence";
import { cn } from "@/lib/utils";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

/*
 * Today's right rail on wide screens: Missing, Starred and From your
 * teachers, in the look of production's Today side panel (3.23, Rishaan's
 * pick 2026-12-16): one glass card, sections split by a hairline, Missing
 * with a tinted count and Catch up, Starred as real rows you can check off.
 * It slides in beside the list when there's something in it and away when
 * there isn't (today-cols in globals.css); sections and rows close their own
 * gap as they leave (Collapse). Narrow screens get the same counts as chips
 * in the greeting instead (needs-you.tsx).
 */

export type RailActions = {
  tz: string;
  completeAssignment: (id: string, next: boolean) => void;
  toggleStar: (id: string, next: boolean) => void;
  update: (id: string, patch: Partial<AssignmentDTO>) => void;
  completeTask: (id: string, next: boolean) => void;
  toggleTaskStar: (id: string, next: boolean) => void;
  deleteTask: (id: string) => void;
  updateTask: (id: string, patch: Partial<TaskDTO>) => void;
};

/** The list and the rail. While the rail slides in or out (280ms), the grid
 * clips sideways so the half-open rail never pokes past the page; settled,
 * nothing is clipped, so the glass keeps its shadow. */
export function TodayCols({ hasSide, children }: { hasSide: boolean; children: ReactNode }) {
  const [moving, setMoving] = useState(false);
  const [prevHasSide, setPrevHasSide] = useState(hasSide);
  if (prevHasSide !== hasSide) {
    setPrevHasSide(hasSide);
    setMoving(true);
  }
  useEffect(() => {
    if (!moving) return;
    const t = window.setTimeout(() => setMoving(false), 340);
    return () => window.clearTimeout(t);
  }, [moving]);
  return (
    <div data-moving={moving || undefined} className={cn("today-cols mt-4 grid grid-cols-1 gap-5 @min-[68rem]/today:items-start", hasSide && "has-rail")}>
      {children}
    </div>
  );
}

const TONES = { danger: "var(--danger)", warning: "var(--warning)", accent: "var(--accent)" } as const;

function SidePanel({ tone, icon, title, count, action, children }: { tone: keyof typeof TONES; icon: ReactNode; title: string; count: number; action?: { label: string; href: string }; children: ReactNode }) {
  return (
    <section className="relative flex min-h-0 flex-1 flex-col pb-1">
      <div className="flex shrink-0 items-center gap-2 px-4 pb-1 pt-3.5">
        <span className="flex items-center" style={{ color: TONES[tone] }}>{icon}</span>
        <h2 className="text-[14px] font-semibold text-foreground">{title}</h2>
        <span className="text-[13px] font-medium tabular-nums text-foreground-subtle">{count}</span>
        {action && <Link href={action.href} className="ml-auto text-[13px] font-medium text-accent hover:underline">{action.label}</Link>}
      </div>
      {children}
    </section>
  );
}

const ROWS = 5;

export const FocusRail = memo(function FocusRail({
  hasSide, missing, catchUpLine, catchUpItems, now, onCatchUp, onOpenItem, onDoneItem, onHideItem, starredAssignments, starredTasks, updates, actions,
}: {
  hasSide: boolean;
  missing: number;
  catchUpLine: string;
  catchUpItems: CatchUpItem[];
  now: DateTime;
  onCatchUp: () => void;
  onOpenItem: (item: CatchUpItem) => void;
  onDoneItem: (item: CatchUpItem) => void;
  onHideItem: (item: CatchUpItem) => void;
  starredAssignments: AssignmentDTO[];
  starredTasks: TaskDTO[];
  updates: Update[];
  actions: RailActions;
}) {
  const starCount = starredAssignments.length + starredTasks.length;
  return (
    <aside aria-label="Needs you" className="today-rail order-2 hidden min-h-0 flex-col @min-[68rem]/today:sticky @min-[68rem]/today:top-6 @min-[68rem]/today:flex @min-[68rem]/today:max-h-[calc(100dvh-3rem)]">
      <AnimatePresence initial={false}>
        {hasSide && (
          <motion.div key="side" className="lg-fade flex min-h-0 flex-col" initial={{ "--lg-fade": 0 }} animate={{ "--lg-fade": 1 }} exit={{ "--lg-fade": 0 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
            <div className="glass flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] [&>*+*]:border-t [&>*+*]:border-[var(--hairline)]">
              <AnimatePresence initial={false}>
                {missing > 0 && (
                  <Collapse key="missing" group className="flex min-h-0 flex-col overflow-hidden">
                    <section className="relative flex min-h-0 flex-1 flex-col">
                      {/* Missing work is meant to be seen: a tinted header with
                          the count and how late the oldest is, and one button
                          to go through it. */}
                      <div className="m-2 mb-1 flex shrink-0 items-center gap-3 rounded-[16px] bg-danger/10 px-3.5 py-3">
                        <span className="text-[30px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-danger">{missing}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-semibold leading-tight text-foreground">missing</span>
                          {catchUpLine && <span className="block truncate text-[12px] text-foreground-muted">{catchUpLine}</span>}
                        </span>
                        <button type="button" onClick={onCatchUp} className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-danger px-3.5 text-[13px] font-semibold text-white transition-[filter,scale] hover:brightness-110 active:scale-[0.97]">
                          Catch up
                        </button>
                      </div>
                      {/* All of it; the list scrolls inside when it's long. */}
                      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-1.5">
                        <AnimatePresence initial={false}>
                          {catchUpItems.map((item) => (
                            <Collapse key={`${item.kind}:${item.id}`}>
                              <CatchUpRow item={item} now={now} onOpen={() => onOpenItem(item)} onDone={() => onDoneItem(item)} onHide={item.kind === "assignment" ? () => onHideItem(item) : undefined} />
                            </Collapse>
                          ))}
                        </AnimatePresence>
                      </div>
                    </section>
                  </Collapse>
                )}

                {starCount > 0 && (
                  <Collapse key="starred" group className="flex min-h-0 shrink-[0.2] flex-col overflow-hidden">
                    <SidePanel tone="warning" icon={<Star className="size-3.5 fill-current" />} title="Starred" count={starCount} action={starCount > ROWS ? { label: "See all", href: "/starred" } : undefined}>
                      <RowList className="flex min-h-[4.25rem] flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-1">
                        {starredAssignments.slice(0, ROWS).map((a) => (
                          <Collapse key={a.id}>
                            <AssignmentRow compact glideOnMove={false} assignment={a} timezone={actions.tz} onToggleComplete={actions.completeAssignment} onToggleStar={actions.toggleStar} onUpdated={actions.update} />
                          </Collapse>
                        ))}
                        {starredTasks.slice(0, ROWS).map((t) => (
                          <Collapse key={`task:${t.id}`}>
                            <TaskRow compact glideOnMove={false} task={t} timezone={actions.tz} onToggleComplete={actions.completeTask} onToggleStar={actions.toggleTaskStar} onDelete={actions.deleteTask} onUpdated={actions.updateTask} />
                          </Collapse>
                        ))}
                      </RowList>
                    </SidePanel>
                  </Collapse>
                )}

                {updates.length > 0 && (
                  <Collapse key="teachers" group className="flex min-h-0 shrink-[0.25] flex-col overflow-hidden">
                    <SidePanel tone="accent" icon={<Mail className="size-3.5" />} title="From your teachers" count={updates.length} action={{ label: "Inbox", href: "/inbox" }}>
                      <RowList className="flex min-h-[4.25rem] flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-1">
                        {updates.slice(0, ROWS).map((u) => (
                          <Collapse key={u.key}>
                            <button type="button" onClick={u.go} className="flex w-full items-start gap-2.5 rounded-[var(--radius-md)] px-3 py-2.5 text-left transition-colors hover:bg-overlay-hover">
                              <span className={cn("mt-[7px] size-1.5 shrink-0 rounded-full", u.icon === "grade" ? "bg-success" : "bg-accent")} />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[14px] font-semibold text-foreground">{u.title}</span>
                                <span className="block truncate text-[12px] text-foreground-muted">{u.detail}</span>
                              </span>
                            </button>
                          </Collapse>
                        ))}
                      </RowList>
                    </SidePanel>
                  </Collapse>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
});
