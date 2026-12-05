import { useEffect, useMemo, useRef, useState } from "react";
import { LayoutAnimation, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DateTime } from "luxon";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { countDoneThisWeek, isMissingLike } from "@/lib/counts";
import { workload, guessMinutes, type WorkItem } from "@/lib/planner";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { WhatsNextCard } from "../../../components/whats-next-card";
import { Celebrate } from "../../../components/check-circle";
import { Backdrop } from "../../../components/wallpaper";
import { Icon, type IconName } from "../../../components/icon";
import { Glass, PressScale, T } from "../../../components/ui";
import { useStore } from "../../../lib/store";
import { useInbox } from "../../../lib/inbox";
import { useChristmas, useRewards } from "../../../lib/rewards";
import { formatMinutes, usePlan } from "../../../lib/plan";
import { className } from "../../../lib/work";
import { radius, useTheme } from "../../../lib/theme";
import type { Assignment, Task } from "../../../lib/types";

type Tab = "todo" | "next" | "later" | "missing" | "completed";
const HORIZONS = [
  { value: "todo", short: "Week", empty: "" },
  { value: "next", short: "Next", empty: "Nothing due next week yet." },
  { value: "later", short: "All", empty: "Nothing left to do. You're all caught up." },
] as const;
type Group = { key: string; title: string; date: string; highlight?: boolean; color?: string; assignments: Assignment[]; tasks: Task[] };
const rank = (p: Assignment["priority"]) => (p === "high" ? 0 : p === "medium" ? 1 : p === "low" ? 2 : 3);

/**
 * Today, the website's Today page at phone width: the greeting with its
 * figures, Catch up and Plan tonight, What's next, then the week in one
 * card with the same tabs (Week, Next, All, Missing, Done).
 */
