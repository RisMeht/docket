import { useMemo, useState } from "react";
import { RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import * as Haptics from "expo-haptics";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { Empty } from "../../../components/empty";
import { Segmented } from "../../../components/segmented";
import { TabToolbar } from "../../../components/tab-toolbar";
import { Backdrop } from "../../../components/wallpaper";
import { useStore, isDone } from "../../../lib/store";
import { dayDiff, dayLabel, startOfDay } from "../../../lib/dates";
import { type, useTheme } from "../../../lib/theme";
import type { Assignment, Task } from "../../../lib/types";

type Item = { kind: "a"; a: Assignment } | { kind: "t"; task: Task };
interface Group {
  key: string;
  title: string;
  sub?: string;
  tone?: "danger";
  data: Item[];
}

const VIEWS = ["Upcoming", "Missing", "Done"] as const;
const monthDay = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" });
const DAY = 86_400_000;

/** Group items by the day they're due, soonest first (or latest first for
 * work that's already past). */
function byDay(items: { at: number; item: Item }[], newestFirst: boolean): Group[] {
  const map = new Map<number, { at: number; item: Item }[]>();
  for (const x of items) {
    const key = startOfDay(new Date(x.at)).getTime();
    map.set(key, [...(map.get(key) ?? []), x]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (newestFirst ? b - a : a - b))
    .map(([key, list]) => {
      const iso = new Date(key).toISOString();
      const label = dayLabel(iso);
      const n = dayDiff(iso);
      return {
        key: String(key),
        title: label,
        sub: label === monthDay.format(new Date(key)) || label.length < 4 ? undefined : n > -7 && n < 7 ? monthDay.format(new Date(key)) : undefined,
        data: list.sort((x, y) => x.at - y.at).map((x) => x.item),
      };
    });
}

export default function Assignments() {
  const t = useTheme();
  const { assignments, tasks, refreshing, refresh } = useStore();
  const [view, setView] = useState(0);
  const [query, setQuery] = useState("");
  const [now] = useState(Date.now);

  const counts = useMemo(() => ({ missing: assignments.filter((a) => !a.hidden && (a.status === "missing" || a.status === "overdue") && !isDone(a)).length }), [assignments]);

  const groups = useMemo<Group[]>(() => {
    const q = query.trim().toLowerCase();
    const live = assignments.filter((a) => !a.hidden && (!q || a.name.toLowerCase().includes(q) || a.course?.name.toLowerCase().includes(q)));
    const myTasks = tasks.filter((k) => !q || k.title.toLowerCase().includes(q));
    const at = (iso: string) => new Date(iso).getTime();

    if (view === 1) {
      const late = live.filter((a) => (a.status === "missing" || a.status === "overdue") && !isDone(a)).map((a) => ({ at: a.dueAt ? at(a.dueAt) : 0, item: { kind: "a", a } as Item }));
      const lateTasks = myTasks.filter((k) => !k.completed && k.dueAt && dayDiff(k.dueAt) < 0).map((k) => ({ at: at(k.dueAt!), item: { kind: "t", task: k } as Item }));
      return byDay([...late, ...lateTasks], true).map((g) => ({ ...g, tone: "danger" }));
    }
    if (view === 2) {
      const since = now - 21 * DAY;
      const done = live.filter((a) => isDone(a) && (a.dueAt ? at(a.dueAt) : 0) >= since).map((a) => ({ at: at(a.dueAt!), item: { kind: "a", a } as Item }));
      const doneTasks = myTasks.filter((k) => k.completed && k.dueAt && at(k.dueAt) >= since).map((k) => ({ at: at(k.dueAt!), item: { kind: "t", task: k } as Item }));
      return byDay([...done, ...doneTasks], true);
    }
    const soon = live.filter((a) => a.dueAt && !isDone(a) && dayDiff(a.dueAt) >= 0).map((a) => ({ at: at(a.dueAt!), item: { kind: "a", a } as Item }));
    const soonTasks = myTasks.filter((k) => k.dueAt && !k.completed && dayDiff(k.dueAt) >= 0).map((k) => ({ at: at(k.dueAt!), item: { kind: "t", task: k } as Item }));
    const out = byDay([...soon, ...soonTasks], false);
    const undated: Item[] = [
      ...live.filter((a) => !a.dueAt && !isDone(a)).map((a): Item => ({ kind: "a", a })),
      ...myTasks.filter((k) => !k.dueAt && !k.completed).map((k): Item => ({ kind: "t", task: k })),
    ];
    if (undated.length) out.push({ key: "none", title: "No due date", data: undated });
    return out;
  }, [assignments, tasks, view, query, now]);

  const empty = query
    ? { symbol: "doc.fill" as const, title: "No matches", body: `Nothing matches "${query}".` }
    : view === 1
      ? { symbol: "checkmark.circle" as const, title: "Nothing missing", body: "You're caught up on every class." }
      : view === 2
        ? { symbol: "checkmark.circle" as const, title: "Nothing finished yet", body: "Work you check off or turn in shows up here." }
        : { symbol: "calendar" as const, title: "Nothing coming up", body: "New work from Canvas shows up here as soon as it's posted." };

  return (
    <Backdrop>
      <Stack.Screen
        options={{
          headerSearchBarOptions: { placeholder: "Search assignments", onChangeText: (e) => setQuery(e.nativeEvent.text), onCancelButtonPress: () => setQuery(""), hideWhenScrolling: true },
        }}
      />
      <SectionList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: 120 }}
        sections={groups}
        keyExtractor={(item) => (item.kind === "a" ? item.a.id : item.task.id)}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.segment}>
            <TabToolbar />
            <Segmented
              values={VIEWS.map((v, i) => (i === 1 && counts.missing ? `${v} (${counts.missing})` : v))}
              selectedIndex={view}
              onChange={(e) => {
                Haptics.selectionAsync();
                setView(e.nativeEvent.selectedSegmentIndex);
              }}
            />
          </View>
        }
        ListEmptyComponent={<Empty {...empty} />}
        renderSectionHeader={({ section }) => (
          <View style={styles.header}>
            <Text style={[type.title3, { color: t.label, fontWeight: "700" }]}>{section.title}</Text>
            {section.sub ? <Text style={[type.subhead, { color: t.secondary }]}>{section.sub}</Text> : null}
            <Text style={[type.subhead, styles.count, { color: section.tone === "danger" ? t.red : t.tertiary }]}>{section.data.length}</Text>
          </View>
        )}
        renderItem={({ item, index, section }) => {
          const first = index === 0;
          const last = index === section.data.length - 1;
          return (
            <View style={[styles.cell, { backgroundColor: t.card, borderColor: t.cardBorder }, first && styles.top, last && styles.bottom]}>
              {!first ? <View style={[styles.sep, { backgroundColor: t.separator }]} /> : null}
              {item.kind === "a" ? <AssignmentRow a={item.a} /> : <TaskRow task={item.task} />}
            </View>
          );
        }}
      />
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  segment: { marginHorizontal: 16, marginTop: 4, marginBottom: 2 },
  header: { flexDirection: "row", alignItems: "baseline", gap: 8, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 8 },
  count: { marginLeft: "auto", fontVariant: ["tabular-nums"] },
  cell: { marginHorizontal: 16, overflow: "hidden", borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  top: { borderTopLeftRadius: 26, borderTopRightRadius: 26, borderCurve: "continuous", borderTopWidth: StyleSheet.hairlineWidth },
  bottom: { borderBottomLeftRadius: 26, borderBottomRightRadius: 26, borderCurve: "continuous", borderBottomWidth: StyleSheet.hairlineWidth },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 56 },
});
