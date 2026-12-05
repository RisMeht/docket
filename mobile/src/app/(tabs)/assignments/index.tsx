import { useMemo, useState } from "react";
import { RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { Empty } from "../../../components/empty";
import { Segmented } from "../../../components/segmented";
import { Backdrop } from "../../../components/wallpaper";
import { useStore } from "../../../lib/store";
import { dayDiff, dayLabel, startOfDay } from "../../../lib/dates";
import { className, isDone, isLate } from "../../../lib/work";
import { radius, type, useTheme } from "../../../lib/theme";
import type { Assignment, Task } from "../../../lib/types";

type View_ = "upcoming" | "missing" | "done";
const VIEWS: View_[] = ["upcoming", "missing", "done"];
type Item = { kind: "a"; a: Assignment } | { kind: "t"; task: Task };
interface Group {
  key: string;
  title: string;
  sub?: string;
  data: Item[];
}

const monthDay = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" });

/*
 * Every assignment, three ways: what's coming (by day, with your tasks),
 * what's missing (newest first, the likeliest to still count) and what's
 * done (graded work shows its score). Search and a class filter sit in the
 * navigation bar, like Mail and Reminders.
 */
export default function Assignments() {
  const t = useTheme();
  const params = useLocalSearchParams<{ view?: string }>();
  const { assignments, tasks, courses, refreshing, refresh } = useStore();
  const [view, setView] = useState<View_>("upcoming");
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<string | null>(null);
  const [showTasks, setShowTasks] = useState(true);

  // Arriving from Today's Catch up opens Missing.
  const [linked, setLinked] = useState(params.view);
  if (params.view !== linked) {
    setLinked(params.view);
    if (params.view && VIEWS.includes(params.view as View_)) setView(params.view as View_);
  }

  const counts = useMemo(() => {
    const live = assignments.filter((a) => !a.hidden);
    return { missing: live.filter(isLate).length };
  }, [assignments]);

  const groups = useMemo<Group[]>(() => {
    const q = query.trim().toLowerCase();
    const match = (title: string, courseId: string | null, course?: string) =>
      (!only || courseId === only) && (!q || title.toLowerCase().includes(q) || (course ?? "").toLowerCase().includes(q));
    const live = assignments.filter((a) => !a.hidden && match(a.name, a.courseId, className(a.course)));

    if (view === "missing") {
      const late = live.filter(isLate).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
      const week = late.filter((a) => a.dueAt && dayDiff(a.dueAt) >= -7);
      const older = late.filter((a) => !a.dueAt || dayDiff(a.dueAt) < -7);
      return [
        { key: "w", title: "This past week", data: week.map((a): Item => ({ kind: "a", a })) },
        { key: "o", title: "Older", data: older.map((a): Item => ({ kind: "a", a })) },
      ].filter((g) => g.data.length);
    }

    if (view === "done") {
      const done = live.filter(isDone).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
      const graded = done.filter((a) => a.score != null || a.grade);
      const rest = done.filter((a) => a.score == null && !a.grade);
      return [
        { key: "g", title: "Graded", data: graded.map((a): Item => ({ kind: "a", a })) },
        { key: "d", title: "Turned in or done", data: rest.slice(0, 60).map((a): Item => ({ kind: "a", a })) },
      ].filter((g) => g.data.length);
    }

    const byDay = new Map<string, { at: Date; items: { at: number; item: Item }[] }>();
    const put = (iso: string, item: Item) => {
      const at = startOfDay(new Date(iso));
      const key = at.toISOString();
      const bucket = byDay.get(key) ?? { at, items: [] };
      bucket.items.push({ at: new Date(iso).getTime(), item });
      byDay.set(key, bucket);
    };
    for (const a of live) if (a.dueAt && !isDone(a) && dayDiff(a.dueAt) >= 0) put(a.dueAt, { kind: "a", a });
    if (showTasks)
      for (const k of tasks) {
        const c = k.courseId ? courses.find((x) => x.id === k.courseId) : undefined;
        if (k.dueAt && !k.completed && dayDiff(k.dueAt) >= 0 && match(k.title, k.courseId, c ? className(c) : "")) put(k.dueAt, { kind: "t", task: k });
      }
    const out: Group[] = [...byDay.entries()]
      .sort(([, x], [, y]) => x.at.getTime() - y.at.getTime())
      .map(([key, { at, items }]) => {
        const label = dayLabel(at.toISOString());
        const d = dayDiff(at.toISOString());
        return { key, title: label, sub: d < 7 ? monthDay.format(at) : undefined, data: items.sort((x, y) => x.at - y.at).map((x) => x.item) };
      });
    const undated = live.filter((a) => !a.dueAt && !isDone(a)).map((a): Item => ({ kind: "a", a }));
    if (undated.length) out.push({ key: "none", title: "No due date", data: undated });
    return out;
  }, [assignments, tasks, courses, view, query, only, showTasks]);

  const active = courses.filter((c) => c.isActive && !c.archived).sort((x, y) => className(x).localeCompare(className(y)));
  const onlyName = only ? className(courses.find((c) => c.id === only)) : null;

  return (
    <Backdrop>
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: "Search assignments",
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            onCancelButtonPress: () => setQuery(""),
            hideWhenScrolling: true,
          },
        }}
      />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon={only || !showTasks ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle"} accessibilityLabel="Filter">
          <Stack.Toolbar.MenuAction isOn={!only} onPress={() => setOnly(null)}>
            All classes
          </Stack.Toolbar.MenuAction>
          {active.map((c) => (
            <Stack.Toolbar.MenuAction key={c.id} isOn={only === c.id} onPress={() => setOnly(only === c.id ? null : c.id)}>
              {className(c)}
            </Stack.Toolbar.MenuAction>
          ))}
          <Stack.Toolbar.MenuAction isOn={showTasks} icon="checklist" onPress={() => setShowTasks((s) => !s)}>
            Show my tasks
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="New task" onPress={() => router.push("/new-task")} />
        <Stack.Toolbar.Button icon="person.crop.circle" accessibilityLabel="You" onPress={() => router.push("/you")} />
      </Stack.Toolbar>
      <SectionList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        sections={groups}
        keyExtractor={(item) => (item.kind === "a" ? item.a.id : item.task.id)}
        stickySectionHeadersEnabled={false}
        initialNumToRender={14}
        windowSize={11}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 4 }}>
            <Segmented
              style={styles.segment}
              values={["Upcoming", counts.missing ? `Missing (${counts.missing})` : "Missing", "Done"]}
              selectedIndex={VIEWS.indexOf(view)}
              onChange={(e) => setView(VIEWS[e.nativeEvent.selectedSegmentIndex])}
            />
            {onlyName ? <Text style={[type.footnote, { color: t.secondary, marginHorizontal: 4 }]}>{`Showing ${onlyName} only`}</Text> : null}
          </View>
        }
        ListEmptyComponent={
          query || only ? (
            <Empty symbol="magnifyingglass" title="No matches" body="Try another word or class." />
          ) : view === "missing" ? (
            <Empty symbol="checkmark.seal.fill" title="Nothing missing" body="Everything past its due date is turned in. Nice work." />
          ) : view === "done" ? (
            <Empty symbol="checkmark.circle" title="Nothing finished yet" body="Work you turn in or mark done shows up here, with its grade." />
          ) : (
            <Empty symbol="calendar" title="Nothing coming up" body="New work from Canvas shows up here as soon as it's posted." />
          )
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.header}>
            <Text style={[type.title3, { color: view === "missing" ? t.red : t.label, fontWeight: "700" }]}>{section.title}</Text>
            {section.sub ? <Text style={[type.subhead, { color: t.secondary }]}>{section.sub}</Text> : null}
          </View>
        )}
        renderItem={({ item, index, section }) => {
          const firstRow = index === 0;
          const lastRow = index === section.data.length - 1;
          return (
            <View style={[styles.cell, { backgroundColor: t.card, borderColor: t.cardBorder }, firstRow && styles.top, lastRow && styles.bottom]}>
              {!firstRow ? <View style={[styles.sep, { backgroundColor: t.separator }]} /> : null}
              {item.kind === "a" ? <AssignmentRow a={item.a} showDay={view !== "upcoming"} /> : <TaskRow task={item.task} />}
            </View>
          );
        }}
      />
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 120 },
  segment: { height: 34 },
  header: { flexDirection: "row", alignItems: "baseline", gap: 8, paddingHorizontal: 4, paddingTop: 22, paddingBottom: 8 },
  cell: { overflow: "hidden", borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  top: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderCurve: "continuous", borderTopWidth: StyleSheet.hairlineWidth },
  bottom: { borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, borderCurve: "continuous", borderBottomWidth: StyleSheet.hairlineWidth },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 54 },
});
