"use client";
import { TodayWellbeing as TodayWellbeingRaw } from "@/components/wellbeing/today-wellbeing";
import { TodayShared as TodaySharedRaw } from "@/components/shared/today-shared";
import { CALM_EASE } from "@/lib/motion";

import { AnimatedNumber } from "@/components/motion/animated-number";
import { TodayHero, type HeroFigure } from "@/components/today/today-hero";
import { WhatsNext, useUpNext, upNextKey as keyOfPick } from "@/components/today/whats-next";
import { NeedsYou, useUpdates } from "@/components/today/needs-you";
import { TodayRail, TodayCols, type RailActions, type PlanRow } from "@/components/today/focus-rail";
import { gradeLabel, useNewGrades } from "@/lib/seen-grades";
import { RowBadges } from "@/components/assignment/row-badges";
import { formatMinutes, usePlan } from "@/lib/plan";
import { openUi } from "@/lib/ui-bus";
import { openAssignment as openAssignmentWindow, openTask as openTaskWindow } from "@/lib/open-item";
import { setAssignmentHidden } from "@/lib/hide-assignment";
import { needsCanvasSubmission } from "@/lib/status";
import { primarySubmissionType } from "@/lib/submission-types";
import { CatchUpFocus, lateLabel, type CatchUpItem } from "@/components/today/catch-up";
import { DueStyleContext, dueStyleFor } from "@/components/today/due-style";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useFun } from "@/lib/use-fun";
import { cn } from "@/lib/utils";
import { PushPrompt as PushPromptRaw } from "@/components/push/push-controls";
import { InstallPrompt as InstallPromptRaw } from "@/components/install-prompt";
import { daysUntil, useChristmas } from "@/lib/use-christmas";
import { useInboxFeed } from "@/lib/inbox-feed";
import { memo, startTransition, useCallback, useMemo, useState, useEffect, useDeferredValue } from "react";
import { useLinger } from "@/lib/use-linger";
import { AnimatePresence, motion } from "framer-motion";
import { useWorkItems } from "@/lib/use-work-items";
import { workload } from "@/lib/planner";
import { DateTime } from "luxon";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { priorityRank } from "@/components/priority-flag";
import { RowList, FadeSwap, Collapse } from "@/components/motion/presence";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SwapPanels } from "@/components/motion/swap-panels";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { PlanTomorrowTrigger } from "@/components/plan-tomorrow/plan-tomorrow-dialog";
import { useAssignmentActions, useTaskActions, useTasks, useMe } from "@/lib/hooks";
import { countDoneThisWeek, countMissing, isMissingLike, isOpenStarredAssignment, isOpenStarredTask } from "@/lib/counts";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { useBootRaw } from "@/components/boot-provider";
import { ConnectCanvasCard } from "@/components/today/connect-canvas-card";
import { MoreBanners } from "@/components/today/more-banners";
import { SundayReset } from "@/components/today/sunday-reset";
import { BannerScope, createBannerClaims, type BannerClaims } from "@/lib/today-banners";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

/**
 * The Today list's glass card and its tab bar. It holds the highlighted tab
 * itself, so a click re-renders only this bar: the thumb starts gliding in
 * the same frame, and the page (and the list, its children) catch up in a
 * transition through `onTab`.
 */
