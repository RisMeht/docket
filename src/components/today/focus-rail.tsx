"use client";

/*
 * Today's right rail, exactly as on production (3.23, main's today-client):
 * Catch up, today's plan, starred and teacher messages in one glass card,
 * sliding in beside the list from 68rem. Moved here unchanged at Rishaan's
 * ask (2026-12-16) so the simplify branch keeps production's rail.
 */
import { memo, useEffect, useState } from "react";
import type { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Star, Mail } from "@/components/icons";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { CatchUpRow, type CatchUpItem } from "@/components/today/catch-up";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { RowList, Collapse } from "@/components/motion/presence";
import { friendlyCourseName } from "@/lib/course-name";
import { useInboxFeed, feedItemHref, feedKindLabel, markFeedItemOpened } from "@/lib/inbox-feed";
import { formatMinutes } from "@/lib/plan";
import { openUi } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

/** The list and the rail. While the rail slides in or out (320ms), the grid
 * clips sideways so the half-open rail never pokes past the page; settled,
 * nothing is clipped, so the glass keeps its shadow. */
export function TodayCols({ hasSide, children }: { hasSide: boolean; children: React.ReactNode }) {
  const [moving, setMoving] = useState(false);
  const [prevHasSide, setPrevHasSide] = useState(hasSide);
  if (prevHasSide !== hasSide) {
    setPrevHasSide(hasSide);
    setMoving(true);
  }
  useEffect(() => {
    if (!moving) return;
    const t = window.setTimeout(() => setMoving(false), 380);
    return () => window.clearTimeout(t);
  }, [moving]);
  return (
    <div data-moving={moving || undefined} className={cn("today-cols grid grid-cols-1 gap-5 @min-[68rem]/today:items-start", hasSide && "has-rail")}>
      {children}
    </div>
  );
}

export type PlanRow = { kind: "assignment"; item: AssignmentDTO } | { kind: "task"; item: TaskDTO };
export type RailActions = {
  tz: string;
  toggleComplete: (id: string, next: boolean) => void;
  toggleStar: (id: string, next: boolean) => void;
  update: (id: string, patch: Partial<AssignmentDTO>) => void;
  toggleTask: (id: string, next: boolean) => void;
  toggleTaskStar: (id: string, next: boolean) => void;
  deleteTask: (id: string) => void;
  updateTask: (id: string, patch: Partial<TaskDTO>) => void;
};

/** The right rail: Catch up, today's plan, starred and teacher messages.
 * Memoized, so switching tabs in the list doesn't redraw it. */
