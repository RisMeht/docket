import { useMemo, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Icon } from "../../../components/icon";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { Card, GlassPill, ListCard, Pill, Ring, SectionHeader, withAlpha } from "../../../components/ui";
import { TabToolbar } from "../../../components/header";
import { Backdrop } from "../../../components/wallpaper";
import { useStore } from "../../../lib/store";
import { useInbox, htmlToPlain } from "../../../lib/inbox";
import { useRewards } from "../../../lib/rewards";
import { dayDiff, formatTime, fullDate, greeting, shortStamp, startOfDay } from "../../../lib/dates";
import { className, isDone, isLate, whatsNext, type NextPick } from "../../../lib/work";
import { type, useTheme } from "../../../lib/theme";
import type { Assignment, Task } from "../../../lib/types";

const weekday = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });

/*
 * Today answers three questions, in order: what should I do now (Up next),
 * how is today going (Your day), and what's coming (the week). Catch up
 * appears only when something slipped, updates only when there are some.
 */
export default function Today() {
  const t = useTheme();
  const { me, assignments, tasks, courses, refreshing, refresh, error } = useStore();
  const inbox = useInbox();
  const [opened] = useState(Date.now);
  const { progress, enabled } = useRewards();

  const v = useMemo(() => {
    const live = assignments.filter((a) => !a.hidden);
    const today = live.filter((a) => a.dueAt && dayDiff(a.dueAt) === 0);
    const todayTasks = tasks.filter((k) => (k.dueAt ? dayDiff(k.dueAt) === 0 : !k.completed));
    const missing = live.filter(isLate).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
    const lateTasks = tasks.filter((k) => !k.completed && k.dueAt && dayDiff(k.dueAt) < 0);
    const doneToday = today.filter(isDone).length + todayTasks.filter((k) => k.completed).length;
    const totalToday = today.length + todayTasks.length;
    const soon = live
      .filter((a) => a.dueAt && dayDiff(a.dueAt) >= 1 && dayDiff(a.dueAt) <= 3 && !isDone(a))
      .sort((x, y) => x.dueAt!.localeCompare(y.dueAt!));
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = startOfDay(new Date());
      d.setDate(d.getDate() + i);
      const count =
        live.filter((a) => a.dueAt && dayDiff(a.dueAt) === i && !isDone(a)).length + tasks.filter((k) => k.dueAt && !k.completed && dayDiff(k.dueAt) === i).length;
      return { date: d, count };
    });
    const sortDay = <T extends { done: boolean; at: string }>(xs: T[]) => xs.sort((x, y) => Number(x.done) - Number(y.done) || x.at.localeCompare(y.at));
    const list = sortDay([
      ...today.map((a) => ({ kind: "a" as const, a, done: isDone(a), at: a.dueAt! })),
      ...todayTasks.map((k) => ({ kind: "t" as const, k, done: k.completed, at: k.dueAt ?? "" })),
    ]);
    return { list, missing, lateTasks, doneToday, totalToday, soon, days };
  }, [assignments, tasks]);

  const picks = useMemo(() => whatsNext(assignments, tasks, courses, me?.timezone ?? ""), [assignments, tasks, courses, me?.timezone]);

  const updates = useMemo(() => {
    const unread = inbox.threads.filter((x) => x.workflowState === "unread").map((x) => ({ id: x.id, kind: "m" as const, title: x.subject || "Message", who: x.participants[0] ?? x.contextName ?? "Canvas", body: x.preview ?? "", at: x.lastMessageAt, color: x.course?.color }));
    const recent = inbox.topics
      .filter((x) => x.postedAt && opened - new Date(x.postedAt).getTime() < 3 * 86_400_000)
      .map((x) => ({ id: x.id, kind: "u" as const, title: x.title, who: className(x.course), body: htmlToPlain(x.message ?? "").replace(/\s+/g, " "), at: x.postedAt, color: x.course.color }));
    return [...unread, ...recent].sort((x, y) => (y.at ?? "").localeCompare(x.at ?? "")).slice(0, 3);
  }, [inbox.threads, inbox.topics, opened]);

  const first = me?.name?.split(" ")[0];
  const left = v.totalToday - v.doneToday;

  return (
    <Backdrop>
      <TabToolbar onAdd={() => router.push("/new-task")} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => {
          await Promise.all([refresh(), inbox.load(true).catch(() => {})]);
        }} />}
      >
        <Text style={[type.subhead, styles.lede, { color: t.secondary }]}>
          {fullDate(new Date())}
          {first ? `  ·  ${greeting()}, ${first}` : ""}
        </Text>

        {error ? (
          <Card style={styles.block} tint={withAlpha(t.gold.startsWith("#") ? t.gold : "#a86a00", 0.12)}>
            <Text style={[type.footnote, { color: t.label }]}>{`Showing what Docket last saw. ${error}`}</Text>
          </Card>
        ) : null}

        <UpNext picks={picks} assignments={assignments} tasks={tasks} />

        <YourDay done={v.doneToday} total={v.totalToday} left={left} streak={enabled ? progress?.streak : undefined} atRisk={progress?.streakAtRisk} level={enabled ? progress?.level : undefined} levelProgress={progress?.levelProgress} />

        {v.missing.length + v.lateTasks.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title="Catch up" count={v.missing.length + v.lateTasks.length} color={t.red} action={v.missing.length > 3 ? "See all" : undefined} onAction={() => router.navigate({ pathname: "/assignments", params: { view: "missing" } })} />
            <ListCard inset={54}>
              {v.missing.slice(0, 3).map((a) => (
                <AssignmentRow key={a.id} a={a} showDay compact />
              ))}
              {v.lateTasks.slice(0, 2).map((k) => (
                <TaskRow key={k.id} task={k} showDay compact />
              ))}
            </ListCard>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionHeader title="Due today" count={v.list.length ? left : undefined} />
          {v.list.length ? (
            <ListCard inset={54}>
              {v.list.map((x) => (x.kind === "a" ? <AssignmentRow key={x.a.id} a={x.a} /> : <TaskRow key={x.k.id} task={x.k} />))}
            </ListCard>
          ) : (
            <Card>
              <View style={styles.quiet}>
                <Icon name="sun.max" size={20} tintColor={t.accent} />
                <Text style={[type.callout, { color: t.secondary, flex: 1 }]}>Nothing is due today. A good day to get ahead.</Text>
              </View>
            </Card>
          )}
        </View>

        <View style={styles.section}>
          <SectionHeader title="This week" action="Calendar" onAction={() => router.navigate("/calendar")} />
          <Card padded={false}>
            <View style={styles.week}>
              {v.days.map(({ date, count }, i) => (
                <Pressable
                  key={i}
                  onPress={() => router.navigate({ pathname: "/calendar", params: { date: date.toISOString() } })}
                  style={styles.day}
                  accessibilityRole="button"
                  accessibilityLabel={`${i === 0 ? "Today" : date.toDateString()}: ${count ? `${count} due` : "nothing due"}`}
                >
                  <Text style={[type.caption2, { color: i === 0 ? t.accent : t.tertiary }]}>{weekday.format(date)}</Text>
                  <View style={[styles.dayNum, i === 0 && { backgroundColor: t.accent }]}>
                    <Text style={[type.headline, type.num, { color: i === 0 ? t.onAccent : count ? t.label : t.tertiary }]}>{date.getDate()}</Text>
                  </View>
                  <View style={styles.dots}>
                    {Array.from({ length: Math.min(count, 3) }, (_, k) => (
                      <View key={k} style={[styles.load, { backgroundColor: count >= 4 ? t.red : t.accent }]} />
                    ))}
                  </View>
                </Pressable>
              ))}
            </View>
            {v.soon.length ? (
              <View style={[styles.soon, { borderTopColor: t.separator }]}>
                {v.soon.slice(0, 3).map((a) => (
                  <AssignmentRow key={a.id} a={a} showDay compact />
                ))}
              </View>
            ) : null}
          </Card>
        </View>

        {updates.length ? (
          <View style={styles.section}>
            <SectionHeader title="Updates" action="Inbox" onAction={() => router.navigate("/inbox")} />
            <ListCard inset={16}>
              {updates.map((u) => (
                <Pressable
                  key={u.id}
                  onPress={() => router.push(u.kind === "m" ? { pathname: "/inbox/[id]", params: { id: u.id } } : { pathname: "/update/[id]", params: { id: u.id } })}
                  style={({ pressed }) => [styles.update, pressed && { backgroundColor: t.platter }]}
                >
                  <View style={styles.updateTop}>
                    <Icon name={u.kind === "m" ? "envelope.fill" : "megaphone.fill"} size={12} tintColor={u.color ?? t.accent} />
                    <Text numberOfLines={1} style={[type.footnote, { color: t.secondary, fontWeight: "600", flex: 1 }]}>
                      {u.who}
                    </Text>
                    {u.at ? <Text style={[type.footnote, { color: t.tertiary }]}>{shortStamp(u.at)}</Text> : null}
                  </View>
                  <Text numberOfLines={1} style={[type.headline, { color: t.label }]}>
                    {u.title}
                  </Text>
                  <Text numberOfLines={2} style={[type.subhead, { color: t.secondary }]}>
                    {u.body}
                  </Text>
                </Pressable>
              ))}
            </ListCard>
          </View>
        ) : null}
      </ScrollView>
    </Backdrop>
  );
}