function TodayTabsCard({ jump, onTab, onRelease, pointerProps, horizonCount, calmMissing, groupBy, onGroupBy, children }: {
  jump: { tab: string; n: number };
  onTab: (v: string) => void;
  onRelease: () => void;
  pointerProps: ReturnType<typeof useLinger>["pointerProps"];
  horizonCount: Record<HorizonValue, number>;
  calmMissing: number;
  groupBy: "date" | "class";
  onGroupBy: (v: "date" | "class") => void;
  children: React.ReactNode;
}) {
  const [tab, setTab] = useState(jump.tab);
  const [seenJump, setSeenJump] = useState(jump.n);
  if (jump.n !== seenJump) {
    setSeenJump(jump.n);
    setTab(jump.tab);
  }
  return (
    <Tabs
      value={tab}
      onValueChange={(v) => {
        onRelease();
        setTab(v);
        startTransition(() => onTab(v));
        try {
          localStorage.setItem("docket-today-tab", v);
        } catch {
          // fine: it just won't be remembered
        }
      }}
      id="today-list"
      className="glass relative mt-5 scroll-mt-24 rounded-[var(--radius-xl)] p-2 sm:p-3"
      {...pointerProps}
    >
      {/* Your week lives in one glass card: the tabs, a row of days, then
          each day as a section, the way Things and Reminders do it. */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
      <TabsList data-tour="today-tabs" className="today-tabs max-w-full [&_button]:whitespace-nowrap max-sm:[&_button]:px-2.5 max-sm:[&_button]:text-[13px]">
        {HORIZONS.map((h) => (
          <TabsTrigger key={h.value} value={h.value}>
            <span className="sm:hidden">{h.short}</span><span className="max-sm:hidden">{h.label}</span>
            {horizonCount[h.value] > 0 && <span className="ml-1.5 text-[12px] font-medium tabular-nums text-foreground-subtle">{horizonCount[h.value]}</span>}
          </TabsTrigger>
        ))}
        <TabsTrigger value="missing">
          Missing
          {calmMissing > 0 && <span className="ml-1.5 rounded-full bg-danger/12 px-1.5 text-[11px] font-semibold tabular-nums text-danger">{calmMissing}</span>}
        </TabsTrigger>
        <TabsTrigger value="completed">Done</TabsTrigger>
      </TabsList>
      <div className="flex items-center gap-2">
      {(tab === "todo" || tab === "next" || tab === "later") && (
        <div className="max-sm:hidden">
        <SlidingSegment
          value={groupBy}
          onChange={onGroupBy}
          options={[
            { value: "date" as const, label: <span className="px-0.5 text-[13px]" title="Group by date">Date</span> },
            { value: "class" as const, label: <span className="px-0.5 text-[13px]" title="Group by class">Class</span> },
          ]}
        />
        </div>
      )}
      </div>
      </div>

      {children}
    </Tabs>
  );
}

/** Up next takes no props: memoized so a tab switch doesn't re-render it. */
const WhatsNextCard = memo(WhatsNext);
// Today's prop-less pieces read their own data; memoized so a star or a
// check-off (which re-renders the page) doesn't render them all again.
const TodayWellbeing = memo(TodayWellbeingRaw);
const TodayShared = memo(TodaySharedRaw);
// Fun only (lib/fun-mode.ts): in Simple their code never loads.
const TodayEventBanner = dynamic(() => import("@/components/rewards/holiday-event/event-banner").then((m) => m.TodayEventBanner));
const PushPrompt = memo(PushPromptRaw);
const InstallPrompt = memo(InstallPromptRaw);
const InvitePrompt = dynamic(() => import("@/components/share/invite-prompt").then((m) => m.InvitePrompt));


type Row = { kind: "assignment"; item: AssignmentDTO } | { kind: "task"; item: TaskDTO };

// "todo" is This week (the id is kept so saved choices and links still land).
const TODAY_TABS = ["todo", "next", "later", "missing", "completed"];
/** Saved or linked tab names, mapped onto today's tabs (Everything was folded into This week). */
const toTab = (v: string | null | undefined) => (v && TODAY_TABS.includes(v) ? v : "todo");

const HORIZONS = [
  { value: "todo", label: "This week", short: "Week", empty: "" },
  { value: "next", label: "Next week", short: "Next", empty: "Nothing due next week yet." },
  // "later" stays the id (saved choices and links), but it's Everything now.
  { value: "later", label: "Everything", short: "All", empty: "Nothing left to do. You're all caught up." },
] as const;

const dueCache = new Map<string, DateTime>();
/** A due date in the student's timezone, parsed once and reused. */
function dueIn(iso: string | null | undefined, tz: string, utc: boolean): DateTime | null {
  if (!iso) return null;
  const key = `${iso}|${tz}`;
  let dt = dueCache.get(key);
  if (!dt) {
    dt = (utc ? DateTime.fromISO(iso, { zone: "utc" }) : DateTime.fromISO(iso)).setZone(tz);
    if (dueCache.size > 5000) dueCache.clear();
    dueCache.set(key, dt);
  }
  return dt;
}
const dayKeys = new WeakMap<DateTime, string>();
/** "2026-11-17" for a date, cached per DateTime. */
function dayKeyOf(d: DateTime) {
  let k = dayKeys.get(d);
  if (!k) {
    k = d.toISODate() ?? "";
    dayKeys.set(d, k);
  }
  return k;
}

function rowKey(r: Row) {
  return `${r.kind}:${r.item.id}`;
}

type Group = { key: string; title: string; date: string; highlight?: boolean; color?: string; assignments: AssignmentDTO[]; tasks: TaskDTO[] };
type HorizonValue = (typeof HORIZONS)[number]["value"];

const isActive = (a: AssignmentDTO) => a.status !== "completed" && a.status !== "excused";
const assignmentDueIn = (a: AssignmentDTO, tz: string) => dueIn(a.dueAt, tz, true);
const taskDueIn = (t: TaskDTO, tz: string) => dueIn(t.dueAt, tz, false);
// Starred first in its day (2026-12-15), then by priority; ties keep due order.
const byPriority = <T extends { priority: AssignmentDTO["priority"]; starred?: boolean }>(list: T[]) =>
  [...list].sort((x, y) => Number(!!y.starred) - Number(!!x.starred) || priorityRank(x.priority) - priorityRank(y.priority));
const groupCount = (gs: Group[]) => gs.reduce((n, g) => n + g.assignments.length + g.tasks.length, 0);

/** A list grouped by date, regrouped by class (Date/Class switch). */
function byClass(gs: Group[]): Group[] {
  const map = new Map<string, Group>();
  const own: TaskDTO[] = [];
  for (const g of gs) {
    for (const a of g.assignments) {
      if (!map.has(a.courseId)) map.set(a.courseId, { key: `c-${a.courseId}`, title: a.course.courseCode ?? a.course.name, date: "", assignments: [], tasks: [], color: a.course.color });
      map.get(a.courseId)!.assignments.push(a);
    }
    for (const t of g.tasks) {
      const cg = t.courseId ? map.get(t.courseId) : undefined;
      if (cg) cg.tasks.push(t);
      else own.push(t);
    }
  }
  const out = [...map.values()].sort((x, y) => x.title.localeCompare(y.title));
  if (own.length) out.push({ key: "own", title: "Your tasks", date: "Not tied to a class", assignments: [], tasks: own });
  return out;
}

/**
 * Everything Today shows, from the data: the three horizons, Missing, Done
 * and the Catch up list. Pure, and run only when the data (or the day)
 * changes, so a tab switch never sorts or groups anything.
 */
function buildTodayLists({ listAssignments, listTasks, assignments, tasks, missingAll, missingAlerts, tz }: {
  listAssignments: AssignmentDTO[];
  listTasks: TaskDTO[];
  assignments: AssignmentDTO[];
  tasks: TaskDTO[];
  missingAll: AssignmentDTO[];
  missingAlerts: AssignmentDTO[];
  tz: string;
  /** Only here so the lists are rebuilt when the day changes. */
  todayIso: string;
}) {
  const now = DateTime.now().setZone(tz);
  const assignmentDue = (a: AssignmentDTO) => assignmentDueIn(a, tz);
  const taskDue = (t: TaskDTO) => taskDueIn(t, tz);
  // Three plain time buckets. "This week" runs from today through Sunday
  // (undated work lives in Later, never cluttering the week), "Next week" is
  // the following Monday to Sunday, and "Later" is everything after, grouped
  // by week, with undated items at the end. Missing work has its own view.
  const thisWeekEnd = now.endOf("week");
  const openAssignments = listAssignments.filter((a) => isActive(a) && !isMissingLike(a));
  const openTasks = listTasks.filter((t) => !t.completed);
  // Each item lands in its day once (a map by day), instead of every day
  // filtering the whole list.
  const byDayA = new Map<string, AssignmentDTO[]>();
  const byDayT = new Map<string, TaskDTO[]>();
  for (const a of openAssignments) {
    const d = assignmentDue(a);
    if (!d) continue;
    const k = dayKeyOf(d);
    const list = byDayA.get(k);
    if (list) list.push(a);
    else byDayA.set(k, [a]);
  }
  for (const t of openTasks) {
    const d = taskDue(t);
    if (!d) continue;
    const k = dayKeyOf(d);
    const list = byDayT.get(k);
    if (list) list.push(t);
    else byDayT.set(k, [t]);
  }
  const dayGroups = (from: DateTime, to: DateTime): Group[] => {
    const list: Group[] = [];
    for (let d = from.startOf("day"); d <= to; d = d.plus({ days: 1 })) {
      const k = d.toISODate() ?? d.toString();
      const dayA = byDayA.get(k) ?? [];
      const dayT = byDayT.get(k) ?? [];
      if (!dayA.length && !dayT.length) continue;
      const isToday = d.hasSame(now, "day");
      const isTomorrow = d.hasSame(now.plus({ days: 1 }), "day");
      list.push({
        key: k,
        title: isToday ? "Today" : isTomorrow ? "Tomorrow" : d.toFormat("EEEE"),
        date: d.toFormat(isToday || isTomorrow ? "ccc, LLL d" : "LLL d"),
        highlight: isToday,
        assignments: byPriority(dayA),
        tasks: byPriority(dayT),
      });
    }
    return list;
  };
  const thisWeek = dayGroups(now, thisWeekEnd);
  // The classic Today (production's tabs): This week, Next week, Later, Everything.
  const nextWeekEnd = thisWeekEnd.plus({ weeks: 1 });
  const nextWeek = dayGroups(thisWeekEnd.plus({ days: 1 }).startOf("day"), nextWeekEnd);
  const later: Group[] = [];
  {
    const weeks = new Map<string, Group>();
    const weekOf = (d: DateTime) => {
      const start = d.startOf("week");
      const key = start.toISODate() ?? "";
      if (!weeks.has(key)) weeks.set(key, { key, title: `Week of ${start.toFormat("LLL d")}`, date: `${start.toFormat("LLL d")} to ${start.endOf("week").toFormat("LLL d")}`, assignments: [], tasks: [] });
      return weeks.get(key)!;
    };
    for (const a of openAssignments) {
      const d = assignmentDue(a);
      if (d && d > nextWeekEnd) weekOf(d).assignments.push(a);
    }
    for (const t of openTasks) {
      const d = taskDue(t);
      if (d && d > nextWeekEnd) weekOf(d).tasks.push(t);
    }
    later.push(...[...weeks.values()].sort((x, y) => x.key.localeCompare(y.key)).map((g) => ({ ...g, assignments: byPriority(g.assignments), tasks: byPriority(g.tasks) })));
    const undatedA = byPriority(openAssignments.filter((a) => !a.dueAt));
    const undatedT = byPriority(openTasks.filter((t) => !t.dueAt));
    if (undatedA.length + undatedT.length) later.push({ key: "undated", title: "No due date", date: "Anytime", assignments: undatedA, tasks: undatedT });
  }
  // Everything: this week day by day, next week day by day, then later weeks
  // and anything with no due date. (Missing has its own tab.)
  const everything: Group[] = [...thisWeek, ...nextWeek, ...later];
  const horizonCount: Record<HorizonValue, number> = { todo: groupCount(thisWeek), next: groupCount(nextWeek), later: groupCount(everything) };

  // "Completed": most recently finished first.
  const completedRows: Row[] = [
    ...assignments.filter((a) => a.status === "completed").map((item): Row => ({ kind: "assignment", item })),
    ...tasks.filter((t) => t.completed).map((item): Row => ({ kind: "task", item })),
  ];
  const doneAt = (r: Row) => (r.kind === "assignment" ? r.item.completedAt ?? r.item.submittedAt : r.item.completedAt) ?? "";
  completedRows.sort((ra, rb) => doneAt(rb).localeCompare(doneAt(ra)));

  const todayKey = dayKeyOf(now);
  const calmDueToday = (byDayA.get(todayKey)?.length ?? 0) + (byDayT.get(todayKey)?.length ?? 0);
  // Past due and not done is missing, your own tasks included.
  const startOfToday = now.startOf("day");
  const overdueTaskList = openTasks.filter((t) => { const d = taskDue(t); return !!d && d < startOfToday; });
  const missingOpenList = missingAlerts.filter(isActive);
  const calmMissing = missingOpenList.length + overdueTaskList.length;
  // Catch up: every missing thing, right there (no "See all" to find),
  // newest first (the likeliest to still be accepted), then tasks that
  // slipped past their date.
  const catchUpItems: CatchUpItem[] = [
    ...[...missingOpenList]
      .sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""))
      .map((a): CatchUpItem => ({
        kind: "assignment",
        id: a.id,
        title: a.name,
        course: a.course.courseCode ?? a.course.name,
        color: a.course.color,
        due: assignmentDue(a) ?? now,
        needsSubmission: needsCanvasSubmission({ ...a, dueAt: a.dueAt ? new Date(a.dueAt) : null }),
        how: primarySubmissionType(a.submissionTypes)?.label ?? null,
      })),
    ...overdueTaskList.map((t): CatchUpItem => ({ kind: "task", id: t.id, title: t.title, course: null, color: null, due: taskDue(t) ?? now, needsSubmission: false, how: null })),
  ];
  const oldestDue = [...missingOpenList.map((a) => assignmentDue(a)), ...overdueTaskList.map((t) => taskDue(t))].flatMap((d) => (d ? [d] : [])).sort((x, y) => x.toMillis() - y.toMillis())[0];
  const catchUpLine = oldestDue ? (calmMissing === 1 ? lateLabel(oldestDue, now) : `Oldest is ${lateLabel(oldestDue, now)}`) : "";
  // The Missing tab, grouped by class (most missing first), then your tasks.
  const missingMap = new Map<string, { key: string; title: string; color: string; items: AssignmentDTO[] }>();
  for (const a of missingAll) {
    if (!missingMap.has(a.courseId)) missingMap.set(a.courseId, { key: a.courseId, title: a.course.courseCode ?? a.course.name, color: a.course.color, items: [] });
    missingMap.get(a.courseId)!.items.push(a);
  }
  const missingByClass = [...missingMap.values()].sort((x, y) => y.items.length - x.items.length || x.title.localeCompare(y.title));

  return { thisWeek, nextWeek, everything, horizonCount, completedRows, calmDueToday, overdueTaskList, calmMissing, catchUpItems, catchUpLine, missingByClass };
}