export const TodayRail = memo(function TodayRail({
  hasSide, sideOthers, showMissing, calmMissing, catchUpLine, catchUpItems, now, onCatchUp, onOpenItem, onDoneItem, onHideItem,
  planRows, planMinutes, showStarred, starredAssignments, starredTasks, starredTotal, newFromTeachers, actions,
}: {
  hasSide: boolean;
  sideOthers: boolean;
  showMissing: boolean;
  calmMissing: number;
  catchUpLine: string;
  catchUpItems: CatchUpItem[];
  now: DateTime;
  onCatchUp: () => void;
  onOpenItem: (item: CatchUpItem) => void;
  onDoneItem: (item: CatchUpItem) => void;
  onHideItem: (item: CatchUpItem) => void;
  planRows: PlanRow[];
  planMinutes: number;
  showStarred: boolean;
  starredAssignments: AssignmentDTO[];
  starredTasks: TaskDTO[];
  newFromTeachers: ReturnType<typeof useInboxFeed>["items"];
  actions: RailActions;
  starredTotal?: number;
}) {
  // The count is every open starred item (it matches More and the Starred
  // page); the rows leave out what Up next is already showing.
  const starredRows = starredAssignments.length + starredTasks.length;
  const starredCount = starredTotal ?? starredRows;
  return (
    <aside className={cn("today-rail order-2 flex min-h-0 flex-col gap-4 @max-[68rem]/today:empty:hidden @min-[68rem]/today:sticky @min-[68rem]/today:top-6 @min-[68rem]/today:max-h-[calc(100dvh-3rem)]", !sideOthers && "@max-[68rem]/today:hidden")}>
      <AnimatePresence initial={false}>
      {hasSide && (
      <motion.div key="side" className="lg-fade flex min-h-0 flex-col" initial={{ "--lg-fade": 0 }} animate={{ "--lg-fade": 1 }} exit={{ "--lg-fade": 0 }} transition={{ duration: 0.32, ease: [0.4, 0, 0.2, 1] }}>
      <div className="glass flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] [&>*+*]:border-t [&>*+*]:border-[var(--hairline)]">
      <AnimatePresence initial={false}>
        {showMissing && (
          <Collapse key="catch-up" group className="flex min-h-0 flex-col overflow-hidden @max-[68rem]/today:hidden">
            <section className="relative flex min-h-0 flex-1 flex-col">
              {/* Missing work is meant to be seen: a tinted header with the
                  count and how late the oldest is, and one button to go
                  through it. */}
              <div className="m-2 mb-1 flex shrink-0 items-center gap-3 rounded-[16px] bg-danger/10 px-3.5 py-3">
                <span className="text-[30px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-danger">{calmMissing}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold leading-tight text-foreground">missing</span>
                  {catchUpLine && <span className="block truncate text-[12px] text-foreground-muted">{catchUpLine}</span>}
                </span>
                <button type="button" onClick={onCatchUp} className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-danger px-3.5 text-[13px] font-semibold text-white transition-[filter] hover:brightness-110">
                  Catch up
                </button>
              </div>
              {/* All of it. The panel never runs off the screen: this list
                  scrolls inside when it's long. */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-1.5">
                <AnimatePresence initial={false}>
                  {catchUpItems.map((item) => (
                    <Collapse key={`${item.kind}:${item.id}`}>
                      <CatchUpEntry item={item} now={now} onOpenItem={onOpenItem} onDoneItem={onDoneItem} onHideItem={onHideItem} />
                    </Collapse>
                  ))}
                </AnimatePresence>
              </div>
            </section>
          </Collapse>
        )}
        {planRows.length > 0 && (
          <Collapse key="plan" group className="flex min-h-0 shrink-[0.2] flex-col overflow-hidden">
            <SidePanel
              tone="accent"
              icon={<Clock className="size-3.5" />}
              title={now.hour >= 15 ? "Tonight's plan" : "Today's plan"}
              count={planRows.length}
              action={{ label: `About ${formatMinutes(planMinutes)} · Edit`, onClick: () => openUi("plan-tonight") }}
            >
              <RowList className="flex min-h-[4.25rem] flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-1">
                {planRows.map((r) => (
                  <Collapse key={`${r.kind}:${r.item.id}`}>
                    {r.kind === "assignment" ? (
                      <AssignmentRow compact glideOnMove={false} assignment={r.item} timezone={actions.tz} onToggleComplete={actions.toggleComplete} onToggleStar={actions.toggleStar} onUpdated={actions.update} />
                    ) : (
                      <TaskRow compact glideOnMove={false} task={r.item} timezone={actions.tz} onToggleComplete={actions.toggleTask} onToggleStar={actions.toggleTaskStar} onDelete={actions.deleteTask} onUpdated={actions.updateTask} />
                    )}
                  </Collapse>
                ))}
              </RowList>
            </SidePanel>
          </Collapse>
        )}

        {showStarred && starredRows > 0 && (
          <Collapse key="starred" group className="flex min-h-0 shrink-[0.2] flex-col overflow-hidden">
            <SidePanel tone="warning" icon={<Star className="size-3.5 fill-current" />} title="Starred" count={starredCount}>
              <RowList className="flex min-h-[4.25rem] flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-1">
                {starredAssignments.slice(0, 5).map((a) => (
                  <Collapse key={a.id}>
                    <AssignmentRow compact glideOnMove={false} assignment={a} timezone={actions.tz} onToggleComplete={actions.toggleComplete} onToggleStar={actions.toggleStar} onUpdated={actions.update} />
                  </Collapse>
                ))}
                {starredTasks.slice(0, 5).map((t) => (
                  <Collapse key={`task:${t.id}`}>
                    <TaskRow compact glideOnMove={false} task={t} timezone={actions.tz} onToggleComplete={actions.toggleTask} onToggleStar={actions.toggleTaskStar} onDelete={actions.deleteTask} onUpdated={actions.updateTask} />
                  </Collapse>
                ))}
              </RowList>
            </SidePanel>
          </Collapse>
        )}

        {newFromTeachers.length > 0 && (
          <Collapse key="teacher-updates" group className="flex min-h-0 shrink-[0.25] flex-col overflow-hidden">
            <SidePanel
              tone="accent"
              icon={<Mail className="size-3.5" />}
              title="From your teachers"
              count={newFromTeachers.length}
              action={{ label: "Inbox", href: "/inbox" }}
            >
              <RowList className="flex min-h-[4.25rem] flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-1">
                {newFromTeachers.slice(0, 3).map((i) => (
                  <Collapse key={i.id}>
                    <Link
                      href={feedItemHref(i, "/today")}
                      scroll={false}
                      onClick={() => markFeedItemOpened(i)}
                      className="flex items-start gap-2.5 rounded-[var(--radius-md)] px-3 py-2.5 transition-colors hover:bg-overlay-hover"
                    >
                      <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-foreground">{i.title}</span>
                        <span className="block truncate text-[12px] text-foreground-muted">
                          {i.kind === "comment" ? `${i.from ?? "Teacher"} commented` : (i.from ?? feedKindLabel(i.kind))}
                          {i.course ? ` · ${friendlyCourseName(i.course.courseCode, i.course.name)}` : ""}
                        </span>
                      </span>
                    </Link>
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

/** A Catch up row that only renders again when its own item changes (the
 * list is rebuilt from scratch on every star or check-off elsewhere). */
const sameCatchUp = (a: CatchUpItem, b: CatchUpItem) =>
  a.id === b.id && a.kind === b.kind && a.title === b.title && a.course === b.course && a.color === b.color && a.needsSubmission === b.needsSubmission && a.how === b.how && +a.due === +b.due;
const CatchUpEntry = memo(
  function CatchUpEntry({ item, now, onOpenItem, onDoneItem, onHideItem }: { item: CatchUpItem; now: DateTime; onOpenItem: (i: CatchUpItem) => void; onDoneItem: (i: CatchUpItem) => void; onHideItem: (i: CatchUpItem) => void }) {
    return <CatchUpRow item={item} now={now} onOpen={() => onOpenItem(item)} onDone={() => onDoneItem(item)} onHide={item.kind === "assignment" ? () => onHideItem(item) : undefined} />;
  },
  (a, b) => sameCatchUp(a.item, b.item) && +a.now === +b.now && a.onOpenItem === b.onOpenItem && a.onDoneItem === b.onDoneItem && a.onHideItem === b.onHideItem
);

const TONES = {
  danger: "var(--danger)",
  warning: "var(--warning)",
  accent: "var(--accent)",
} as const;

function SidePanel({
  tone,
  icon,
  title,
  count,
  action,
  children,
}: {
  tone: keyof typeof TONES;
  icon: React.ReactNode;
  title: string;
  count: number;
  action?: { label: string; onClick?: () => void; href?: string };
  children: React.ReactNode;
}) {
  const color = TONES[tone];
  return (
    <section className="relative flex min-h-0 flex-1 flex-col pb-1">
      <div className="flex shrink-0 items-center gap-2 px-4 pb-1 pt-3.5">
        <span className="flex items-center" style={{ color }}>
          {icon}
        </span>
        <h2 className="text-[14px] font-semibold text-foreground">{title}</h2>
        <span className="text-[13px] font-medium tabular-nums text-foreground-subtle">{count}</span>
        {action &&
          (action.href ? (
            <Link href={action.href} className="ml-auto text-[13px] font-medium text-accent hover:underline">
              {action.label}
            </Link>
          ) : (
            <button type="button" onClick={action.onClick} className="ml-auto text-[13px] font-medium text-accent hover:underline">
              {action.label}
            </button>
          ))}
      </div>
      {children}
    </section>
  );
}