/** What's next: the one thing worth doing now, why, and what comes after. */
function UpNext({ picks, assignments, tasks }: { picks: NextPick[]; assignments: Assignment[]; tasks: Task[] }) {
  const t = useTheme();
  const { setAssignmentDone, setTaskDone } = useStore();
  const pick = picks[0];

  if (!pick) {
    return (
      <Card style={styles.block}>
        <View style={styles.caught}>
          <View style={[styles.caughtIcon, { backgroundColor: t.greenSoft }]}>
            <Icon name="checkmark.seal.fill" size={26} tintColor={t.green} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.title3, { color: t.label }]}>{"You're all caught up"}</Text>
            <Text style={[type.subhead, { color: t.secondary }]}>Nothing needs you for the next two weeks. Enjoy it.</Text>
          </View>
        </View>
      </Card>
    );
  }

  const it = pick.item;
  const a = it.kind === "assignment" ? assignments.find((x) => x.id === it.id) : undefined;
  const k = it.kind === "task" ? tasks.find((x) => x.id === it.id) : undefined;
  const tone = pick.tone === "danger" ? t.red : pick.tone === "warning" ? t.gold : t.accent;
  const color = it.color ?? t.accent;
  const due = it.due ? new Date(it.due) : null;
  const dueText = due ? `${dayDiff(due.toISOString()) === 0 ? "Today" : dayDiff(due.toISOString()) === 1 ? "Tomorrow" : due.toLocaleDateString(undefined, { weekday: "long" })} at ${formatTime(due.toISOString())}` : "No due date";
  const open = () => (it.kind === "assignment" ? router.push({ pathname: "/assignment/[id]", params: { id: it.id } }) : router.push({ pathname: "/task/[id]", params: { id: it.id } }));
  const done = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const p = a ? setAssignmentDone(a.id, true) : k ? setTaskDone(k.id, true) : Promise.resolve();
    p.catch((e: Error) => Alert.alert("Couldn't update", e.message));
  };

  return (
    <Card style={styles.block} padded={false}>
      <View style={[styles.glow, { backgroundColor: withAlpha(color, 0.09) }]} />
      <View style={styles.nextBody}>
        <View style={styles.nextTop}>
          <View style={styles.nextLabel}>
            <Icon name="sparkles" size={13} tintColor={t.accent} weight="semibold" />
            <Text style={[type.footnote, { color: t.accent, fontWeight: "700" }]}>Up next</Text>
          </View>
          {pick.when ? <Pill label={pick.when} color={tone} /> : null}
        </View>
        <Pressable onPress={open} accessibilityRole="button" accessibilityHint="Opens it" style={{ gap: 6 }}>
          <View style={styles.classLine}>
            <View style={[styles.classDot, { backgroundColor: color }]} />
            <Text numberOfLines={1} style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>
              {it.course ?? "Your task"}
            </Text>
          </View>
          <Text numberOfLines={3} style={[type.title2, { color: t.label }]}>
            {it.title}
          </Text>
          <Text style={[type.subhead, { color: pick.tone === "danger" ? t.red : t.secondary }]}>
            {dueText}
            {it.how && it.kind === "assignment" ? `  ·  ${it.how}` : ""}
          </Text>
        </Pressable>
        <Text style={[type.callout, { color: t.secondary, marginTop: 10 }]}>{pick.reason}</Text>
        <View style={styles.nextActions}>
          {it.turnIn && a ? (
            <GlassPill prominent symbol="arrow.up.doc" title="Turn in" onPress={() => router.push({ pathname: "/turn-in/[id]", params: { id: a.id } })} style={{ flex: 1 }} />
          ) : (
            <GlassPill prominent symbol="arrow.right" title="Open" onPress={open} style={{ flex: 1 }} />
          )}
          <GlassPill symbol="checkmark" title="Done" onPress={done} style={{ flex: 1 }} />
        </View>
      </View>
      {picks.length > 1 ? (
        <View style={[styles.after, { borderTopColor: t.separator }]}>
          <Text style={[type.footnote, { color: t.tertiary, fontWeight: "600", paddingHorizontal: 16, paddingTop: 10 }]}>After that</Text>
          {picks.slice(1, 3).map((p) => {
            const aa = p.item.kind === "assignment" ? assignments.find((x) => x.id === p.item.id) : undefined;
            const kk = p.item.kind === "task" ? tasks.find((x) => x.id === p.item.id) : undefined;
            return aa ? <AssignmentRow key={p.item.id} a={aa} showDay compact /> : kk ? <TaskRow key={p.item.id} task={kk} showDay compact /> : null;
          })}
        </View>
      ) : null}
    </Card>
  );
}

