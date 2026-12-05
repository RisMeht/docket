import { useEffect, useMemo, useState } from "react";
import { LayoutAnimation, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { WhatsNextCard } from "../../../components/whats-next-card";
import { Backdrop } from "../../../components/wallpaper";
import { Icon, type IconName } from "../../../components/icon";
import { Bar, Card, Glass, GlassGroup, IconButton, ListCard, PressScale, Ring, SectionHeader, T } from "../../../components/ui";
import { useStore, isDone } from "../../../lib/store";
import { useInbox } from "../../../lib/inbox";
import { useRewards } from "../../../lib/rewards";
import { useEvents } from "../../../lib/calendar";
import { dayDiff, formatTime, fullDate, greeting } from "../../../lib/dates";
import { isLate } from "../../../lib/work";
import { radius, type, useTheme } from "../../../lib/theme";

const weekday = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
const weekdayLong = new Intl.DateTimeFormat(undefined, { weekday: "long" });

/**
 * Today: a home screen, not a feed. A warm greeting, the one thing to do
 * next, the shape of the week, what's due on the day you pick, then the
 * few things that need you (catch up, today's schedule, new updates).
 */
export default function Today() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { me, assignments, tasks, courses, canvas, refreshing, refresh } = useStore();
  const { threads, topics, load: loadInbox } = useInbox();
  const { progress, balance, enabled } = useRewards();
  const { events } = useEvents();
  const [selected, setSelected] = useState(0);

  // Updates and messages feed the bell, so fetch them quietly once.
  useEffect(() => {
    loadInbox().catch(() => {});
  }, [loadInbox]);

  const week = useMemo(() => {
    const live = assignments.filter((a) => !a.hidden);
    const now = new Date();
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const due = live.filter((a) => a.dueAt && dayDiff(a.dueAt) === i);
      const todo = tasks.filter((k) => k.dueAt && dayDiff(k.dueAt) === i);
      const total = due.length + todo.length;
      const done = due.filter(isDone).length + todo.filter((k) => k.completed).length;
      return { i, d, total, done, colors: [...new Set(due.map((a) => a.course?.color).filter(Boolean))].slice(0, 3) as string[] };
    });
    const total = days.reduce((s, d) => s + d.total, 0);
    const done = days.reduce((s, d) => s + d.done, 0);
    const missing = live.filter(isLate).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
    return { live, days, total, done, missing };
  }, [assignments, tasks]);

  const day = useMemo(() => {
    const due = week.live
      .filter((a) => a.dueAt && dayDiff(a.dueAt) === selected)
      .sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || a.dueAt!.localeCompare(b.dueAt!));
    // Today also holds undated tasks and ones that slipped past their day.
    const todo = tasks
      .filter((k) => (k.dueAt ? (selected === 0 ? dayDiff(k.dueAt) <= 0 && (!k.completed || dayDiff(k.dueAt) === 0) : dayDiff(k.dueAt) === selected) : selected === 0 && !k.completed))
      .sort((a, b) => Number(a.completed) - Number(b.completed) || (a.dueAt ?? "~").localeCompare(b.dueAt ?? "~"));
    const sched = events.filter((e) => dayDiff(e.start) === selected || (e.allDay && dayDiff(e.start) <= selected && e.end && dayDiff(e.end) > selected)).slice(0, 4);
    return { due, todo, sched };
  }, [week.live, tasks, events, selected]);

  const unreadMsgs = threads.filter((x) => x.workflowState === "unread").length;
  const fresh = topics.filter((x) => x.postedAt && dayDiff(x.postedAt) >= -2).slice(0, 2);
  const bell = unreadMsgs + fresh.length;
  const first = me?.name?.split(" ")[0];
  const initial = (me?.name ?? "?").trim()[0]?.toUpperCase() ?? "?";
  const dayName = selected === 0 ? "today" : selected === 1 ? "tomorrow" : weekdayLong.format(week.days[selected].d);
  const pick = (i: number) => {
    Haptics.selectionAsync();
    LayoutAnimation.configureNext(LayoutAnimation.create(200, "easeInEaseOut", "opacity"));
    setSelected(i);
  };

  return (
    <Backdrop>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.label} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting bar */}
        <View style={styles.greetBar}>
          <PressScale onPress={() => router.push("/you")} accessibilityRole="button" accessibilityLabel="You: account, rewards and settings">
            <Glass kind="chrome" interactive r={24} tint={t.accent} style={styles.avatar}>
              <Text style={[type.headline, { color: t.onAccent, fontWeight: "700" }]}>{initial}</Text>
            </Glass>
          </PressScale>
          <View style={{ flex: 1 }}>
            <T v="subhead" c="secondary" numberOfLines={1}>
              {greeting(me?.timezone)}
              {first ? "," : ""}
            </T>
            <T v="title2" numberOfLines={1} style={{ fontWeight: "800", letterSpacing: -0.4 }}>
              {first ?? "Welcome back"}
            </T>
          </View>
          <GlassGroup spacing={10}>
            <View>
              <IconButton symbol={bell ? "bell.badge.fill" : "bell"} label={bell ? `${bell} new updates and messages` : "Updates and messages"} onPress={() => router.push("/inbox")} />
              {bell ? <View style={[styles.badge, { backgroundColor: t.red, borderColor: t.background }]} /> : null}
            </View>
            <IconButton symbol="plus" label="New task" onPress={() => router.push("/new-task")} tint={t.accent} />
          </GlassGroup>
        </View>

        {/* Date and progress line */}
        <View style={styles.dateLine}>
          <T v="footnote" c="secondary" style={{ fontWeight: "600" }}>
            {fullDate(new Date())}
          </T>
          {enabled && progress ? (
            <Pressable onPress={() => router.push("/you/rewards")} hitSlop={8} style={styles.stats} accessibilityRole="button" accessibilityLabel={`${progress.streak} day streak, ${balance} gems, level ${progress.level}`}>
              <Icon name="flame.fill" size={13} tintColor={progress.streakAtRisk ? t.tertiary : t.orange} />
              <T v="footnote" style={[type.num, { fontWeight: "700" }]}>
                {progress.streak}
              </T>
              <Icon name="diamond.fill" size={12} tintColor={t.accent} />
              <T v="footnote" style={[type.num, { fontWeight: "700" }]}>
                {balance}
              </T>
              <T v="footnote" c="secondary">{`Lv ${progress.level}`}</T>
            </Pressable>
          ) : null}
        </View>

        {canvas?.lastSyncError ? (
          <Banner symbol="exclamationmark.triangle.fill" color={t.orange} title="Canvas needs attention" body="Your classes stopped syncing. Tap to reconnect." onPress={() => router.push("/you/canvas")} />
        ) : courses.length === 0 ? (
          <Banner symbol="link.badge.plus" color={t.accent} title="Connect Canvas" body="Sign in to your school once and your classes and homework appear here." onPress={() => router.push("/connect-canvas")} />
        ) : null}

        <View style={{ marginTop: 14 }}>
          <WhatsNextCard />
        </View>

        {/* The week */}
        <Card style={{ marginTop: 14 }} pad={14}>
          <View style={styles.weekHead}>
            <T v="headline">This week</T>
            {week.total ? (
              <T v="footnote" c="secondary" style={type.num}>
                {week.done === week.total ? "All done" : `${week.done} of ${week.total} done`}
              </T>
            ) : null}
          </View>
          <View style={styles.strip}>
            {week.days.map((d) => {
              const on = d.i === selected;
              const cleared = d.total > 0 && d.done === d.total;
              return (
                <Pressable key={d.i} onPress={() => pick(d.i)} style={styles.dayCell} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${weekdayLong.format(d.d)}, ${d.total ? `${d.total - d.done} left` : "nothing due"}`}>
                  <T v="caption2" c={on ? "accent" : "secondary"} style={{ fontWeight: "700" }}>
                    {d.i === 0 ? "TODAY" : weekday.format(d.d)}
                  </T>
                  <View style={[styles.dayNum, on && { backgroundColor: t.accent }]}>
                    {d.total && !on ? (
                      <Ring value={d.done / d.total} size={36} stroke={2.5} color={cleared ? t.green : t.accent} track="transparent">
                        <Text style={[type.callout, { color: t.label, fontWeight: "600" }, type.num]}>{d.d.getDate()}</Text>
                      </Ring>
                    ) : (
                      <Text style={[type.callout, { color: on ? t.onAccent : d.total ? t.label : t.secondary, fontWeight: on ? "700" : "500" }, type.num]}>{d.d.getDate()}</Text>
                    )}
                  </View>
                  <View style={styles.dots}>
                    {d.colors.map((c) => (
                      <View key={c} style={[styles.miniDot, { backgroundColor: c }]} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
          {week.total ? <Bar value={week.done / week.total} color={week.done === week.total ? t.green : t.accent} height={5} /> : null}
        </Card>

        {/* The picked day */}
        <SectionHeader title={selected === 0 ? "Due today" : `Due ${dayName}`} count={day.due.length + day.todo.filter((k) => !k.completed).length || undefined} />
        {day.due.length + day.todo.length ? (
          <ListCard inset={56}>
            {day.due.map((a) => (
              <AssignmentRow key={a.id} a={a} />
            ))}
            {day.todo.map((k) => (
              <TaskRow key={k.id} task={k} />
            ))}
          </ListCard>
        ) : (
          <Card pad={14}>
            <View style={styles.nothing}>
              <Icon name="checkmark.circle.fill" size={20} tintColor={t.green} />
              <T v="callout" c="secondary" style={{ flex: 1 }}>{`Nothing due ${dayName}.`}</T>
              <Pressable onPress={() => router.push({ pathname: "/new-task", params: { day: String(selected) } })} hitSlop={10} accessibilityRole="button">
                <T v="subhead" c="accent" style={{ fontWeight: "600" }}>
                  Add a task
                </T>
              </Pressable>
            </View>
          </Card>
        )}

        {day.sched.length ? (
          <>
            <SectionHeader title={selected === 0 ? "On the calendar" : `On ${dayName}`} action="Calendar" onAction={() => router.push("/calendar")} />
            <ListCard inset={16}>
              {day.sched.map((e) => (
                <View key={e.id} style={styles.event}>
                  <View style={[styles.eventBar, { backgroundColor: e.color ?? t.accent }]} />
                  <View style={{ flex: 1 }}>
                    <T v="subhead" numberOfLines={1} style={{ fontWeight: "600" }}>
                      {e.title}
                    </T>
                    <T v="footnote" c="secondary" numberOfLines={1}>
                      {[e.allDay ? "All day" : `${formatTime(e.start)}${e.end ? ` – ${formatTime(e.end)}` : ""}`, e.location, e.source].filter(Boolean).join("  ·  ")}
                    </T>
                  </View>
                </View>
              ))}
            </ListCard>
          </>
        ) : null}

        {selected === 0 && week.missing.length ? (
          <>
            <SectionHeader title="Catch up" count={week.missing.length} action="See all" onAction={() => router.push({ pathname: "/assignments", params: { view: "missing" } })} />
            <ListCard inset={56}>
              {week.missing.slice(0, 3).map((a) => (
                <AssignmentRow key={a.id} a={a} showDay />
              ))}
            </ListCard>
          </>
        ) : null}

        {/* Shortcuts */}
        <SectionHeader title="Jump to" />
        <View style={styles.grid}>
          <Shortcut symbol="chart.bar.fill" color="#34a853" label="Grades" onPress={() => router.push("/grades")} />
          <Shortcut symbol="trophy.fill" color="#f2a900" label="Rewards" onPress={() => router.push("/you/rewards")} />
          <Shortcut symbol="bag.fill" color="#af52de" label="Shop" onPress={() => router.push("/you/shop")} />
          <Shortcut symbol="star.fill" color="#ff9500" label="Starred" onPress={() => router.push({ pathname: "/assignments", params: { view: "starred" } })} />
        </View>

        {fresh.length ? (
          <>
            <SectionHeader title="New from your classes" action="Inbox" onAction={() => router.push("/inbox")} />
            <ListCard inset={16}>
              {fresh.map((x) => (
                <Pressable key={x.id} onPress={() => router.push({ pathname: "/update/[id]", params: { id: x.id } })} style={({ pressed }) => [styles.update, pressed && { backgroundColor: t.platter }]} accessibilityRole="button">
                  <View style={[styles.eventBar, { backgroundColor: x.course?.color ?? t.accent }]} />
                  <View style={{ flex: 1 }}>
                    <T v="footnote" c="secondary" numberOfLines={1}>
                      {[x.course?.name, x.authorName].filter(Boolean).join("  ·  ")}
                    </T>
                    <T v="subhead" numberOfLines={2} style={{ fontWeight: "600" }}>
                      {x.title}
                    </T>
                  </View>
                  <Icon name="chevron.right" size={12} tintColor={t.tertiary} weight="semibold" />
                </Pressable>
              ))}
            </ListCard>
          </>
        ) : null}
      </ScrollView>
    </Backdrop>
  );
}

function Banner({ symbol, color, title, body, onPress }: { symbol: IconName; color: string; title: string; body: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Card onPress={onPress} style={{ marginTop: 14 }} pad={14}>
      <View style={styles.banner}>
        <View style={[styles.bannerIcon, { backgroundColor: color }]}>
          <Icon name={symbol} size={18} tintColor="#fff" weight="semibold" />
        </View>
        <View style={{ flex: 1 }}>
          <T v="headline">{title}</T>
          <T v="footnote" c="secondary">
            {body}
          </T>
        </View>
        <Icon name="chevron.right" size={13} tintColor={t.tertiary} weight="semibold" />
      </View>
    </Card>
  );
}

function Shortcut({ symbol, color, label, onPress }: { symbol: IconName; color: string; label: string; onPress: () => void }) {
  return (
    <PressScale onPress={onPress} style={styles.shortcut} accessibilityRole="button" accessibilityLabel={label}>
      <Glass r={radius.lg} interactive style={styles.shortcutInner}>
        <View style={[styles.shortcutIcon, { backgroundColor: color }]}>
          <Icon name={symbol} size={17} tintColor="#fff" weight="semibold" />
        </View>
        <T v="footnote" style={{ fontWeight: "600" }}>
          {label}
        </T>
      </Glass>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  greetBar: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 },
  avatar: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 8, right: 9, width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  dateLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10, paddingHorizontal: 4 },
  stats: { flexDirection: "row", alignItems: "center", gap: 5 },
  weekHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingHorizontal: 4 },
  strip: { flexDirection: "row", justifyContent: "space-between", marginVertical: 10 },
  dayCell: { alignItems: "center", gap: 6, flex: 1, minHeight: 72 },
  dayNum: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 3, height: 5 },
  miniDot: { width: 5, height: 5, borderRadius: 2.5 },
  nothing: { flexDirection: "row", alignItems: "center", gap: 10 },
  event: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  eventBar: { width: 4, alignSelf: "stretch", borderRadius: 2 },
  update: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  banner: { flexDirection: "row", alignItems: "center", gap: 12 },
  bannerIcon: { width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", gap: 10 },
  shortcut: { flex: 1 },
  shortcutInner: { alignItems: "center", gap: 8, paddingVertical: 14 },
  shortcutIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
