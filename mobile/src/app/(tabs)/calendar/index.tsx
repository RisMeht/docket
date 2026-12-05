import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { Section } from "../../../components/section";
import { GlassCard } from "../../../components/glass-card";
import { Icon } from "../../../components/icon";
import { TabToolbar } from "../../../components/tab-toolbar";
import { Backdrop } from "../../../components/wallpaper";
import { useStore } from "../../../lib/store";
import { useCalendarEvents, type CalEvent } from "../../../lib/calendar";
import { formatTime, startOfDay } from "../../../lib/dates";
import { type, useTheme } from "../../../lib/theme";

const monthName = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const dayTitle = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(undefined, { weekday: "narrow" }).format(new Date(2024, 0, 7 + i)));
const keyOf = (d: Date) => startOfDay(d).getTime();

/** Month grid over an agenda, like the website's Calendar and Apple's:
 * homework, tasks, Canvas events and Google Calendar together. */
export default function Calendar() {
  const t = useTheme();
  const { assignments, tasks, refresh, refreshing } = useStore();
  const { events, loading, load } = useCalendarEvents();
  const [today] = useState(() => startOfDay(new Date()));
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(today.getTime());

  const byDay = useMemo(() => {
    const map = new Map<number, { colors: string[]; count: number }>();
    const add = (iso: string, color: string | null) => {
      const k = keyOf(new Date(iso));
      const v = map.get(k) ?? { colors: [], count: 0 };
      v.count++;
      if (color && v.colors.length < 3 && !v.colors.includes(color)) v.colors.push(color);
      map.set(k, v);
    };
    for (const a of assignments) if (a.dueAt && !a.hidden) add(a.dueAt, a.course?.color ?? null);
    for (const k of tasks) if (k.dueAt && !k.completed) add(k.dueAt, null);
    for (const e of events) add(e.start, e.color ?? t.secondary);
    return map;
  }, [assignments, tasks, events, t.secondary]);

  const cells = useMemo(() => {
    const first = new Date(month);
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
    const weeks = Math.ceil((first.getDay() + new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()) / 7);
    return Array.from({ length: weeks * 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month]);

  const agenda = useMemo(() => {
    const due = assignments.filter((a) => a.dueAt && !a.hidden && keyOf(new Date(a.dueAt)) === selected).sort((a, b) => a.dueAt!.localeCompare(b.dueAt!));
    const todo = tasks.filter((k) => k.dueAt && keyOf(new Date(k.dueAt)) === selected);
    const evs = events.filter((e) => keyOf(new Date(e.start)) === selected);
    return { due, todo, evs };
  }, [assignments, tasks, events, selected]);

  const shift = (n: number) => {
    Haptics.selectionAsync();
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  };
  const pick = (d: Date) => {
    Haptics.selectionAsync();
    setSelected(d.getTime());
    if (d.getMonth() !== month.getMonth()) setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  };
  const empty = agenda.due.length + agenda.todo.length + agenda.evs.length === 0;

  return (
    <Backdrop>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing || loading} onRefresh={() => void Promise.all([refresh(), load()])} />}
      >
        <TabToolbar />
        <GlassCard style={styles.card}>
          <View style={styles.monthRow}>
            <Text style={[type.title3, { color: t.label, fontWeight: "700", flex: 1 }]}>{monthName.format(month)}</Text>
            {month.getMonth() !== today.getMonth() || selected !== today.getTime() ? (
              <Pressable
                onPress={() => {
                  setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                  setSelected(today.getTime());
                }}
                style={[styles.todayBtn, { backgroundColor: t.accentSoft }]}
                accessibilityRole="button"
              >
                <Text style={[type.subhead, { color: t.accent, fontWeight: "600" }]}>Today</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => shift(-1)} hitSlop={8} style={styles.chev} accessibilityRole="button" accessibilityLabel="Previous month">
              <Icon name="chevron.left" size={17} weight="semibold" tintColor={t.accent} />
            </Pressable>
            <Pressable onPress={() => shift(1)} hitSlop={8} style={styles.chev} accessibilityRole="button" accessibilityLabel="Next month">
              <Icon name="chevron.right" size={17} weight="semibold" tintColor={t.accent} />
            </Pressable>
          </View>
          <View style={styles.grid}>
            {WEEKDAYS.map((w, i) => (
              <Text key={i} style={[styles.weekday, { color: t.tertiary }]}>
                {w}
              </Text>
            ))}
            {cells.map((d) => {
              const k = d.getTime();
              const info = byDay.get(k);
              const on = k === selected;
              const isToday = k === today.getTime();
              const outside = d.getMonth() !== month.getMonth();
              const fg = on ? (isToday ? t.onAccent : "#fff") : isToday ? t.accent : outside ? t.tertiary : t.label;
              return (
                <Pressable
                  key={k}
                  onPress={() => pick(d)}
                  style={styles.cell}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${dayTitle.format(d)}${info ? `, ${info.count} items` : ""}`}
                >
                  <View style={[styles.num, on && { backgroundColor: isToday ? t.accent : t.dark ? "rgba(255,255,255,0.22)" : t.label }]}>
                    <Text style={[styles.numText, { color: fg, fontWeight: isToday || on ? "700" : "500" }]}>{d.getDate()}</Text>
                  </View>
                  <View style={styles.dots}>
                    {(info?.colors.length ? info.colors : info ? [t.tertiary] : []).map((c, i) => (
                      <View key={i} style={[styles.dot, { backgroundColor: outside ? t.tertiary : c }]} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </GlassCard>

        <Text style={[type.title3, styles.dayTitle, { color: t.label }]}>{selected === today.getTime() ? "Today" : dayTitle.format(new Date(selected))}</Text>
        {empty ? (
          <GlassCard style={[styles.card, styles.nothing]}>
            <Text style={[type.callout, { color: t.secondary }]}>Nothing on this day.</Text>
          </GlassCard>
        ) : null}
        <Section title={agenda.evs.length ? "Events" : undefined}>
          {agenda.evs.map((e) => (
            <EventRow key={e.id} e={e} />
          ))}
        </Section>
        <Section title={agenda.due.length + agenda.todo.length && agenda.evs.length ? "Due" : undefined}>
          {agenda.due.map((a) => (
            <AssignmentRow key={a.id} a={a} />
          ))}
          {agenda.todo.map((k) => (
            <TaskRow key={k.id} task={k} />
          ))}
        </Section>
      </ScrollView>
    </Backdrop>
  );
}

function EventRow({ e }: { e: CalEvent }) {
  const t = useTheme();
  const when = e.allDay ? "All day" : e.end ? `${formatTime(e.start)} – ${formatTime(e.end)}` : formatTime(e.start);
  return (
    <Pressable
      onPress={() => (e.url ? WebBrowser.openBrowserAsync(e.url) : undefined)}
      style={({ pressed }) => [styles.event, pressed && e.url ? { backgroundColor: t.cardPressed } : null]}
      accessibilityRole={e.url ? "link" : "text"}
    >
      <View style={[styles.eventBar, { backgroundColor: e.color ?? t.accent }]} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={2} style={[type.body, { color: t.label }]}>
          {e.title}
        </Text>
        <Text numberOfLines={1} style={[type.subhead, { color: t.secondary }]}>
          {[when, e.location, e.source].filter(Boolean).join(" · ")}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 8 },
  monthRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  todayBtn: { paddingHorizontal: 12, height: 30, borderRadius: 15, justifyContent: "center", marginRight: 4 },
  chev: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 8, paddingBottom: 10 },
  weekday: { width: `${100 / 7}%`, textAlign: "center", fontSize: 12, fontWeight: "600", paddingVertical: 6 },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 3, gap: 3 },
  num: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  numText: { fontSize: 17, fontVariant: ["tabular-nums"] },
  dots: { flexDirection: "row", gap: 3, height: 5 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  dayTitle: { fontWeight: "700", marginHorizontal: 20, marginTop: 24 },
  nothing: { paddingHorizontal: 16, paddingVertical: 14, marginTop: 10 },
  event: { flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 60 },
  eventBar: { width: 4, borderRadius: 2 },
});
