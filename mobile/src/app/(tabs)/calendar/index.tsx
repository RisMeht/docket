import { useMemo, useRef, useState } from "react";
import { LayoutAnimation, PanResponder, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { Icon } from "../../../components/icon";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { Card, ListCard, SectionHeader } from "../../../components/ui";
import { Backdrop } from "../../../components/wallpaper";
import { useStore } from "../../../lib/store";
import { useEvents } from "../../../lib/calendar";
import { dayDiff, formatTime, startOfDay } from "../../../lib/dates";
import { isDone } from "../../../lib/work";
import { type, useTheme } from "../../../lib/theme";
import type { Assignment, CalEvent, Task } from "../../../lib/types";

const monthTitle = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const dayTitle = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const narrow = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
const WEEK = Array.from({ length: 7 }, (_, i) => narrow.format(new Date(2026, 10, 1 + i))); // Nov 1 2026 is a Sunday

type Entry = { kind: "a"; a: Assignment; at: number } | { kind: "t"; k: Task; at: number } | { kind: "e"; e: CalEvent; at: number };

function key(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function sameDay(a: Date, b: Date) {
  return key(a) === key(b);
}

/*
 * The calendar: a week strip that opens into a month (like Apple Calendar),
 * then the chosen day as an agenda. Assignments, tasks, Docket events,
 * Canvas events, linked calendar feeds and Google Calendar share one list.
 */
export default function CalendarScreen() {
  const t = useTheme();
  const params = useLocalSearchParams<{ date?: string }>();
  const { assignments, tasks, refreshing, refresh } = useStore();
  const { events, reload } = useEvents();
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [month, setMonth] = useState(false);
  // Tapping a day on Today's week strip opens that day here.
  const [linked, setLinked] = useState<string | undefined>(undefined);
  if (params.date !== linked) {
    setLinked(params.date);
    const d = params.date ? new Date(params.date) : null;
    if (d && !Number.isNaN(d.getTime())) setSelected(startOfDay(d));
  }

  // Everything, bucketed by day once.
  const byDay = useMemo(() => {
    const m = new Map<string, Entry[]>();
    const add = (iso: string, e: Entry) => {
      const k = key(new Date(iso));
      const list = m.get(k) ?? [];
      list.push(e);
      m.set(k, list);
    };
    for (const a of assignments) if (a.dueAt && !a.hidden) add(a.dueAt, { kind: "a", a, at: new Date(a.dueAt).getTime() });
    for (const k of tasks) if (k.dueAt) add(k.dueAt, { kind: "t", k, at: new Date(k.dueAt).getTime() });
    for (const e of events) {
      // Multi-day events show on every day they cover.
      const start = startOfDay(new Date(e.start));
      const end = e.end ? new Date(e.end) : start;
      for (let d = new Date(start), n = 0; d <= end && n < 31; d.setDate(d.getDate() + 1), n++) {
        if (n > 0 && e.allDay && d.getTime() === end.getTime()) break;
        add(d.toISOString(), { kind: "e", e, at: e.allDay ? 0 : new Date(e.start).getTime() });
      }
    }
    return m;
  }, [assignments, tasks, events]);

  const days = useMemo(() => {
    const out: Date[] = [];
    if (month) {
      const first = new Date(selected.getFullYear(), selected.getMonth(), 1);
      const start = new Date(first);
      start.setDate(1 - first.getDay());
      for (let i = 0; i < 42; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        if (i >= 35 && d.getMonth() !== selected.getMonth()) break;
        out.push(d);
      }
    } else {
      const start = new Date(selected);
      start.setDate(selected.getDate() - selected.getDay());
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        out.push(d);
      }
    }
    return out;
  }, [selected, month]);

  const move = (dir: number) => {
    Haptics.selectionAsync();
    setSelected((s) => {
      const d = new Date(s);
      if (month) d.setMonth(d.getMonth() + dir, 1);
      else d.setDate(d.getDate() + 7 * dir);
      return startOfDay(d);
    });
  };
  const moveRef = useRef(move);
  moveRef.current = move;
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) > 50) moveRef.current(g.dx < 0 ? 1 : -1);
      },
    }),
  ).current;

  const entries = (byDay.get(key(selected)) ?? []).slice().sort((x, y) => x.at - y.at);
  const allDay = entries.filter((x) => x.kind === "e" && x.e.allDay) as Extract<Entry, { kind: "e" }>[];
  const timed = entries.filter((x) => !(x.kind === "e" && x.e.allDay));
  const today = startOfDay(new Date());
  const rel = dayDiff(selected.toISOString());

  const toggleMonth = () => {
    LayoutAnimation.configureNext(LayoutAnimation.create(260, "easeInEaseOut", "opacity"));
    setMonth((m) => !m);
  };

  return (
    <Backdrop>
      <Stack.Toolbar placement="right">
        {!sameDay(selected, today) ? <Stack.Toolbar.Button accessibilityLabel="Go to today" onPress={() => setSelected(today)}>Today</Stack.Toolbar.Button> : null}
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="New task" onPress={() => router.push({ pathname: "/new-task", params: { date: selected.toISOString() } })} />
        <Stack.Toolbar.Button icon="person.crop.circle" accessibilityLabel="You" onPress={() => router.push("/you")} />
      </Stack.Toolbar>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              await Promise.all([refresh(), reload()]);
            }}
          />
        }
      >
        <Card padded={false}>
          <View {...swipe.panHandlers}>
            <View style={styles.monthBar}>
              <Pressable onPress={toggleMonth} style={styles.monthTitle} accessibilityRole="button" accessibilityLabel={month ? "Show one week" : "Show the whole month"}>
                <Text style={[type.headline, { color: t.label }]}>{monthTitle.format(selected)}</Text>
                <Icon name={month ? "chevron.down" : "chevron.right"} size={12} weight="bold" tintColor={t.accent} />
              </Pressable>
              <View style={styles.arrows}>
                <Pressable onPress={() => move(-1)} hitSlop={10} accessibilityRole="button" accessibilityLabel={month ? "Previous month" : "Previous week"} style={styles.arrow}>
                  <Icon name="chevron.left" size={16} weight="semibold" tintColor={t.accent} />
                </Pressable>
                <Pressable onPress={() => move(1)} hitSlop={10} accessibilityRole="button" accessibilityLabel={month ? "Next month" : "Next week"} style={styles.arrow}>
                  <Icon name="chevron.right" size={16} weight="semibold" tintColor={t.accent} />
                </Pressable>
              </View>
            </View>
            <View style={styles.grid}>
              {WEEK.map((w, i) => (
                <Text key={i} style={[type.caption2, styles.weekday, { color: t.tertiary }]}>
                  {w}
                </Text>
              ))}
              {days.map((d) => {
                const isSel = sameDay(d, selected);
                const isToday = sameDay(d, today);
                const out = month && d.getMonth() !== selected.getMonth();
                const list = byDay.get(key(d)) ?? [];
                const colors = [...new Set(list.filter((x) => !(x.kind === "a" && isDone(x.a))).map((x) => (x.kind === "a" ? x.a.course?.color : x.kind === "e" ? x.e.color : t.accent) ?? t.accent))].slice(0, 3);
                return (
                  <Pressable
                    key={d.toISOString()}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setSelected(startOfDay(d));
                    }}
                    style={styles.cell}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSel }}
                    accessibilityLabel={`${dayTitle.format(d)}, ${list.length ? `${list.length} items` : "nothing"}`}
                  >
                    <View style={[styles.num, isSel && { backgroundColor: isToday ? t.accent : t.label }]}>
                      <Text style={[type.callout, type.num, { fontWeight: isSel || isToday ? "700" : "500", color: isSel ? (isToday ? t.onAccent : t.dark ? "#000" : "#fff") : isToday ? t.accent : out ? t.tertiary : t.label }]}>
                        {d.getDate()}
                      </Text>
                    </View>
                    <View style={styles.dots}>
                      {colors.map((c, i) => (
                        <View key={i} style={[styles.dotSmall, { backgroundColor: c }]} />
                      ))}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Card>

        <View style={styles.section}>
          <SectionHeader title={rel === 0 ? "Today" : rel === 1 ? "Tomorrow" : rel === -1 ? "Yesterday" : dayTitle.format(selected).split(",")[0]} />
          <Text style={[type.subhead, { color: t.secondary, marginTop: -6, marginBottom: 10, marginHorizontal: 4 }]}>{dayTitle.format(selected)}</Text>

          {allDay.length ? (
            <View style={styles.allDay}>
              {allDay.map(({ e }) => (
                <View key={e.id} style={[styles.allDayChip, { backgroundColor: t.card, borderColor: t.cardBorder }]}>
                  <View style={[styles.bar, { backgroundColor: e.color }]} />
                  <Text numberOfLines={1} style={[type.subhead, { color: t.label, fontWeight: "600", flexShrink: 1 }]}>
                    {e.title}
                  </Text>
                  <Text style={[type.footnote, { color: t.secondary }]}>All day</Text>
                </View>
              ))}
            </View>
          ) : null}

          {timed.length ? (
            <ListCard inset={54}>
              {timed.map((x) =>
                x.kind === "a" ? (
                  <AssignmentRow key={x.a.id} a={x.a} />
                ) : x.kind === "t" ? (
                  <TaskRow key={x.k.id} task={x.k} />
                ) : (
                  <EventRow key={x.e.id} e={x.e} />
                ),
              )}
            </ListCard>
          ) : !allDay.length ? (
            <Card>
              <View style={styles.empty}>
                <Icon name="calendar" size={20} tintColor={t.tertiary} />
                <Text style={[type.callout, { color: t.secondary, flex: 1 }]}>Nothing on this day.</Text>
              </View>
            </Card>
          ) : null}
        </View>
      </ScrollView>
    </Backdrop>
  );
}