export default function Today() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { me, assignments, tasks, courses, canvas, refreshing, refresh, syncCanvas } = useStore();
  const { threads, topics, load: loadInbox } = useInbox();
  const { progress, enabled } = useRewards();
  const xmas = useChristmas();
  const plan = usePlan();
  const [tab, setTab] = useState<Tab>("todo");
  const [syncing, setSyncing] = useState(false);
  useEffect(() => {
    loadInbox().catch(() => {});
  }, [loadInbox]);
  // Links like /?tab=missing land on that tab (the website's /today?tab=).
  const [seenTab, setSeenTab] = useState<string | undefined>(undefined);
  if (params.tab !== seenTab) {
    setSeenTab(params.tab);
    if (params.tab && ["todo", "next", "later", "missing", "completed"].includes(params.tab)) setTab(params.tab as Tab);
  }

  const tz = me?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = DateTime.now().setZone(tz);
  const md = now.toFormat("MM-dd");
  const greeting = xmas.on && md === "12-25" ? "Merry Christmas" : xmas.on && md === "12-24" ? "Merry Christmas Eve" : xmas.on && (md === "12-31" || md === "01-01") ? "Happy New Year" : now.hour < 12 ? "Good morning" : now.hour < 18 ? "Good afternoon" : "Good evening";
  const toXmas = xmas.on && now.month === 12 && now.day < 25 ? 25 - now.day : 0;
  const firstName = me?.name?.split(" ")[0];

  const data = useMemo(() => {
    const live = assignments.filter((a) => !a.hidden);
    const aDue = (a: Assignment) => (a.dueAt ? DateTime.fromISO(a.dueAt, { zone: "utc" }).setZone(tz) : null);
    const tDue = (k: Task) => (k.dueAt ? DateTime.fromISO(k.dueAt).setZone(tz) : null);
    const active = (a: Assignment) => a.status !== "completed" && a.status !== "excused";
    const openA = live.filter((a) => active(a) && !isMissingLike(a));
    const openT = tasks.filter((k) => !k.completed);
    const byP = <X extends { priority: Assignment["priority"] }>(l: X[]) => [...l].sort((x, y) => rank(x.priority) - rank(y.priority));
    const onDay = (d: DateTime | null, day: DateTime) => !!d && d.hasSame(day, "day");
    const dayGroups = (from: DateTime, to: DateTime) => {
      const out: Group[] = [];
      for (let d = from.startOf("day"); d <= to; d = d.plus({ days: 1 })) {
        const isToday = d.hasSame(now, "day");
        const isTomorrow = d.hasSame(now.plus({ days: 1 }), "day");
        const g: Group = {
          key: d.toISODate()!,
          title: isToday ? "Today" : isTomorrow ? "Tomorrow" : d.toFormat("EEEE"),
          date: isToday ? "" : isTomorrow ? d.toFormat("cccc, LLL d") : d.toFormat("LLL d"),
          highlight: isToday,
          assignments: byP(openA.filter((a) => onDay(aDue(a), d))),
          tasks: byP(openT.filter((k) => onDay(tDue(k), d))),
        };
        if (g.assignments.length + g.tasks.length) out.push(g);
      }
      return out;
    };
    const weekEnd = now.endOf("week");
    const nextEnd = weekEnd.plus({ weeks: 1 });
    const thisWeek = dayGroups(now, weekEnd);
    const nextWeek = dayGroups(weekEnd.plus({ days: 1 }).startOf("day"), nextEnd);
    const weeks = new Map<string, Group>();
    const weekOf = (d: DateTime) => {
      const s = d.startOf("week");
      const key = s.toISODate()!;
      if (!weeks.has(key)) weeks.set(key, { key, title: `Week of ${s.toFormat("LLL d")}`, date: `${s.toFormat("LLL d")} to ${s.endOf("week").toFormat("LLL d")}`, assignments: [], tasks: [] });
      return weeks.get(key)!;
    };
    for (const a of openA) {
      const d = aDue(a);
      if (d && d > nextEnd) weekOf(d).assignments.push(a);
    }
    for (const k of openT) {
      const d = tDue(k);
      if (d && d > nextEnd) weekOf(d).tasks.push(k);
    }
    const later = [...weeks.values()].sort((x, y) => x.key.localeCompare(y.key)).map((g) => ({ ...g, assignments: byP(g.assignments), tasks: byP(g.tasks) }));
    const undA = byP(openA.filter((a) => !a.dueAt));
    const undT = byP(openT.filter((k) => !k.dueAt));
    if (undA.length + undT.length) later.push({ key: "undated", title: "No due date", date: "Anytime", assignments: undA, tasks: undT });
    const everything = [...thisWeek, ...nextWeek, ...later];
    const count = (gs: Group[]) => gs.reduce((n, g) => n + g.assignments.length + g.tasks.length, 0);

    const missingAll = assignments.filter(isMissingLike);
    const overdueTasks = openT.filter((k) => {
      const d = tDue(k);
      return !!d && d < now.startOf("day");
    });
    const missingByClass = [...missingAll.reduce((m, a) => {
      if (!m.has(a.courseId)) m.set(a.courseId, { key: a.courseId, title: className(a.course), color: a.course?.color, items: [] as Assignment[] });
      m.get(a.courseId)!.items.push(a);
      return m;
    }, new Map<string, { key: string; title: string; color?: string; items: Assignment[] }>()).values()].sort((x, y) => y.items.length - x.items.length || x.title.localeCompare(y.title));
    const done = [
      ...live.filter((a) => a.status === "completed").map((a) => ({ kind: "a" as const, a, at: a.completedAt ?? a.submittedAt ?? "" })),
      ...tasks.filter((k) => k.completed).map((k) => ({ kind: "t" as const, k, at: k.completedAt ?? "" })),
    ].sort((x, y) => y.at.localeCompare(x.at));
    const dueToday = openA.filter((a) => aDue(a)?.hasSame(now, "day")).length + openT.filter((k) => tDue(k)?.hasSame(now, "day")).length;
    const missingCount = live.filter((a) => isMissingLike(a) && active(a)).length + overdueTasks.length;

    // Work hours: the next seven days, from estimates or a guess by points.
    const today = now.toISODate()!;
    const taskPlan = new Map(plan.filter((p) => p.kind === "task").map((p) => [p.id, p.plannedFor]));
    const items: WorkItem[] = [
      ...live.filter(active).map((a): WorkItem => {
        const x = a as Assignment & { estimateMinutes?: number | null; plannedFor?: string | null };
        return { kind: "assignment", id: a.id, title: a.name, course: null, color: null, due: aDue(a)?.toISODate() ?? null, planned: x.plannedFor ?? null, minutes: x.estimateMinutes ?? guessMinutes(a.pointsPossible), estimated: x.estimateMinutes != null, priority: a.priority ?? null };
      }),
      ...openT.map((k): WorkItem => ({ kind: "task", id: k.id, title: k.title, course: null, color: null, due: k.dueAt ? DateTime.fromISO(k.dueAt, { zone: "utc" }).setZone(tz).toISODate() : null, planned: taskPlan.get(k.id) ?? null, minutes: k.estimateMinutes ?? 25, estimated: k.estimateMinutes != null, priority: k.priority })),
    ];
    const minutes = workload(items, today, 7).reduce((n, d) => n + d.minutes, 0);
    const workMinutes = minutes < 15 ? 0 : minutes < 60 ? Math.round(minutes / 5) * 5 : Math.round(minutes / 30) * 30;

    const planRows = plan
      .filter((p) => p.plannedFor === today)
      .sort((a, b) => a.position - b.position)
      .map((p) => (p.kind === "assignment" ? { kind: "a" as const, a: assignments.find((a) => a.id === p.id) } : { kind: "t" as const, k: tasks.find((k) => k.id === p.id) }))
      .filter((r) => (r.kind === "a" ? r.a && r.a.status !== "completed" : r.k && !r.k.completed));
    const planMinutes = planRows.reduce((n, r) => n + ((r.kind === "a" ? (r.a as { estimateMinutes?: number | null }).estimateMinutes : r.k!.estimateMinutes) ?? 30), 0);

    return {
      groups: { todo: thisWeek, next: nextWeek, later: everything } as Record<string, Group[]>,
      counts: { todo: count(thisWeek), next: count(nextWeek), later: count(everything) } as Record<string, number>,
      missingByClass,
      overdueTasks,
      missingAll,
      done,
      dueToday,
      missingCount,
      workMinutes,
      planRows,
      planMinutes,
      doneThisWeek: countDoneThisWeek(assignments as never, tasks as never, tz),
      starredA: live.filter((a) => a.starred),
      starredT: tasks.filter((k) => k.starred),
    };
  }, [assignments, tasks, tz, plan, now.toISODate()]); // eslint-disable-line react-hooks/exhaustive-deps

  // A small burst when the last thing due today is checked off.
  const [burst, setBurst] = useState(0);
  const lastDue = useRef<number | null>(null);
  useEffect(() => {
    const prev = lastDue.current;
    lastDue.current = data.dueToday;
    if (prev && prev > 0 && data.dueToday === 0) setBurst(Date.now());
  }, [data.dueToday]);

  const teachers = useMemo(() => {
    const unread = threads.filter((x) => x.workflowState === "unread").map((x) => ({ id: `m:${x.id}`, title: x.subject || "Message", from: x.participants?.[0] ?? "Teacher", course: null as string | null, go: () => router.push({ pathname: "/inbox/[id]", params: { id: x.id } }) }));
    const fresh = topics
      .filter((x) => x.isAnnouncement && x.postedAt && DateTime.fromISO(x.postedAt) > now.minus({ days: 2 }))
      .map((x) => ({ id: `t:${x.id}`, title: x.title, from: x.authorName ?? "Announcement", course: className(x.course), go: () => router.push({ pathname: "/update/[id]", params: { id: x.id } }) }));
    return [...unread, ...fresh];
  }, [threads, topics]); // eslint-disable-line react-hooks/exhaustive-deps

  const switchTab = (v: Tab) => {
    Haptics.selectionAsync();
    LayoutAnimation.configureNext(LayoutAnimation.create(200, "easeInEaseOut", "opacity"));
    setTab(v);
  };
  const sync = async () => {
    setSyncing(true);
    await syncCanvas().catch(() => {});
    setSyncing(false);
  };
  const late = new Date().getHours() >= 21;
  const flame = !progress ? null : progress.streak === 0 ? t.tertiary : progress.streakAtRisk ? t.tertiary : t.orange;
  const initials = (me?.name || me?.email || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  const syncFailing = !!canvas?.lastSyncError;
  const groups = tab === "todo" || tab === "next" || tab === "later" ? data.groups[tab] : [];

  return (
    <Backdrop>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 6 }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.label} />} showsVerticalScrollIndicator={false}>
        {/* Top bar: search, notifications, account (the website's top bar). */}
        <View style={styles.topBar}>
          <PressScale style={{ flex: 1 }} onPress={() => router.push({ pathname: "/lists", params: { view: "upcoming" } })} accessibilityRole="search" accessibilityLabel="Search or ask Docket">
            <Glass kind="chrome" r={999} style={styles.search}>
              <Icon name="magnifyingglass" size={16} tintColor={t.secondary} />
              <T v="body" c="secondary" numberOfLines={1}>
                Search or ask
              </T>
            </Glass>
          </PressScale>
          <PressScale onPress={() => router.push("/inbox")} accessibilityLabel={teachers.length ? `${teachers.length} unread notifications` : "Notifications"}>
            <Glass kind="chrome" interactive r={22} style={styles.round}>
              <Icon name="bell" size={18} tintColor={t.label} />
              {teachers.length ? (
                <View style={[styles.badge, { backgroundColor: t.red }]}>
                  <Text style={styles.badgeText}>{teachers.length}</Text>
                </View>
              ) : null}
            </Glass>
          </PressScale>
          <PressScale onPress={() => router.push("/more/settings")} accessibilityLabel="Your account">
            <Glass kind="chrome" interactive r={22} style={styles.round}>
              <T v="subhead" style={{ fontWeight: "700" }}>
                {initials || "?"}
              </T>
            </Glass>
          </PressScale>
        </View>

        {syncFailing ? (
          <Glass r={radius.xl} tint={`${t.red}1F`} style={[styles.alert, { borderColor: `${t.red}55` }]}>
            <View style={[styles.alertIcon, { backgroundColor: t.red }]}>
              <Icon name="exclamationmark.triangle" size={15} weight="semibold" tintColor="#fff" />
            </View>
            <T v="subhead" c="red" style={{ flex: 1, fontWeight: "600" }} numberOfLines={2}>
              Canvas sync is failing
            </T>
            <PressScale onPress={sync} disabled={syncing} accessibilityLabel="Try syncing again">
              <Glass kind="chrome" interactive r={18} style={styles.alertBtn}>
                <Icon name="arrow.clockwise" size={15} tintColor={t.label} />
              </Glass>
            </PressScale>
            <PressScale onPress={() => router.push("/more/canvas")} accessibilityLabel="Fix">
              <View style={[styles.fix, { backgroundColor: t.red }]}>
                <Text style={styles.fixText}>Fix</Text>
              </View>
            </PressScale>
          </Glass>
        ) : courses.length === 0 ? (
          <PressScale onPress={() => router.push("/connect-canvas")}>
            <Glass r={radius.xl} style={styles.alert}>
              <View style={[styles.alertIcon, { backgroundColor: t.accent }]}>
                <Icon name="link" size={15} weight="semibold" tintColor={t.onAccent} />
              </View>
              <T v="subhead" style={{ flex: 1, fontWeight: "600" }}>
                Connect Canvas
              </T>
              <Icon name="chevron.right" size={13} tintColor={t.tertiary} />
            </Glass>
          </PressScale>
        ) : null}

        {/* The greeting */}
        <Glass r={radius.xl} style={styles.hero}>
          <T v="caption" c="accent" style={styles.eyebrow}>
            {(toXmas > 0 ? `${now.toFormat("cccc, LLLL d")} · ${toXmas} ${toXmas === 1 ? "day" : "days"} to Christmas` : now.toFormat("cccc, LLLL d")).toUpperCase()}
          </T>
          <T v="largeTitle" style={styles.greeting}>{`${greeting}${firstName ? `, ${firstName}` : ""}`}</T>
          {data.dueToday + data.missingCount + data.doneThisWeek > 0 || data.counts.todo > 0 ? (
            <View style={styles.stats}>
              <Stat value={data.dueToday} label="due today" onPress={() => switchTab("todo")} />
              {data.missingCount > 0 ? <Stat value={data.missingCount} label="missing" alert onPress={() => switchTab("missing")} /> : null}
              {data.workMinutes ? <Stat value={formatMinutes(data.workMinutes)} label="of work" onPress={() => router.push("/plan")} /> : null}
            </View>
          ) : null}
          <View style={styles.actions}>
            {data.missingCount > 0 ? (
              <PressScale onPress={() => router.push("/catch-up")} accessibilityRole="button">
                <View style={[styles.pill, { backgroundColor: t.red }]}>
                  <Text style={styles.pillSolid}>Catch up</Text>
                </View>
              </PressScale>
            ) : null}
            <PressScale onPress={() => router.push({ pathname: "/plan", params: { mode: late ? "tomorrow" : "tonight" } })} accessibilityRole="button">
              <Glass kind="chrome" interactive r={999} style={styles.pillGlass}>
                <Icon name={late ? "moon" : "clock"} size={14} tintColor={t.label} />
                <T v="subhead" style={{ fontWeight: "500" }}>
                  {late ? "Plan tomorrow" : "Plan tonight"}
                </T>
              </Glass>
            </PressScale>
            <View style={{ flex: 1 }} />
            {enabled && progress && flame ? (
              <Pressable onPress={() => router.push("/rewards")} hitSlop={8} style={styles.flame} accessibilityRole="button" accessibilityLabel={`${progress.streak} day streak, ${progress.levelTitle}, level ${progress.level}. Open Rewards`}>
                <Icon name="flame.fill" size={20} tintColor={flame} />
                <T v="title3" style={{ fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                  {String(progress.streak)}
                </T>
              </Pressable>
            ) : null}
          </View>
        </Glass>

        <View style={{ marginTop: 12 }}>
          <WhatsNextCard />
        </View>

        {/* The week, in one card */}
        <Glass r={radius.xl} style={styles.listCard}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.tabs, { backgroundColor: t.fill }]}>
            {HORIZONS.map((h) => (
              <TabBtn key={h.value} on={tab === h.value} label={h.short} count={data.counts[h.value] || undefined} onPress={() => switchTab(h.value)} />
            ))}
            <TabBtn on={tab === "missing"} label="Missing" count={data.missingCount || undefined} alert onPress={() => switchTab("missing")} />
            <TabBtn on={tab === "completed"} label="Done" onPress={() => switchTab("completed")} />
          </ScrollView>

          {tab === "todo" && groups.length === 0 ? (
            <WeekDone finished={data.doneThisWeek} missing={data.missingCount} next={data.counts.next} onNext={() => switchTab("next")} onCatchUp={() => router.push("/catch-up")} onFinished={() => switchTab("completed")} />
          ) : tab === "next" || tab === "later" || tab === "todo" ? (
            groups.length === 0 ? (
              <Empty text={HORIZONS.find((h) => h.value === tab)!.empty} action="Add a task" onAction={() => router.push("/new-task")} />
            ) : (
              groups.map((g, i) => (
                <View key={g.key} style={[styles.section, i < groups.length - 1 && { borderBottomColor: t.separator, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                  <DayHeader title={g.title} date={g.date} count={g.assignments.length + g.tasks.length} accent={g.highlight} />
                  {g.assignments.map((a) => (
                    <AssignmentRow key={a.id} a={a} showDay={g.title.startsWith("Week of") || g.key === "undated"} />
                  ))}
                  {g.tasks.map((k) => (
                    <TaskRow key={k.id} task={k} showDay={g.title.startsWith("Week of") || g.key === "undated"} />
                  ))}
                </View>
              ))
            )
          ) : tab === "missing" ? (
            data.missingAll.length + data.overdueTasks.length === 0 ? (
              <Empty text="Nothing missing. Everything is turned in, excused or not due yet." />
            ) : (
              <>
                {data.missingByClass.map((g) => (
                  <View key={g.key} style={[styles.section, { borderBottomColor: t.separator, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                    <DayHeader title={g.title} date="" count={g.items.length} color={g.color} />
                    {g.items.map((a) => (
                      <AssignmentRow key={a.id} a={a} showDay hideClass />
                    ))}
                  </View>
                ))}
                {data.overdueTasks.length ? (
                  <View style={styles.section}>
                    <DayHeader title="Your tasks" date="Past their date" count={data.overdueTasks.length} />
                    {data.overdueTasks.map((k) => (
                      <TaskRow key={k.id} task={k} showDay />
                    ))}
                  </View>
                ) : null}
              </>
            )
          ) : data.done.length === 0 ? (
            <Empty text="Nothing finished yet." />
          ) : (
            <View style={{ paddingTop: 6 }}>
              {data.done.slice(0, 60).map((r) => (r.kind === "a" ? <AssignmentRow key={r.a.id} a={r.a} showDay /> : <TaskRow key={r.k.id} task={r.k} showDay />))}
            </View>
          )}
        </Glass>

        {data.planRows.length ? (
          <Panel symbol="clock" color={t.accent} title={now.hour >= 15 ? "Tonight's plan" : "Today's plan"} count={data.planRows.length} action={`About ${formatMinutes(data.planMinutes)} · Edit`} onAction={() => router.push("/plan")}>
            {data.planRows.map((r) => (r.kind === "a" ? <AssignmentRow key={r.a!.id} a={r.a!} /> : <TaskRow key={r.k!.id} task={r.k!} />))}
          </Panel>
        ) : null}
        {data.starredA.length + data.starredT.length ? (
          <Panel symbol="star.fill" color={t.gold} title="Starred" count={data.starredA.length + data.starredT.length}>
            {data.starredA.slice(0, 5).map((a) => (
              <AssignmentRow key={a.id} a={a} showDay />
            ))}
            {data.starredT.slice(0, 5).map((k) => (
              <TaskRow key={k.id} task={k} showDay />
            ))}
          </Panel>
        ) : null}
        {teachers.length ? (
          <Panel symbol="envelope" color={t.accent} title="From your teachers" count={teachers.length} action="Inbox" onAction={() => router.push("/inbox")}>
            {teachers.slice(0, 3).map((i) => (
              <Pressable key={i.id} onPress={i.go} style={({ pressed }) => [styles.teacher, pressed && { backgroundColor: t.platter }]}>
                <View style={[styles.unread, { backgroundColor: t.accent }]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="subhead" numberOfLines={1} style={{ fontWeight: "600" }}>
                    {i.title}
                  </T>
                  <T v="caption" c="secondary" numberOfLines={1}>{`${i.from}${i.course ? ` · ${i.course}` : ""}`}</T>
                </View>
              </Pressable>
            ))}
          </Panel>
        ) : null}
      </ScrollView>
      <View pointerEvents="box-none" style={[styles.fabWrap, { bottom: insets.bottom + 70 }]}>
        <PressScale onPress={() => router.push("/new-task")} accessibilityRole="button" accessibilityLabel="New task">
          <Glass kind="chrome" interactive r={30} tint={t.accent} style={styles.fab}>
            <Icon name="plus" size={24} weight="semibold" tintColor={t.onAccent} />
          </Glass>
        </PressScale>
      </View>
      <Celebrate fire={burst} colors={[t.accent, t.gold, t.green, "#ffffff"]} />
    </Backdrop>
  );
}

function Stat({ value, label, alert, onPress }: { value: number | string; label: string; alert?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={[styles.stat, alert && { backgroundColor: `${t.red}1A` }]} accessibilityRole="button" accessibilityLabel={`${value} ${label}`}>
      <T v="callout" style={{ fontWeight: "700", fontVariant: ["tabular-nums"], color: alert ? t.red : t.label }}>
        {String(value)}
      </T>
      <T v="subhead" style={{ color: alert ? t.red : t.secondary, fontWeight: alert ? "500" : "400" }}>
        {label}
      </T>
    </Pressable>
  );
}

function TabBtn({ on, label, count, alert, onPress }: { on: boolean; label: string; count?: number; alert?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={[styles.tab, on && { backgroundColor: t.selected }]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
      <T v="subhead" style={{ fontWeight: on ? "600" : "500" }} c={on ? "label" : "secondary"}>
        {label}
      </T>
      {count ? (
        alert ? (
          <View style={[styles.countPill, { backgroundColor: `${t.red}1F` }]}>
            <Text style={{ color: t.red, fontSize: 13, fontWeight: "700" }}>{count}</Text>
          </View>
        ) : (
          <T v="caption" c="tertiary" style={{ fontWeight: "500", fontVariant: ["tabular-nums"] }}>
            {String(count)}
          </T>
        )
      ) : null}
    </Pressable>
  );
}

function DayHeader({ title, date, count, accent, color }: { title: string; date: string; count: number; accent?: boolean; color?: string }) {
  const t = useTheme();
  return (
    <View style={styles.dayHead}>
      {color ? <View style={[styles.classDot, { backgroundColor: color }]} /> : null}
      <T v="headline" style={{ color: accent ? t.accent : t.label, flexShrink: 1 }} numberOfLines={1}>
        {title}
      </T>
      {date ? (
        <T v="footnote" c="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
          {date}
        </T>
      ) : null}
      <View style={{ flex: 1 }} />
      <T v="footnote" c="tertiary" style={{ fontWeight: "500", fontVariant: ["tabular-nums"] }}>
        {String(count)}
      </T>
    </View>
  );
}

function Empty({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.empty}>
      <T v="callout" style={{ fontWeight: "500", textAlign: "center" }}>
        {text}
      </T>
      {action && onAction ? (
        <PressScale onPress={onAction}>
          <Glass kind="chrome" interactive r={999} style={styles.pillGlass}>
            <T v="footnote" style={{ fontWeight: "600" }}>
              {action}
            </T>
          </Glass>
        </PressScale>
      ) : null}
    </View>
  );
}

/** The website's WeekDone: the empty week is the reward. */
function WeekDone({ finished, missing, next, onNext, onCatchUp, onFinished }: { finished: number; missing: number; next: number; onNext: () => void; onCatchUp: () => void; onFinished: () => void }) {
  const t = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(400)} style={styles.weekDone}>
      <Animated.View entering={ZoomIn.duration(450)} style={[styles.doneRing, { backgroundColor: `${t.green}26` }]}>
        <Icon name="checkmark" size={28} weight="bold" tintColor={t.green} />
      </Animated.View>
      <T v="title2" style={{ fontWeight: "700", marginTop: 18, textAlign: "center" }}>
        {"You're done for the week"}
      </T>
      <T v="subhead" c="secondary" style={{ marginTop: 6, textAlign: "center", lineHeight: 21 }}>
        {`${finished > 0 ? `${finished} thing${finished === 1 ? "" : "s"} finished this week. ` : "Nothing left due through Sunday. "}${missing > 0 ? `When you're ready, ${missing} missing ${missing === 1 ? "thing is" : "things are"} waiting in Catch up.` : "Enjoy it."}`}
      </T>
      <View style={styles.doneActions}>
        {missing > 0 ? (
          <PressScale onPress={onCatchUp}>
            <View style={[styles.pill, { backgroundColor: t.red, height: 40 }]}>
              <Text style={styles.pillSolid}>{`Catch up on ${missing}`}</Text>
            </View>
          </PressScale>
        ) : null}
        {next > 0 ? (
          <PressScale onPress={onNext}>
            <Glass kind="chrome" interactive r={999} style={[styles.pillGlass, { height: 40 }]}>
              <T v="subhead" style={{ fontWeight: "600" }}>
                Next week
              </T>
              <T v="subhead" c="tertiary">
                {String(next)}
              </T>
            </Glass>
          </PressScale>
        ) : null}
        {finished > 0 ? (
          <Pressable onPress={onFinished} style={[styles.pillGlass, { height: 40 }]}>
            <T v="subhead" c="secondary" style={{ fontWeight: "600" }}>
              See what you finished
            </T>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

function Panel({ symbol, color, title, count, action, onAction, children }: { symbol: IconName; color: string; title: string; count: number; action?: string; onAction?: () => void; children: React.ReactNode }) {
  return (
    <Glass r={radius.xl} style={styles.panel}>
      <View style={styles.panelHead}>
        <Icon name={symbol} size={14} tintColor={color} />
        <T v="subhead" style={{ fontWeight: "600" }}>
          {title}
        </T>
        <T v="footnote" c="tertiary" style={{ fontWeight: "500" }}>
          {String(count)}
        </T>
        <View style={{ flex: 1 }} />
        {action && onAction ? (
          <Pressable onPress={onAction} hitSlop={8}>
            <T v="footnote" c="accent" style={{ fontWeight: "500" }}>
              {action}
            </T>
          </Pressable>
        ) : null}
      </View>
      {children}
    </Glass>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 14, paddingBottom: 160, gap: 12 },
  topBar: { flexDirection: "row", alignItems: "center", gap: 8 },
  search: { height: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14 },
  round: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 0, right: 0, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: "center", justifyContent: "center" },
  badgeText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  alert: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: "transparent" },
  alertIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  alertBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  fix: { height: 36, paddingHorizontal: 16, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  fixText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  hero: { padding: 18, gap: 6 },
  eyebrow: { fontWeight: "700", lineHeight: 17 },
  greeting: { fontWeight: "700", letterSpacing: -0.6, fontSize: 30, lineHeight: 36 },
  stats: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4, marginLeft: -8, marginTop: 2 },
  stat: { flexDirection: "row", alignItems: "baseline", gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  pill: { height: 38, paddingHorizontal: 16, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  pillSolid: { color: "#fff", fontSize: 15, fontWeight: "600" },
  pillGlass: { height: 38, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  flame: { flexDirection: "row", alignItems: "center", gap: 4 },
  listCard: { padding: 8 },
  tabs: { flexDirection: "row", padding: 3, borderRadius: 999, gap: 2 },
  tab: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 999 },
  countPill: { paddingHorizontal: 6, borderRadius: 999, minWidth: 18, alignItems: "center" },
  section: { paddingBottom: 4 },
  dayHead: { flexDirection: "row", alignItems: "baseline", gap: 8, paddingHorizontal: 10, paddingTop: 16, paddingBottom: 4 },
  classDot: { width: 10, height: 10, borderRadius: 5, alignSelf: "center" },
  empty: { alignItems: "center", gap: 16, paddingHorizontal: 20, paddingVertical: 44 },
  weekDone: { alignItems: "center", paddingHorizontal: 20, paddingTop: 40, paddingBottom: 32 },
  doneRing: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  doneActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 22 },
  panel: { paddingBottom: 6 },
  panelHead: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  teacher: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  unread: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  fabWrap: { position: "absolute", right: 18 },
  fab: { width: 58, height: 58, alignItems: "center", justifyContent: "center" },
});