/** How today is going, and the streak and level from Rewards. */
function YourDay({ done, total, left, streak, atRisk, level, levelProgress }: { done: number; total: number; left: number; streak?: number; atRisk?: boolean; level?: number; levelProgress?: number }) {
  const t = useTheme();
  const ratio = total ? done / total : 1;
  return (
    <Card style={styles.block}>
      <View style={styles.dayRow}>
        <Ring size={58} stroke={7} progress={ratio} color={total && done === total ? t.green : t.accent}>
          <Text style={[type.headline, type.rounded, { color: t.label }]}>{total ? `${done}/${total}` : "0"}</Text>
        </Ring>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: t.label }]}>{total === 0 ? "A free day" : left === 0 ? "Today is done" : `${left} left today`}</Text>
          <Text style={[type.footnote, { color: t.secondary }]}>{total === 0 ? "Nothing was due today." : left === 0 ? "Everything due today is finished." : `${done} of ${total} finished so far.`}</Text>
        </View>
        {streak != null || level != null ? (
          <Pressable onPress={() => router.push("/you/rewards")} style={[styles.rewards, { borderLeftColor: t.separator }]} accessibilityRole="button" accessibilityLabel={`${streak ?? 0} day streak, level ${level ?? 1}. Opens Rewards`}>
            {streak != null ? (
              <View style={styles.rewardLine}>
                <Icon name="flame.fill" size={15} tintColor={atRisk ? t.tertiary : "#ff7a1a"} />
                <Text style={[type.headline, type.rounded, { color: t.label }]}>{streak}</Text>
              </View>
            ) : null}
            {level != null ? (
              <View style={styles.rewardLine}>
                <Ring size={16} stroke={2.5} progress={levelProgress ?? 0} color={t.accent} />
                <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>{`Lv ${level}`}</Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 120 },
  lede: { marginHorizontal: 4, marginBottom: 14 },
  block: { marginBottom: 14 },
  section: { marginTop: 14 },
  quiet: { flexDirection: "row", alignItems: "center", gap: 12 },
  glow: { position: "absolute", top: 0, left: 0, right: 0, height: 140 },
  nextBody: { padding: 18, paddingBottom: 16 },
  nextTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  nextLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
  classLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  classDot: { width: 8, height: 8, borderRadius: 4 },
  nextActions: { flexDirection: "row", gap: 10, marginTop: 16 },
  after: { borderTopWidth: StyleSheet.hairlineWidth, paddingBottom: 4 },
  caught: { flexDirection: "row", alignItems: "center", gap: 14 },
  caughtIcon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  dayRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  rewards: { gap: 6, paddingLeft: 14, borderLeftWidth: StyleSheet.hairlineWidth, alignItems: "flex-start" },
  rewardLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  week: { flexDirection: "row", paddingHorizontal: 8, paddingVertical: 12 },
  day: { flex: 1, alignItems: "center", gap: 4 },
  dayNum: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 3, height: 5 },
  load: { width: 5, height: 5, borderRadius: 2.5 },
  soon: { borderTopWidth: StyleSheet.hairlineWidth },
  update: { paddingHorizontal: 16, paddingVertical: 12, gap: 3 },
  updateTop: { flexDirection: "row", alignItems: "center", gap: 6 },
});
