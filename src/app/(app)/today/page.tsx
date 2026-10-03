"use client";

import { AnimatedNumber } from "@/components/motion/animated-number";
import { PageHeading } from "@/components/page-heading";
import { cn } from "@/lib/utils";
import { PushPrompt } from "@/components/push/push-controls";
import { InstallPrompt } from "@/components/install-prompt";
import { CanvasHealthAlert } from "@/components/canvas-health-alert";
import Link from "next/link";
import { useInboxFeed } from "@/lib/inbox-feed";
import { useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, SlidersHorizontal, Star, Mail, CalendarClock, CheckCircle2 } from "lucide-react";
import { DateTime } from "luxon";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { priorityRank } from "@/components/priority-flag";
import { RowList, ExitGroup, GroupList, FadeSwap, Collapse } from "@/components/motion/presence";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PlanTomorrowTrigger } from "@/components/plan-tomorrow/plan-tomorrow-dialog";
import { CustomizeDashboardDialog } from "@/components/dashboard/customize-dialog";
import { useAssignmentActions, useTasks, useMe } from "@/lib/hooks";
import { countDueThisWeek, countDoneThisWeek, countMissing, isMissingLike, todoWindow } from "@/lib/counts";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";
import type { AssignmentStatus } from "@/lib/status";

const WINDOW_DAYS = 7;

const STATUS_RANK: Partial<Record<AssignmentStatus, number>> = {
  missing: 0,
  overdue: 1,
  due_today: 2,
  upcoming: 3,
  no_due_date: 4,
};

type Row = { kind: "assignment"; item: AssignmentDTO } | { kind: "task"; item: TaskDTO };

function rowKey(r: Row) {
  return `${r.kind}:${r.item.id}`;
}