function EventRow({ e }: { e: CalEvent }) {
  const t = useTheme();
  const range = e.end ? `${formatTime(e.start)} to ${formatTime(e.end)}` : formatTime(e.start);
  return (
    <Pressable
      onPress={e.url ? () => WebBrowser.openBrowserAsync(e.url!) : undefined}
      disabled={!e.url}
      style={({ pressed }) => [styles.event, pressed && { backgroundColor: t.platter }]}
      accessibilityLabel={`${e.title}, ${range}${e.location ? `, ${e.location}` : ""}`}
    >
      <View style={styles.eventTime}>
        <View style={[styles.eventBar, { backgroundColor: e.color }]} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={2} style={[type.body, { color: t.label }]}>
          {e.title}
        </Text>
        <Text numberOfLines={1} style={[type.footnote, { color: t.secondary }]}>
          {[range, e.location, e.source].filter(Boolean).join("  ·  ")}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 120 },
  monthBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  monthTitle: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 32 },
  arrows: { flexDirection: "row", gap: 4 },
  arrow: { width: 36, height: 32, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 8, paddingBottom: 10 },
  weekday: { width: `${100 / 7}%`, textAlign: "center", marginBottom: 4 },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 3, gap: 3 },
  num: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 3, height: 5 },
  dotSmall: { width: 5, height: 5, borderRadius: 2.5 },
  section: { marginTop: 22 },
  allDay: { gap: 8, marginBottom: 10 },
  allDayChip: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, height: 44, borderRadius: 14, borderCurve: "continuous", borderWidth: StyleSheet.hairlineWidth },
  bar: { width: 4, height: 20, borderRadius: 2 },
  empty: { flexDirection: "row", alignItems: "center", gap: 12 },
  event: { flexDirection: "row", alignItems: "center", gap: 14, paddingLeft: 16, paddingRight: 14, paddingVertical: 12, minHeight: 62 },
  eventTime: { width: 24, alignItems: "center" },
  eventBar: { width: 5, height: 34, borderRadius: 2.5 },
});