export default function TodayPage() {
  const { assignments: currentAssignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions({ excludeHidden: true });
  // The page's list math over every assignment runs in a background render
  // after a quick action; the row already shows the tap on its own.
  const assignments = useDeferredValue(currentAssignments);
  const { items: planEntries } = usePlan();
  const { items: inboxFeed } = useInboxFeed();
  const newFromTeachers = useMemo(() => inboxFeed.filter((i) => i.unread), [inboxFeed]);
  const { tasks: currentTasks } = useTasks();
  const tasks = useDeferredValue(currentTasks);
  const { data: me } = useMe();
  // No Canvas yet: Today leads with Connect Canvas and never claims you're done.
  const noCanvas = !!me?.user && !me.canvasConnection;
  const [bannerClaims] = useState<BannerClaims>(createBannerClaims);
  // Catch up mode: a snapshot of what's missing, gone through one at a time.
  const [focusItems, setFocusItems] = useState<CatchUpItem[] | null>(null);
  // The list's tab. The tab bar keeps its own copy (TodayTabsCard), so a
  // click moves the highlight without re-rendering this page; the list
  // follows in a transition (and a quick second click interrupts the first
  // list instead of queueing). `jump` is how this page moves the bar.
  // The saved tab and grouping are boot cookies too (lib/boot.ts), so the
  // server renders the list the student left, and hydration keeps it.
  const bootTab = useBootRaw("docket-today-tab");
  const bootGroup = useBootRaw("docket-everything-by");
  const [listTab, setListTab] = useState(() => toTab(bootTab));
  const [jump, setJump] = useState({ tab: listTab, n: 0 });
  const setTab = useCallback((v: string) => {
    setListTab(v);
    setJump((j) => ({ tab: v, n: j.n + 1 }));
  }, []);
  // Links like /today?tab=missing land on that tab.
  const urlTab = useSearchParams().get("tab");
  const [seenUrlTab, setSeenUrlTab] = useState<string | null>(null);
  if (urlTab !== seenUrlTab) {
    setSeenUrlTab(urlTab);
    if (urlTab && (TODAY_TABS.includes(urlTab) || ["next", "later", "everything", "done"].includes(urlTab))) {
      const next = urlTab === "done" ? "completed" : toTab(urlTab);
      setListTab(next);
      setJump((j) => ({ tab: next, n: j.n + 1 }));
    }
  }
  const [groupBy, setGroupBy] = useState<"date" | "class">(() => (bootGroup === "class" ? "class" : "date"));


  const [widgets] = useDashboardWidgets();
  const workMinutes = useWorkMinutes();
  const { fun } = useFun();

  const tz = timezone ?? "America/New_York";
  const now = DateTime.now().setZone(tz);
  const xmas = useChristmas();
  const md = now.toFormat("MM-dd");
  const greeting = xmas.on && md === "12-25" ? "Merry Christmas" : xmas.on && md === "12-24" ? "Merry Christmas Eve" : xmas.on && (md === "12-31" || md === "01-01") ? "Happy New Year" : now.hour < 12 ? "Good morning" : now.hour < 18 ? "Good afternoon" : "Good evening";
  // Christmas mode: a countdown in the date line until the 25th.
  const toXmas = xmas.on && now.month === 12 && now.day < 25 ? 25 - now.day : xmas.on && now.month === 11 ? daysUntil(`${now.year}-12-25`) : 0;
  const firstName = me?.user?.name?.split(" ")[0];

  // Checked-off rows hold their place until you're done with the list.
  const linger = useLinger(assignments, tasks);
  const { listAssignments, listTasks, liveAssignments, liveTasks, release: releaseLinger, wrapAssignment, wrapTask } = linger;

  // Missing tab keeps hidden items visible (grayed out, per AssignmentRow) so
  // they can still be found and unhidden — only the alert banner and the
  // notification count (topbar) should stop surfacing them.
  const missingAll = useMemo(() => listAssignments.filter(isMissingLike), [listAssignments]);
  const missingAlerts = useMemo(() => missingAll.filter((a) => !a.hidden), [missingAll]);

  // Starred and still to do, the same set and count as More and the Starred
  // page (lib/counts): done starred work drops out and stays in Done.
  const starredAssignments = useMemo(() => assignments.filter(isOpenStarredAssignment), [assignments]);
  const starredTasks = useMemo(() => tasks.filter(isOpenStarredTask), [tasks]);
  // Starred work still to do, and what's new from teachers (posts, messages,
  // comments, new grades): Today's "needs you" chips.
  const starredOpen = starredAssignments;
  const starredOpenTasks = starredTasks;
  const newGrades = useNewGrades(assignments);
  const updates = useUpdates(newFromTeachers, newGrades);
  const rowBadges = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of newFromTeachers) if (i.kind === "comment") m.set(i.assignment.id, "New comment");
    for (const a of newGrades) m.set(a.id, `Graded ${gradeLabel(a)}`);
    return m;
  }, [newFromTeachers, newGrades]);

  const completedThisWeekCount = useMemo(() => countDoneThisWeek(assignments, tasks, tz), [assignments, tasks, tz]);
  const missingCount = useMemo(() => countMissing(assignments), [assignments]);

  // Every list on the page, built once per data change (and once a day),
  // never on a tab switch: switching only picks which ready list to show.
  const todayIso = DateTime.now().setZone(tz).toISODate() ?? "";
  const lists = useMemo(
    () => buildTodayLists({ listAssignments, listTasks, assignments, tasks, missingAll, missingAlerts, tz, todayIso }),
    [listAssignments, listTasks, assignments, tasks, missingAll, missingAlerts, tz, todayIso]
  );
  const { thisWeek, horizonCount, completedRows, overdueTaskList, calmMissing, catchUpItems, catchUpLine, calmDueToday, missingByClass } = lists;
  const horizonGroups = useMemo(
    () => (groupBy === "class" ? { todo: byClass(lists.thisWeek), next: byClass(lists.nextWeek), later: byClass(lists.everything) } : { todo: lists.thisWeek, next: lists.nextWeek, later: lists.everything }) as Record<HorizonValue, Group[]>,
    [groupBy, lists]
  );
  function jumpToDay(iso: string) {
    releaseLinger();
    setTab("todo");
    setGroupBy("date");
    // Wait for the list to be on screen, then glide to that day.
    setTimeout(() => document.getElementById(`todo-${iso}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
  }

  // Optimistic, no refetch afterwards (useTaskActions in lib/hooks.ts).
  const { toggleComplete: toggleTask, toggleStar: toggleTaskStar, remove: deleteTask, update: updateTask } = useTaskActions();

  const completeAssignment = useMemo(() => wrapAssignment(toggleComplete), [wrapAssignment, toggleComplete]);
  const completeTask = useMemo(() => wrapTask(toggleTask), [wrapTask, toggleTask]);
  // Marking a task done from its window lands here, so the row shows done and
  // folds like a check-off from the list (task-detail.tsx).
  useEffect(() => {
    const onComplete = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail.id;
      if (!liveTasks.has(id)) return;
      e.preventDefault();
      completeTask(id, true);
    };
    window.addEventListener("docket:complete-task", onComplete);
    return () => window.removeEventListener("docket:complete-task", onComplete);
  }, [completeTask, liveTasks]);

  // What every row needs, in one stable object per data change, so memoized
  // panels and rows skip re-rendering on a tab switch.
  const rowActions = useMemo<RowActions>(
    () => ({ tz, completeAssignment, toggleStar, update, completeTask, toggleTaskStar, deleteTask, updateTask }),
    [tz, completeAssignment, toggleStar, update, completeTask, toggleTaskStar, deleteTask, updateTask]
  );
  const rowCtx = useMemo<RowCtx>(() => ({ actions: rowActions, liveAssignments, liveTasks, held: linger.held }), [rowActions, liveAssignments, liveTasks, linger.held]);
  const showCatchUp = useCallback(() => setFocusItems(catchUpItems), [catchUpItems]);
  const weekDone = useMemo<WeekDoneProps>(
    () => ({
      finished: completedThisWeekCount,
      missing: calmMissing,
      next: horizonCount.next,
      onNext: () => { releaseLinger(); setTab("next"); },
      onCatchUp: showCatchUp,
      onFinished: () => setTab("completed"),
    }),
    [completedThisWeekCount, calmMissing, horizonCount.next, releaseLinger, setTab, showCatchUp]
  );
  const renderPanel = useCallback(
    (v: string) =>
      v === "completed" ? (
        <DonePanel rows={completedRows} ctx={rowCtx} />
      ) : v === "missing" ? (
        <MissingPanel groups={missingByClass} overdueTasks={overdueTaskList} ctx={rowCtx} />
      ) : (
        <HorizonPanel view={v as HorizonValue} groups={horizonGroups[v as HorizonValue]} groupBy={groupBy} ctx={rowCtx} weekDone={v === "todo" && !noCanvas ? weekDone : null} noCanvas={noCanvas} />
      ),
    [completedRows, missingByClass, overdueTaskList, horizonGroups, groupBy, rowCtx, weekDone, noCanvas]
  );

  // Today's plan (from Plan tonight, or yesterday's Plan tomorrow), in order,
  // skipping anything already done.
  const planRows = useMemo(
    () =>
      planEntries
        .filter((p) => p.plannedFor === todayIso)
        .sort((a, b) => a.position - b.position)
        .map((p) => (p.kind === "assignment" ? { kind: "assignment" as const, item: assignments.find((a) => a.id === p.id) } : { kind: "task" as const, item: tasks.find((t) => t.id === p.id) }))
        .filter((r) => r.item && !(r.kind === "assignment" ? (r.item as AssignmentDTO).status === "completed" : (r.item as TaskDTO).completed)) as PlanRow[],
    [planEntries, todayIso, assignments, tasks]
  );
  // Items without an estimate count as 30 minutes, like the timeline.
  const planMinutes = planRows.reduce((n, r) => n + ((r.item as { estimateMinutes?: number | null }).estimateMinutes ?? 30), 0);

  const openCatchUpItem = useCallback((item: CatchUpItem) => (item.kind === "assignment" ? openAssignmentWindow(item.id) : openTaskWindow(item.id)), []);
  const finishCatchUpItem = useCallback((item: CatchUpItem) => (item.kind === "assignment" ? toggleComplete(item.id, true) : toggleTask(item.id, true)), [toggleComplete, toggleTask]);
  const hideCatchUpItem = useCallback((item: CatchUpItem) => item.kind === "assignment" && setAssignmentHidden(item.id, item.title, true, update), [update]);
  // The rail's clock moves once a minute (for "2 hours late"), not on every render.
  const minute = DateTime.now().setZone(tz).toFormat("yyyy-LL-dd HH:mm");
  const railNow = useMemo(() => DateTime.fromFormat(minute, "yyyy-LL-dd HH:mm", { zone: tz }), [tz, minute]);
  // Production's rail (3.23): what decides whether it shows.
  const railActions = useMemo<RailActions>(
    () => ({ tz, toggleComplete, toggleStar, update, toggleTask, toggleTaskStar, deleteTask, updateTask }),
    [tz, toggleComplete, toggleStar, update, toggleTask, toggleTaskStar, deleteTask, updateTask]
  );
  // What Up next is showing ("assignment:id" / "task:id"): the rail leaves it
  // out of Starred and the plan, so one item isn't three places at once.
  // Worked out here, before the first paint, so returning to Today never
  // shows a frame with the item in the rail (it used to arrive by effect).
  const upNext = useUpNext();
  const upNextKey = noCanvas ? null : keyOfPick(upNext.pick);
  const railStarred = useMemo(() => (upNextKey ? starredAssignments.filter((a) => `assignment:${a.id}` !== upNextKey) : starredAssignments), [starredAssignments, upNextKey]);
  const railStarredTasks = useMemo(() => (upNextKey ? starredTasks.filter((t) => `task:${t.id}` !== upNextKey) : starredTasks), [starredTasks, upNextKey]);
  const railPlan = useMemo(() => (upNextKey ? planRows.filter((r) => `${r.kind}:${r.item.id}` !== upNextKey) : planRows), [planRows, upNextKey]);
  const starredRows = railStarred.length + railStarredTasks.length;
  const sideOthers = railPlan.length > 0 || (widgets.starred && starredRows > 0) || newFromTeachers.length > 0;
  const hasSide = sideOthers || (widgets.missingAlerts && calmMissing > 0);


  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1240px] px-4 pt-5 md:px-8 md:pt-7">
        <div className="h-3 w-40 animate-pulse rounded-full bg-overlay-hover" />
        <div className="mt-3 h-9 w-80 max-w-full animate-pulse rounded-full bg-overlay-hover" />
      </div>
    );
  }

  const showStats = widgets.stats && (groupCount(thisWeek) > 0 || missingCount > 0 || completedThisWeekCount > 0);
  // Today's plan (from Plan tonight, or yesterday's Plan tomorrow), in order,
  // skipping anything already done.
  // The greeting's one quiet line: due today, this week's hours of work, and what's done.
  const figures: HeroFigure[] = showStats
    ? [
        { key: "due", label: `${calmDueToday} due today`, onClick: () => jumpToDay(todayIso ?? "") },
        ...(workMinutes ? [{ key: "work", label: <>{formatMinutes(workMinutes)} of work<span className="max-sm:hidden"> this week</span></>, onClick: () => openUi("planner-workload"), title: "Homework in the next 7 days. Tap to see each day." }] : []),
        { key: "done", label: `${completedThisWeekCount} done`, onClick: () => setTab("completed"), title: "Finished this week" },
      ]
    : [];

  return (
    // Wide screens (68rem of Today's own width): two columns from the top.
    // Left: the greeting, Up next and the list. Right: production's rail
    // (Catch up, plan, starred, teachers), pinned, running beside the
    // greeting. Narrow: one column, the rail's counts as chips in the
    // greeting. Container query, so the sidebar's width is accounted for.
    <div className="@container/today mx-auto w-full max-w-[1320px] px-4 pb-10 pt-6 md:px-8 md:pt-8">
    <RowBadges.Provider value={rowBadges}>
    <TodayCols hasSide={hasSide}>
    <div className="order-1 min-w-0">
        {/* The greeting card from the calm redesign: date, greeting, one quiet
            line of figures, the streak, Customize Today and one "•••" menu
            (Plan tonight, Focus timer, Share my week). */}
        <TodayHero
          dateLine={now.toFormat("cccc, LLLL d")}
          countdown={toXmas > 0 ? `${toXmas} ${toXmas === 1 ? "day" : "days"} to Christmas` : null}
          greeting={`${greeting}${firstName ? `, ${firstName}` : ""}`}
          figures={figures}
          needsYou={
            <NeedsYou
              className="@min-[68rem]/today:hidden"
              missing={widgets.missingAlerts ? calmMissing : 0}
              catchUpItems={catchUpItems}
              now={railNow}
              onCatchUp={showCatchUp}
              onOpenMissing={openCatchUpItem}
              onDoneItem={finishCatchUpItem}
              onHideItem={hideCatchUpItem}
              updates={updates}
              starred={widgets.starred ? { assignments: starredOpen, tasks: starredOpenTasks } : { assignments: [], tasks: [] }}
            />
          }
          plan={planRows.length ? { count: planRows.length, time: `about ${formatMinutes(planMinutes)}` } : null}
          hour={now.hour}
        />
        {/* One banner at a time, in one place under the greeting (3.20.0).
            They render in rank order (Connect Canvas, wellbeing, holiday,
            invite, install, notifications): the first that wants to show
            takes the place, the rest wait in the More row
            (lib/today-banners.ts). */}
        <BannerScope.Provider value={bannerClaims}>
          {noCanvas && <ConnectCanvasCard />}
          <TodayWellbeing />
          <SundayReset />
          {fun && <TodayEventBanner />}
          {!noCanvas && (
            <div className="mt-3 flex flex-col gap-3 empty:hidden">
              {fun && <InvitePrompt />}<InstallPrompt /><PushPrompt />
            </div>
          )}
          <MoreBanners />
        </BannerScope.Provider>
        <TodayShared />
        {/* Plan tonight opens from the hero's menu and Up next; this only listens. */}
        <PlanTomorrowTrigger headless />
        <CatchUpFocus open={!!focusItems} onOpenChange={(v) => !v && setFocusItems(null)} items={focusItems ?? []} now={now} onOpenItem={(item) => { setFocusItems(null); openCatchUpItem(item); }} onDone={finishCatchUpItem} onHide={hideCatchUpItem} />

        <div className="mt-4">
        {!noCanvas && <WhatsNextCard upNext={upNext} />}
        <TodayTabsCard
          jump={jump}
          onTab={setListTab}
          onRelease={releaseLinger}
          pointerProps={linger.pointerProps}
          horizonCount={horizonCount}
          calmMissing={calmMissing}
          groupBy={groupBy}
          onGroupBy={(v) => {
            releaseLinger();
            setGroupBy(v);
            try {
              localStorage.setItem("docket-everything-by", v);
            } catch {
              // fine
            }
          }}
        >
          {/* Every view you've opened stays mounted, so coming back to a tab
              is instant: no remount and no loading flash. The list itself
              doesn't animate (it's switched many times a day); the tab
              bar's thumb carries the motion. */}
          <SwapPanels instant value={listTab} order={TODAY_TABS} className="mt-1" render={renderPanel} />
        </TodayTabsCard>
        </div>
    </div>
        <TodayRail
          hasSide={hasSide}
          // Below 68rem the greeting's chips (NeedsYou) carry these counts,
          // so the rail doesn't also stack under the list there.
          sideOthers={false}
          showMissing={widgets.missingAlerts && calmMissing > 0}
          calmMissing={calmMissing}
          catchUpLine={catchUpLine}
          catchUpItems={catchUpItems}
          now={railNow}
          onCatchUp={showCatchUp}
          onOpenItem={openCatchUpItem}
          onDoneItem={finishCatchUpItem}
          onHideItem={hideCatchUpItem}
          planRows={railPlan}
          planMinutes={planMinutes}
          showStarred={widgets.starred}
          starredAssignments={railStarred}
          starredTasks={railStarredTasks}
          starredTotal={starredAssignments.length + starredTasks.length}
          newFromTeachers={newFromTeachers}
          actions={railActions}
        />
    </TodayCols>
    </RowBadges.Provider>
    </div>
  );
}

type RowActions = {
  tz: string;
  completeAssignment: (id: string, next: boolean) => void;
  toggleStar: (id: string, next: boolean) => void;
  update: (id: string, patch: Partial<AssignmentDTO>) => void;
  completeTask: (id: string, next: boolean) => void;
  toggleTaskStar: (id: string, next: boolean) => void;
  deleteTask: (id: string) => void;
  updateTask: (id: string, patch: Partial<TaskDTO>) => void;
};
type RowCtx = { actions: RowActions; liveAssignments: Map<string, AssignmentDTO>; liveTasks: Map<string, TaskDTO>; held: Map<string, unknown> };

/**
 * One list row. Memoized with plain props, so a row only renders again when
 * its own item or held state changes. No framer layout here: measuring every
 * row of a long list on each change was the slowest part of Today. A row
 * that leaves closes its own gap (fade, a 4px slide, height), the way class
 * pages do it, and the rows below simply follow in the flow.
 */
const TodayRow = memo(function TodayRow({ row, live, held, actions }: { row: Row; live: AssignmentDTO | TaskDTO; held: boolean; actions: RowActions }) {
  return (
    <div data-lingering={held || undefined} data-kind={row.kind} className="today-row">
      {row.kind === "assignment" ? (
        <AssignmentRow assignment={live as AssignmentDTO} timezone={actions.tz} onToggleComplete={actions.completeAssignment} onToggleStar={actions.toggleStar} onUpdated={actions.update} />
      ) : (
        <TaskRow task={live as TaskDTO} timezone={actions.tz} onToggleComplete={actions.completeTask} onToggleStar={actions.toggleTaskStar} onDelete={actions.deleteTask} onUpdated={actions.updateTask} />
      )}
    </div>
  );
});

function todayRow(r: Row, ctx: RowCtx) {
  const key = rowKey(r);
  const live = r.kind === "assignment" ? (ctx.liveAssignments.get(r.item.id) ?? r.item) : (ctx.liveTasks.get(r.item.id) ?? r.item);
  return <TodayRow key={key} row={r} live={live} held={ctx.held.has(key)} actions={ctx.actions} />;
}
const assignmentRow = (item: AssignmentDTO, ctx: RowCtx) => todayRow({ kind: "assignment", item }, ctx);
const taskRow = (item: TaskDTO, ctx: RowCtx) => todayRow({ kind: "task", item }, ctx);

/** This week, Next week or Everything: days (or classes) as sections. */
const HorizonPanel = memo(function HorizonPanel({ view, groups, groupBy, ctx, weekDone, noCanvas }: { view: HorizonValue; groups: Group[]; groupBy: "date" | "class"; ctx: RowCtx; weekDone: WeekDoneProps | null; noCanvas?: boolean }) {
  const h = HORIZONS.find((x) => x.value === view) ?? HORIZONS[0];
  const tz = ctx.actions.tz;
  return (
    <FadeSwap quiet id={groups.length === 0 ? "empty" : `list-${groupBy}`}>
      {groups.length === 0 && weekDone ? (
        <WeekDone {...weekDone} />
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
          <p className="text-[15px] font-medium text-foreground">{noCanvas ? "Your Canvas work shows up here once Canvas is connected." : h.empty}</p>
          <button type="button" onClick={() => openUi("new-task")} className="glass-control inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold text-foreground">Add a task</button>
        </div>
      ) : (
        <div className="flex flex-col">
          <AnimatePresence initial={false}>
            {groups.map((g, gi) => (
              // The first days are on screen: laid out for real from the first
              // frame (see .today-row's content-visibility).
              <Collapse group key={g.key} id={`${h.value}-${g.key}`} className="scroll-mt-24" data-near={gi < 3 || undefined}>
                <div className="relative border-b border-border/70 pb-1 last:border-b-0">
                  <CalmDayHeader title={g.title} date={g.highlight ? "" : /^\d{4}-\d{2}-\d{2}$/.test(g.key) && !g.title.startsWith("Week of") ? DateTime.fromISO(g.key).toFormat(g.title === DateTime.fromISO(g.key).toFormat("cccc") ? "LLL d" : "cccc, LLL d") : g.date} count={g.assignments.length + g.tasks.length} tone={g.highlight ? "accent" : undefined} color={g.color} />
                  <DueStyleContext.Provider value={groupBy === "class" || g.title.startsWith("Week of") || g.key === "undated" ? "full" : dueStyleFor([...g.assignments.map((a) => a.dueAt), ...g.tasks.map((t) => t.dueAt)], tz)}>
                    <RowList className="relative flex flex-col px-1 pb-1">
                      {g.assignments.map((a) => assignmentRow(a, ctx))}
                      {g.tasks.map((t) => taskRow(t, ctx))}
                    </RowList>
                  </DueStyleContext.Provider>
                </div>
              </Collapse>
            ))}
          </AnimatePresence>
        </div>
      )}
    </FadeSwap>
  );
});

/** Missing: by class, most missing first, then your own tasks past their date. */
const MissingPanel = memo(function MissingPanel({ groups, overdueTasks, ctx }: { groups: { key: string; title: string; color: string; items: AssignmentDTO[] }[]; overdueTasks: TaskDTO[]; ctx: RowCtx }) {
  const empty = groups.length + overdueTasks.length === 0;
  return (
    <FadeSwap quiet id={empty ? "empty" : "list"}>
      {empty ? (
        <div className="px-6 py-12 text-center">
          <p className="text-[15px] font-medium text-foreground">Nothing missing. Everything is turned in, excused or not due yet.</p>
        </div>
      ) : (
        <div className="flex flex-col">
          <DueStyleContext.Provider value="full">
            {groups.map((g) => (
              <section key={g.key} className="border-b border-border/70 pb-1 last:border-b-0">
                <CalmDayHeader title={g.title} date="" count={g.items.length} color={g.color} />
                <RowList className="relative flex flex-col px-1 pb-1">{g.items.map((a) => assignmentRow(a, ctx))}</RowList>
              </section>
            ))}
            {overdueTasks.length > 0 && (
              <section className="pb-1">
                <CalmDayHeader title="Your tasks" date="Past their date" count={overdueTasks.length} />
                <RowList className="relative flex flex-col px-1 pb-1">{overdueTasks.map((t) => taskRow(t, ctx))}</RowList>
              </section>
            )}
          </DueStyleContext.Provider>
        </div>
      )}
    </FadeSwap>
  );
});

/** How many finished rows Done shows at first, and adds per "Show more". */
const DONE_PAGE = 50;

/** Done: the most recently finished first, 50 at a time (hundreds of rows
 * at once took over a second to draw on a Chromebook). */
const DonePanel = memo(function DonePanel({ rows, ctx }: { rows: Row[]; ctx: RowCtx }) {
  const [limit, setLimit] = useState(DONE_PAGE);
  const shown = rows.length > limit ? rows.slice(0, limit) : rows;
  const more = rows.length - shown.length;
  return (
    <FadeSwap quiet id={rows.length === 0 ? "empty" : "list"}>
      {rows.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-[15px] font-medium text-foreground">Nothing finished yet.</p>
        </div>
      ) : (
        <>
          <RowList className="relative flex flex-col p-1">{shown.map((r) => todayRow(r, ctx))}</RowList>
          {more > 0 && (
            <div className="flex justify-center px-4 pb-3 pt-2">
              <button type="button" onClick={() => startTransition(() => setLimit((n) => n + DONE_PAGE))} className="glass-control inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-foreground">
                Show more <span className="tabular-nums text-foreground-subtle">{more}</span>
              </button>
            </div>
          )}
        </>
      )}
    </FadeSwap>
  );
});

type WeekDoneProps = { finished: number; missing: number; next: number; onNext: () => void; onCatchUp: () => void; onFinished: () => void };

/** "About 6h of work": the next seven days of homework in minutes, from
 * each piece's own estimate (or a guess from its kind), rounded so it reads
 * calmly. Null under 15 minutes. */
function useWorkMinutes() {
  const { items, today } = useWorkItems();
  const minutes = useMemo(() => workload(items, today, 7).reduce((n, d) => n + d.minutes, 0), [items, today]);
  if (minutes < 15) return null;
  return minutes < 60 ? Math.round(minutes / 5) * 5 : Math.round(minutes / 30) * 30;
}

/** The end of the week: everything due through Sunday is done. A real
 * finish line, kept compact so it fits on screen without scrolling: the
 * check, the words and the next steps in one row on wide screens, a short
 * stack on phones. Next week is one tap away instead of sliding in. */
function WeekDone({ finished, missing, next, onNext, onCatchUp, onFinished }: WeekDoneProps) {
  return (
    // On screen from the first frame (the tab switch does the arriving; a
    // fade from nothing read as the empty state popping in late). Only the
    // check draws itself, quickly.
    <div className="flex flex-col items-center gap-3 px-4 pb-4 pt-5 text-center sm:flex-row sm:items-start sm:gap-4 sm:px-3 sm:py-4 sm:text-left">
      <span className="relative flex size-11 shrink-0 items-center justify-center">
        <span aria-hidden className="absolute inset-0 rounded-full bg-success/15" />
        <svg viewBox="0 0 24 24" className="relative size-6 text-success" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0.35 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, ease: CALM_EASE }} />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">You&apos;re done for the week</p>
        <p className="mt-0.5 text-pretty text-[14px] leading-snug text-foreground-muted">
          {finished > 0 ? `${finished} thing${finished === 1 ? "" : "s"} finished this week. ` : "Nothing left due through Sunday. "}
          {missing > 0 ? `${missing} missing ${missing === 1 ? "thing is" : "things are"} waiting in Catch up.` : "Enjoy it."}
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
          {missing > 0 && (
            <button type="button" onClick={onCatchUp} className="flex h-9 items-center rounded-full bg-danger px-3.5 text-[14px] font-semibold text-white transition-[filter] hover:brightness-110">
              Catch up on {missing}
            </button>
          )}
          {next > 0 && (
            <button type="button" onClick={onNext} className="glass-control inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold text-foreground">
              Next week <span className="tabular-nums text-foreground-subtle">{next}</span>
            </button>
          )}
          {finished > 0 && (
            <button type="button" onClick={onFinished} className="inline-flex h-9 items-center rounded-full px-3 text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
              See what you finished
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** A day's heading: the day in words, its date, and a quiet count.
 * No tile, no badge (the greeting already says what day it is). */
function CalmDayHeader({ title, date, count, tone, color }: { title: string; date: string; count: number; tone?: "danger" | "accent"; color?: string }) {
  return (
    <div className="flex items-baseline gap-2 px-3 pb-1 pt-5">
      {color && <span aria-hidden className="size-2.5 shrink-0 self-center rounded-full" style={{ background: color }} />}
      <h3 className={cn("text-[17px] font-semibold leading-tight tracking-[-0.015em]", tone === "danger" ? "text-danger" : tone === "accent" ? "text-accent" : "text-foreground")}>{title}</h3>
      {date && <span className="min-w-0 truncate text-[13px] text-foreground-muted">{date}</span>}
      <span className="ml-auto text-[13px] font-medium tabular-nums text-foreground-subtle">
        <AnimatedNumber value={count} />
      </span>
    </div>
  );
}

