import { useMemo, useRef, useState } from "react";
import { LayoutAnimation, PanResponder, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { Icon } from "../../../components/icon";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { Card, Glass, ListCard, SectionHeader, T } from "../../../components/ui";
import { Segmented } from "../../../components/segmented";
import { useUnread } from "../../../components/header";
import { Backdrop } from "../../../components/wallpaper";
import { useStore } from "../../../lib/store";
import { useEvents, type CalEvent } from "../../../lib/calendar";
import { dayDiff, formatTime, startOfDay } from "../../../lib/dates";
import { isDone } from "../../../lib/work";
import { inkOn, type, useTheme } from "../../../lib/theme";
import type { Assignment, Task } from "../../../lib/types";

const monthTitle = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const dayTitle = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const narrow = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
const monthDayFmt = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" });
const WEEK = Array.from({ length: 7 }, (_, i) => narrow.format(new Date(2026, 10, 1 + i))); // Nov 1 2026 is a Sunday

type Entry = { kind: "a"; a: Assignment; at: number } | { kind: "t"; k: Task; at: number } | { kind: "e"; e: CalEvent; at: number };
type Mode = "day" | "week" | "month" | "list";
const MODES: Mode[] = ["day", "week", "month", "list"];

function key(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
function sameDay(a: Date, b: Date) {
  return key(a) === key(b);
}

/*
 * The calendar, like the website's: a week or a month grid with each day's
 * class colours, then the chosen day as an agenda, or an agenda of the next
 * two weeks. Assignments, tasks, Docket events, Canvas events, linked
 * calendar feeds and Google Calendar share one list; swipe to move.
 */
export default function CalendarScreen() {
  const t = useTheme();
  const unread = useUnread();
  const params = useLocalSearchParams<{ date?: string }>();
  const { assignments, tasks, refreshing, refresh } = useStore();
  const { events, reload } = useEvents();
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [mode, setMode] = useState<Mode>("list");
  const [linked, setLinked] = useState<string | undefined>(undefined);
  if (params.date !== linked) {
    setLinked(params.date);
    const d = params.date ? new Date(params.date) : null;
    if (d && !Number.isNaN(d.getTime())) setSelected(startOfDay(d));
  }

  const byDay = useMemo(() => {
    const m = new Map<string, Entry[]>();
    const add = (d: Date, e: Entry) => {
      const k = key(d);
      const list = m.get(k) ?? [];
      list.push(e);
      m.set(k, list);
    };
    for (const a of assignments) if (a.dueAt && !a.hidden) add(new Date(a.dueAt), { kind: "a", a, at: new Date(a.dueAt).getTime() });
    for (const k of tasks) if (k.dueAt) add(new Date(k.dueAt), { kind: "t", k, at: new Date(k.dueAt).getTime() });
    for (const e of events) {
      const start = startOfDay(new Date(e.start));
      const end = e.end ? new Date(e.end) : start;
      for (let d = new Date(start), n = 0; d <= end && n < 31; d.setDate(d.getDate() + 1), n++) {
        if (n > 0 && e.allDay && d.getTime() === startOfDay(end).getTime()) break;
        add(new Date(d), { kind: "e", e, at: e.allDay ? 0 : new Date(e.start).getTime() });
      }
    }
    return m;
  }, [assignments, tasks, events]);

  const days = useMemo(() => {
    const out: Date[] = [];
    if (mode === "month") {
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
  }, [selected, mode]);

  const move = (dir: number) => {
    Haptics.selectionAsync();
    LayoutAnimation.configureNext(LayoutAnimation.create(180, "easeInEaseOut", "opacity"));
    setSelected((s) => {
      const d = new Date(s);
      if (mode === "month") d.setMonth(d.getMonth() + dir, 1);
      else d.setDate(d.getDate() + (mode === "day" ? 1 : 7) * dir);
      return startOfDay(d);
    });
  };
  const moveRef = useRef(move);
  moveRef.current = move;
  const [swipe] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) > 50) moveRef.current(g.dx < 0 ? 1 : -1);
      },
    }),
  );

  const today = startOfDay(new Date());
  const sorted = (d: Date) => (byDay.get(key(d)) ?? []).slice().sort((x, y) => x.at - y.at);
  const entries = sorted(selected);
  const rel = dayDiff(selected.toISOString());
  const pickMode = (m: Mode) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(240, "easeInEaseOut", "opacity"));
    setMode(m);
  };
  const agendaDays = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return d;
  }).filter((d) => (byDay.get(key(d)) ?? []).length);

  return (
    <Backdrop>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="tray" accessibilityLabel={unread ? `Inbox, ${unread} unread` : "Inbox"} onPress={() => router.push("/inbox")}>
          {unread ? <Stack.Toolbar.Badge>{String(unread)}</Stack.Toolbar.Badge> : null}
        </Stack.Toolbar.Button>
        {!sameDay(selected, today) ? (
          <Stack.Toolbar.Button accessibilityLabel="Go to today" onPress={() => setSelected(today)}>
            Today
          </Stack.Toolbar.Button>
        ) : null}
        <Stack.Toolbar.Menu icon="plus" accessibilityLabel="Add">
          <Stack.Toolbar.MenuAction icon="checklist" onPress={() => router.push({ pathname: "/new-task", params: { date: selected.toISOString() } })}>
            New task
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="calendar.badge.plus" onPress={() => router.push({ pathname: "/event/[id]", params: { id: "new", date: selected.toISOString() } } as never)}>
            New event
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => Promise.all([refresh(), reload()]).then(() => {})} />}
      >
        <Segmented values={["Day", "Week", "Month", "List"]} selectedIndex={MODES.indexOf(mode)} onChange={(e) => pickMode(MODES[e.nativeEvent.selectedSegmentIndex])} appearance={t.dark ? "dark" : "light"} style={{ height: 34, marginBottom: 12 }} />

        {mode === "week" || mode === "month" ? (
          <Card pad={0}>
            <View {...swipe.panHandlers}>
              <View style={styles.monthBar}>
                <T v="headline">{monthTitle.format(selected)}</T>
                <View style={styles.arrows}>
                  <Pressable onPress={() => move(-1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={mode === "month" ? "Previous month" : "Previous week"} style={styles.arrow}>
                    <Icon name="chevron.left" size={16} weight="semibold" tintColor={t.accent} />
                  </Pressable>
                  <Pressable onPress={() => move(1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={mode === "month" ? "Next month" : "Next week"} style={styles.arrow}>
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
                  const out = mode === "month" && d.getMonth() !== selected.getMonth();
                  const list = byDay.get(key(d)) ?? [];
                  const open = list.filter((x) => !(x.kind === "a" && isDone(x.a)) && !(x.kind === "t" && x.k.completed));
                  const colors = [...new Set(open.map((x) => (x.kind === "a" ? x.a.course?.color : x.kind === "e" ? x.e.color : t.accent) ?? t.accent))].slice(0, 3);
                  const selBg = isToday ? t.accent : t.label;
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
                      <View style={[styles.num, isSel && { backgroundColor: selBg }]}>
                        <Text style={[type.callout, type.num, { fontWeight: isSel || isToday ? "700" : "500", color: isSel ? inkOn(selBg) : isToday ? t.accent : out ? t.tertiary : t.label }]}>{d.getDate()}</Text>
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
        ) : null}

        {mode === "day" ? (
          <View style={styles.monthBar}>
            <Pressable onPress={() => move(-1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Previous day" style={styles.arrow}>
              <Icon name="chevron.left" size={16} weight="semibold" tintColor={t.accent} />
            </Pressable>
            <Pressable onPress={() => setSelected(today)} accessibilityRole="button" accessibilityLabel="Today">
              <T v="subhead" style={{ fontWeight: "600" }}>Today</T>
            </Pressable>
            <Pressable onPress={() => move(1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Next day" style={styles.arrow}>
              <Icon name="chevron.right" size={16} weight="semibold" tintColor={t.accent} />
            </Pressable>
          </View>
        ) : null}

        {mode === "list" ? (
          agendaDays.length ? (
            agendaDays.map((d) => <Day key={key(d)} date={d} entries={sorted(d)} />)
          ) : (
            <Card>
              <View style={styles.empty}>
                <Icon name="calendar" size={20} tintColor={t.tertiary} />
                <T v="callout" c="secondary" style={{ flex: 1 }}>
                  Nothing in the next two weeks.
                </T>
              </View>
            </Card>
          )
        ) : (
          <Day date={selected} entries={entries} title={rel === 0 ? "Today" : rel === 1 ? "Tomorrow" : rel === -1 ? "Yesterday" : undefined} />
        )}
      </ScrollView>
    </Backdrop>
  );
}

function Day({ date, entries, title }: { date: Date; entries: Entry[]; title?: string }) {
  const t = useTheme();
  const allDay = entries.filter((x) => x.kind === "e" && x.e.allDay) as Extract<Entry, { kind: "e" }>[];
  const timed = entries.filter((x) => !(x.kind === "e" && x.e.allDay));
  const rel = dayDiff(date.toISOString());
  const due = entries.filter((x) => x.kind !== "e").length;
  return (
    <View>
      <SectionHeader title={title ?? (rel === 0 ? "Today" : rel === 1 ? "Tomorrow" : dayTitle.format(date).split(",")[0])} />
      <T v="subhead" c="secondary" style={{ marginTop: -6, marginBottom: 10, marginHorizontal: 4 }}>
        {`${monthDayFmt.format(date)}${due ? ` · ${due} due` : ""}`}
      </T>
      {allDay.length ? (
        <View style={styles.allDay}>
          {allDay.map(({ e }) => (
            <Pressable key={e.id} onPress={() => router.push({ pathname: "/event/[id]", params: { id: e.id } } as never)} accessibilityRole="button" accessibilityLabel={`${e.title}, all day`}>
              <Glass r={14} style={styles.allDayChip}>
                <View style={[styles.bar, { backgroundColor: e.color ?? t.accent }]} />
                <T v="subhead" numberOfLines={1} style={{ fontWeight: "600", flexShrink: 1, flex: 1 }}>
                  {e.title}
                </T>
                <T v="footnote" c="secondary">
                  All day
                </T>
              </Glass>
            </Pressable>
          ))}
        </View>
      ) : null}
      {timed.length ? (
        <ListCard inset={56}>
          {timed.map((x) => (x.kind === "a" ? <AssignmentRow key={x.a.id} a={x.a} /> : x.kind === "t" ? <TaskRow key={x.k.id} task={x.k} /> : <EventRow key={x.e.id} e={x.e} />))}
        </ListCard>
      ) : !allDay.length ? (
        <Card>
          <View style={styles.empty}>
            <Icon name="calendar" size={20} tintColor={t.tertiary} />
            <T v="callout" c="secondary" style={{ flex: 1 }}>
              Nothing on this day.
            </T>
            <Pressable onPress={() => router.push({ pathname: "/new-task", params: { date: date.toISOString() } })} hitSlop={10} accessibilityRole="button">
              <T v="subhead" c="accent" style={{ fontWeight: "600" }}>
                Add
              </T>
            </Pressable>
          </View>
        </Card>
      ) : null}
    </View>
  );
}

function EventRow({ e }: { e: CalEvent }) {
  const t = useTheme();
  const range = e.end ? `${formatTime(e.start)} – ${formatTime(e.end)}` : formatTime(e.start);
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/event/[id]", params: { id: e.id } } as never)}
      style={({ pressed }) => [styles.event, pressed && { backgroundColor: t.platter }]}
      accessibilityRole="button"
      accessibilityLabel={`${e.title}, ${range}${e.location ? `, ${e.location}` : ""}`}
    >
      <View style={styles.eventTime}>
        <View style={[styles.eventBar, { backgroundColor: e.color ?? t.accent }]} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="body" numberOfLines={2} style={{ fontWeight: "500" }}>
          {e.title}
        </T>
        <T v="footnote" c="secondary" numberOfLines={1}>
          {[range, e.location, e.source].filter(Boolean).join("  ·  ")}
        </T>
      </View>
      <Icon name="chevron.right" size={12} weight="semibold" tintColor={t.tertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  monthBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  arrows: { flexDirection: "row", gap: 4 },
  arrow: { width: 44, height: 40, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 8, paddingBottom: 10 },
  weekday: { width: `${100 / 7}%`, textAlign: "center", marginBottom: 4, fontWeight: "700" },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 3, gap: 3, minHeight: 50 },
  num: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 3, height: 5 },
  dotSmall: { width: 5, height: 5, borderRadius: 2.5 },
  allDay: { gap: 8, marginBottom: 10 },
  allDayChip: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, height: 46 },
  bar: { width: 4, height: 20, borderRadius: 2 },
  empty: { flexDirection: "row", alignItems: "center", gap: 12 },
  event: { flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 10, paddingRight: 14, paddingVertical: 12, minHeight: 62 },
  eventTime: { width: 44, alignItems: "center" },
  eventBar: { width: 5, height: 34, borderRadius: 2.5 },
});