export default function TodayPage() {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const { items: inboxFeed } = useInboxFeed();
  const newFromTeachers = inboxFeed.filter((i) => i.unread);
  const { tasks, mutate: mutateTasks } = useTasks();
  const { data: me } = useMe();
  const [tab, setTab] = useState("todo");
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [widgets] = useDashboardWidgets();

  const tz = timezone ?? "America/New_York";
  const now = DateTime.now().setZone(tz);
  const greeting = now.hour < 12 ? "Good morning" : now.hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = me?.user?.name?.split(" ")[0];
  const windowEnd = now.startOf("day").plus({ days: WINDOW_DAYS });

  // Missing tab keeps hidden items visible (grayed out, per AssignmentRow) so
  // they can still be found and unhidden — only the alert banner and the
  // notification count (topbar) should stop surfacing them.
  const missingAll = useMemo(() => assignments.filter(isMissingLike), [assignments]);
  const missingAlerts = useMemo(() => missingAll.filter((a) => !a.hidden), [missingAll]);

  const starredAssignments = useMemo(() => assignments.filter((a) => a.starred), [assignments]);
  const starredTasks = useMemo(() => tasks.filter((t) => t.starred), [tasks]);
  const starredCount = starredAssignments.length + starredTasks.length;

  const dueThisWeekCount = useMemo(() => countDueThisWeek(assignments, tasks, tz), [assignments, tasks, tz]);
  const completedThisWeekCount = useMemo(() => countDoneThisWeek(assignments, tasks, tz), [assignments, tasks, tz]);
  const missingCount = useMemo(() => countMissing(assignments), [assignments]);
  const { start: windowStart } = todoWindow(tz);

  const isActive = (a: AssignmentDTO) => a.status !== "completed" && a.status !== "excused";
  const isTaskActive = (t: TaskDTO) => !t.completed;

  // "To-do": next 7 days, forward only, grouped by day + an Anytime bucket
  // for undated items.
  const inWindow = (iso: string) => {
    const d = DateTime.fromISO(iso, { zone: "utc" }).setZone(tz);
    return d >= windowStart && d < windowEnd;
  };
  // Rows play their own finish animation before the data changes, so the
  // lists can filter immediately — no grace period needed.
  const todoAssignments = assignments.filter((a) => isActive(a) && !isMissingLike(a) && (a.dueAt ? inWindow(a.dueAt) : true));
  const todoTasks = tasks.filter((t) => isTaskActive(t) && (t.dueAt ? inWindow(t.dueAt) : true));

  const days = useMemo(() => {
    const list: { key: string; dt: DateTime; assignments: AssignmentDTO[]; tasks: TaskDTO[] }[] = [];
    for (let i = 0; i < WINDOW_DAYS; i++) {
      const dt = now.startOf("day").plus({ days: i });
      list.push({
        key: dt.toISODate() ?? String(i),
        dt,
        assignments: todoAssignments
          .filter((a) => a.dueAt && DateTime.fromISO(a.dueAt, { zone: "utc" }).setZone(tz).hasSame(dt, "day"))
          .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority)),
        tasks: todoTasks
          .filter((t) => t.dueAt && DateTime.fromISO(t.dueAt).setZone(tz).hasSame(dt, "day"))
          .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority)),
      });
    }
    return list;
  }, [todoAssignments, todoTasks, tz, now]);

  const anytimeAssignments = todoAssignments
    .filter((a) => !a.dueAt)
    .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority));
  const anytimeTasks = todoTasks
    .filter((t) => !t.dueAt)
    .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority));
  const totalTodo = todoAssignments.length + todoTasks.length;

  // "All": everything active, no date ceiling at all.
  const allAssignments = useMemo(() => assignments.filter(isActive), [assignments]);
  const allTasks = useMemo(() => tasks.filter(isTaskActive), [tasks]);
  const allRows: Row[] = useMemo(() => {
    const rows: Row[] = [
      ...allAssignments.map((item): Row => ({ kind: "assignment", item })),
      ...allTasks.map((item): Row => ({ kind: "task", item })),
    ];
    rows.sort((ra, rb) => {
      const rankA = ra.kind === "assignment" ? (STATUS_RANK[ra.item.status] ?? 5) : 3.5;
      const rankB = rb.kind === "assignment" ? (STATUS_RANK[rb.item.status] ?? 5) : 3.5;
      if (rankA !== rankB) return rankA - rankB;
      const priA = priorityRank(ra.item.priority);
      const priB = priorityRank(rb.item.priority);
      if (priA !== priB) return priA - priB;
      const dateA = ra.item.dueAt ?? "9999";
      const dateB = rb.item.dueAt ?? "9999";
      return dateA.localeCompare(dateB);
    });
    return rows;
  }, [allAssignments, allTasks]);

  // "Completed": most recently finished first.
  const completedAssignments = assignments.filter((a) => a.status === "completed");
  const completedTasks = tasks.filter((t) => t.completed);
  const completedRows: Row[] = useMemo(() => {
    const rows: Row[] = [
      ...completedAssignments.map((item): Row => ({ kind: "assignment", item })),
      ...completedTasks.map((item): Row => ({ kind: "task", item })),
    ];
    rows.sort((ra, rb) => {
      const dateA = (ra.kind === "assignment" ? ra.item.completedAt ?? ra.item.submittedAt : ra.item.completedAt) ?? "";
      const dateB = (rb.kind === "assignment" ? rb.item.completedAt ?? rb.item.submittedAt : rb.item.completedAt) ?? "";
      return dateB.localeCompare(dateA);
    });
    return rows;
  }, [completedAssignments, completedTasks]);

  async function toggleTask(id: string, completed: boolean) {
    function computeUpdated(current: { tasks: TaskDTO[] } | undefined) {
      if (!current) return { tasks: [] };
      // Mirrors the server: marking something done clears its flag/star
      // immediately instead of waiting on revalidation to catch up.
      const clears = completed ? { priority: null, starred: false } : {};
      return { tasks: current.tasks.map((t) => (t.id === id ? { ...t, completed, ...clears } : t)) };
    }
    await mutateTasks(
      async (current) => {
        await fetch(`/api/tasks/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed }),
        });
        return computeUpdated(current);
      },
      { optimisticData: computeUpdated, rollbackOnError: true, revalidate: true }
    );
  }
  async function toggleTaskStar(id: string, starred: boolean) {
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ starred }),
    });
    mutateTasks();
  }
  async function deleteTask(id: string) {
    // Optimistic, so the row starts leaving the instant you click.
    await mutateTasks(
      async (current) => {
        await fetch(`/api/tasks/${id}`, { method: "DELETE" });
        return current ? { tasks: current.tasks.filter((t) => t.id !== id) } : current;
      },
      { optimisticData: (current) => (current ? { tasks: current.tasks.filter((t) => t.id !== id) } : { tasks: [] }), rollbackOnError: true, revalidate: true }
    );
  }
  async function updateTask(id: string, patch: Partial<TaskDTO>) {
    function computeUpdated(current: { tasks: TaskDTO[] } | undefined) {
      return current ? { tasks: current.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) } : { tasks: [] };
    }
    await mutateTasks(
      async (current) => {
        await fetch(`/api/tasks/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        return computeUpdated(current);
      },
      { optimisticData: computeUpdated, rollbackOnError: true, revalidate: true }
    );
  }

  function renderRow(r: Row) {
    return r.kind === "assignment" ? (
      <AssignmentRow
            leavesOnToggle
        key={rowKey(r)}
        assignment={r.item}
        timezone={tz}
        onToggleComplete={toggleComplete}
        onToggleStar={toggleStar}
        onUpdated={(id, patch) => update(id, patch)}
      />
    ) : (
      <TaskRow
            leavesOnToggle
        key={rowKey(r)}
        task={r.item}
        timezone={tz}
        onToggleComplete={toggleTask}
        onToggleStar={toggleTaskStar}
        onDelete={deleteTask}
        onUpdated={updateTask}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 pt-6 md:px-8 md:pt-9">
        <div className="h-3 w-40 animate-pulse rounded-full bg-overlay-hover" />
        <div className="mt-3 h-9 w-80 max-w-full animate-pulse rounded-full bg-overlay-hover" />
      </div>
    );
  }

  const showStats = widgets.stats && (dueThisWeekCount > 0 || missingCount > 0 || completedThisWeekCount > 0);
  const missingPreview = missingAlerts.slice(0, 5);
  const hasSide = (widgets.missingAlerts && missingAlerts.length > 0) || (widgets.starred && starredCount > 0) || newFromTeachers.length > 0;

  return (
    <div className={cn("mx-auto w-full px-4 pb-10 pt-6 transition-[max-width] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] md:px-8 md:pt-8", hasSide ? "max-w-6xl" : "max-w-3xl")}>
      <PageHeading
        eyebrow={now.toFormat("cccc, LLLL d")}
        title={
          <>
            {greeting}
            {firstName ? `, ${firstName}` : ""}
          </>
        }
        subtitle={
          showStats ? (
            <div className="mt-1.5 flex flex-wrap gap-2">
              <StatTile value={dueThisWeekCount} label="due this week" tone="var(--accent)" icon={<CalendarClock className="size-4" />} onClick={() => setTab("todo")} />
              <StatTile value={missingCount} label="missing" tone={missingCount > 0 ? "var(--danger)" : "var(--foreground-subtle)"} icon={<AlertTriangle className="size-4" />} onClick={() => setTab("missing")} />
              <StatTile value={completedThisWeekCount} label="done this week" tone="var(--success)" icon={<CheckCircle2 className="size-4" />} onClick={() => setTab("completed")} />
            </div>
          ) : undefined
        }
        actions={
          <>
            <PlanTomorrowTrigger />
            <button
              onClick={() => setCustomizeOpen(true)}
              aria-label="Customize Today"
              title="Customize"
              className="glass-control flex size-9 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground"
            >
              <SlidersHorizontal className="size-4" />
            </button>
          </>
        }
      />

      <CustomizeDashboardDialog open={customizeOpen} onOpenChange={setCustomizeOpen} />

      <div className="mt-5 flex flex-col gap-4 empty:hidden">
        <CanvasHealthAlert />
        <InstallPrompt />
        <PushPrompt />
      </div>

      {/* The side column only exists when it has something to show; with
          nothing starred, missing or new, the week takes a centered column. */}
      <div className={cn("mt-6 grid grid-cols-1 gap-8 lg:items-start", hasSide && "lg:grid-cols-[minmax(0,1fr)_330px]")}>
        {/* Side column: what needs you, at a glance. Above the list on
            phones, beside it on wide screens. */}
        <aside className={cn("flex flex-col gap-5 lg:sticky lg:top-6 lg:order-2", !hasSide && "hidden")}>
          <AnimatePresence initial={false}>
            {widgets.missingAlerts && missingAlerts.length > 0 && (
              <Collapse key="missing-alerts" group>
                <SidePanel
                  tone="danger"
                  icon={<AlertTriangle className="size-3.5" />}
                  title="Needs attention"
                  count={missingAlerts.length}
                  action={missingAlerts.length > missingPreview.length ? { label: "See all", onClick: () => setTab("missing") } : undefined}
                >
                  <RowList className="flex flex-col gap-0.5 p-1">
                    {missingPreview.map((a) => (
                      <AssignmentRow
                        leavesOnToggle
                        compact
                        key={a.id}
                        assignment={a}
                        timezone={tz}
                        onToggleComplete={toggleComplete}
                        onToggleStar={toggleStar}
                        onUpdated={(id, patch) => update(id, patch)}
                      />
                    ))}
                  </RowList>
                </SidePanel>
              </Collapse>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {widgets.starred && starredCount > 0 && (
              <Collapse key="starred" group>
                <SidePanel tone="warning" icon={<Star className="size-3.5 fill-current" />} title="Starred" count={starredCount}>
                  <RowList className="flex flex-col gap-0.5 p-1">
                    {starredAssignments.slice(0, 5).map((a) => (
                      <AssignmentRow
                        leavesOnToggle
                        compact
                        key={a.id}
                        assignment={a}
                        timezone={tz}
                        onToggleComplete={toggleComplete}
                        onToggleStar={toggleStar}
                        onUpdated={(id, patch) => update(id, patch)}
                      />
                    ))}
                    {starredTasks.slice(0, 5).map((t) => (
                      <TaskRow
                        leavesOnToggle
                        key={t.id}
                        task={t}
                        timezone={tz}
                        onToggleComplete={toggleTask}
                        onToggleStar={toggleTaskStar}
                        onDelete={deleteTask}
                        onUpdated={updateTask}
                      />
                    ))}
                  </RowList>
                </SidePanel>
              </Collapse>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {newFromTeachers.length > 0 && (
              <Collapse key="teacher-updates">
                <SidePanel
                  tone="accent"
                  icon={<Mail className="size-3.5" />}
                  title="From your teachers"
                  count={newFromTeachers.length}
                  action={{ label: "Inbox", href: "/inbox" }}
                >
                  <RowList className="flex flex-col gap-0.5 p-1">
                    {newFromTeachers.slice(0, 3).map((i) => (
                      <Collapse key={i.id}>
                        <Link
                          href={`/inbox?item=${i.id}`}
                          className="flex items-start gap-2.5 rounded-[var(--radius-md)] px-3 py-2.5 transition-colors hover:bg-overlay-hover"
                        >
                          <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13.5px] font-semibold text-foreground">{i.title}</span>
                            <span className="block truncate text-[12px] text-foreground-muted">
                              {i.from ?? (i.kind === "message" ? "Message" : i.kind === "discussion" ? "Discussion" : "Announcement")}
                              {i.course ? ` · ${i.course.courseCode ?? i.course.name}` : ""}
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
        </aside>

        <div className="min-w-0 lg:order-1">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="todo">This week</TabsTrigger>
            <TabsTrigger value="all">Everything</TabsTrigger>
            <TabsTrigger value="completed">Done</TabsTrigger>
            <TabsTrigger value="missing">Missing</TabsTrigger>
          </TabsList>

          <TabsContent value="todo" className="mt-5">
            <FadeSwap id={totalTodo === 0 ? "empty" : "list"}>
            {totalTodo === 0 ? (
              <div className="glass rounded-[var(--radius-lg)] px-6 py-12 text-center">
                <p className="text-[14px] text-foreground-muted">Nothing due in the next 7 days. Enjoy the breathing room.</p>
              </div>
            ) : (
              <GroupList className="flex flex-col gap-7">
                {days.map((day) => {
                  if (day.assignments.length === 0 && day.tasks.length === 0) return null;
                  const isToday = day.dt.hasSame(now, "day");
                  return (
                    <ExitGroup key={day.key} gap={28}>
                      <DayHeader
                        title={isToday ? "Today" : day.dt.hasSame(now.plus({ days: 1 }), "day") ? "Tomorrow" : day.dt.toFormat("EEEE")}
                        date={isToday || day.dt.hasSame(now.plus({ days: 1 }), "day") ? day.dt.toFormat("ccc, LLL d") : day.dt.toFormat("LLL d")}
                        count={day.assignments.length + day.tasks.length}
                        highlight={isToday}
                      />
                      <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
                        {day.assignments.map((a) => renderRow({ kind: "assignment", item: a }))}
                        {day.tasks.map((t) => renderRow({ kind: "task", item: t }))}
                      </RowList>
                    </ExitGroup>
                  );
                })}
                {(anytimeAssignments.length > 0 || anytimeTasks.length > 0) && (
                  <ExitGroup key="anytime" gap={28}>
                    <DayHeader title="Anytime" date="No due date" count={anytimeAssignments.length + anytimeTasks.length} />
                    <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
                      {anytimeAssignments.map((a) => renderRow({ kind: "assignment", item: a }))}
                      {anytimeTasks.map((t) => renderRow({ kind: "task", item: t }))}
                    </RowList>
                  </ExitGroup>
                )}
              </GroupList>
            )}
            </FadeSwap>
          </TabsContent>

          <TabsContent value="all" className="mt-5">
            <FadeSwap id={allRows.length === 0 ? "empty" : "list"}>
            {allRows.length === 0 ? (
              <div className="glass rounded-[var(--radius-lg)] px-6 py-12 text-center">
                <p className="text-[14px] text-foreground-muted">Nothing on your plate at all. Impressive.</p>
              </div>
            ) : (
              <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">{allRows.map(renderRow)}</RowList>
            )}
            </FadeSwap>
          </TabsContent>

          <TabsContent value="completed" className="mt-5">
            <FadeSwap id={completedRows.length === 0 ? "empty" : "list"}>
            {completedRows.length === 0 ? (
              <div className="glass rounded-[var(--radius-lg)] px-6 py-12 text-center">
                <p className="text-[14px] text-foreground-muted">Nothing completed yet.</p>
              </div>
            ) : (
              <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">{completedRows.map(renderRow)}</RowList>
            )}
            </FadeSwap>
          </TabsContent>

          <TabsContent value="missing" className="mt-5">
            <FadeSwap id={missingAll.length === 0 ? "empty" : "list"}>
            {missingAll.length === 0 ? (
              <div className="glass rounded-[var(--radius-lg)] px-6 py-12 text-center">
                <p className="text-[14px] text-foreground-muted">Nothing missing. Every submission-worthy item is either turned in, excused, or not due yet.</p>
              </div>
            ) : (
              <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
                {missingAll.map((a) => (
                  <AssignmentRow
              leavesOnToggle
                    key={a.id}
                    assignment={a}
                    timezone={tz}
                    onToggleComplete={toggleComplete}
                    onToggleStar={toggleStar}
                    onUpdated={(id, patch) => update(id, patch)}
                  />
                ))}
              </RowList>
            )}
            </FadeSwap>
          </TabsContent>
        </Tabs>
        </div>
      </div>
    </div>
  );
}

/** One of the three numbers under the greeting: tinted in its color, big
 * enough to read at a glance, and a shortcut to the matching tab. */
function StatTile({ value, label, tone, icon, onClick }: { value: number; label: string; tone: string; icon: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-2.5 rounded-[16px] py-2 pl-2 pr-4 text-left transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 active:scale-[0.97]"
      style={{ background: `color-mix(in srgb, ${tone} 11%, transparent)` }}
    >
      <span className="flex size-8 items-center justify-center rounded-[11px] text-white shadow-sm" style={{ background: tone }}>
        {icon}
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[22px] font-semibold tabular-nums tracking-tight" style={{ color: tone }}>
          <AnimatedNumber value={value} />
        </span>
        <span className="mt-1 text-[12px] font-medium text-foreground-muted">{label}</span>
      </span>
    </button>
  );
}

/** A day's heading on a small glass pill, so it reads over any scene. */
function DayHeader({ title, date, count, highlight }: { title: string; date: string; count: number; highlight?: boolean }) {
  return (
    <div className="mb-2.5 flex items-center gap-2">
      <div className="glass-lite flex items-baseline gap-2 rounded-full py-1.5 pl-3.5 pr-4">
        {highlight && <span aria-hidden className="size-2 shrink-0 -translate-y-px self-center rounded-full bg-accent" />}
        <h3 className="text-[15px] font-semibold tracking-tight text-foreground">{title}</h3>
        <span className="text-[12.5px] font-medium text-foreground-muted">{date}</span>
      </div>
      <span className="glass-lite ml-auto rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums text-foreground">
        <AnimatedNumber value={count} />
      </span>
    </div>
  );
}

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
    <section className="glass relative overflow-hidden rounded-[var(--radius-lg)]">
      <div className="flex items-center gap-2 px-4 pb-1 pt-3.5">
        <span className="flex size-6 items-center justify-center rounded-full" style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}>
          {icon}
        </span>
        <h2 className="text-[13.5px] font-semibold text-foreground">{title}</h2>
        <span className="text-[12.5px] font-medium tabular-nums text-foreground-subtle">{count}</span>
        {action &&
          (action.href ? (
            <Link href={action.href} prefetch className="ml-auto text-[12.5px] font-medium text-accent hover:underline">
              {action.label}
            </Link>
          ) : (
            <button type="button" onClick={action.onClick} className="ml-auto text-[12.5px] font-medium text-accent hover:underline">
              {action.label}
            </button>
          ))}
      </div>
      {children}
    </section>
  );
}
