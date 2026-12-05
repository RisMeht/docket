import { useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { Segmented } from "../../../components/segmented";
import { Backdrop } from "../../../components/wallpaper";
import { EmptyState, ListCard, Skeleton, Card, T } from "../../../components/ui";
import { useStore } from "../../../lib/store";
import { dayDiff, dayLabel, startOfDay } from "../../../lib/dates";
import { className, isDone, isLate } from "../../../lib/work";
import { type, useTheme } from "../../../lib/theme";
import type { Assignment, Task } from "../../../lib/types";

type Mode = "upcoming" | "missing" | "starred" | "done";
const MODES: Mode[] = ["upcoming", "missing", "starred", "done"];
type Item = { kind: "a"; a: Assignment } | { kind: "t"; task: Task };
interface Group {
  key: string;
  title: string;
  sub?: string;
  tone?: "red";
  data: Item[];
}

const monthDay = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" });

/*
 * Every assignment, four ways, like the website's Upcoming, Missing,
 * Starred and Completed pages: what's coming (by day, with your tasks),
 * what's missing (newest first, the likeliest to still count), what you
 * starred and what's done (graded work shows its score). Search, a class
 * filter, tasks and hidden work sit in the navigation bar.
 */
export default function Assignments() {
  const t = useTheme();
  const params = useLocalSearchParams<{ view?: string }>();
  const { assignments, tasks, courses, refreshing, refresh, loadedAt } = useStore();
  const [mode, setMode] = useState<Mode>("upcoming");
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<string | null>(null);
  const [showTasks, setShowTasks] = useState(true);
  const [showHidden, setShowHidden] = useState(false);

  // Arriving from Today (Catch up, Starred) opens that view.
  const [linked, setLinked] = useState(params.view);
  if (params.view !== linked) {
    setLinked(params.view);
    if (params.view && MODES.includes(params.view as Mode)) setMode(params.view as Mode);
  }

  const missingCount = useMemo(() => assignments.filter((a) => !a.hidden && isLate(a)).length, [assignments]);

  const groups = useMemo<Group[]>(() => {
    const q = query.trim().toLowerCase();
    const match = (title: string, courseId: string | null, course?: string) =>
      (!only || courseId === only) && (!q || title.toLowerCase().includes(q) || (course ?? "").toLowerCase().includes(q));
    const live = assignments.filter((a) => (showHidden || !a.hidden) && match(a.name, a.courseId, className(a.course)));
    const asItems = (xs: Assignment[]) => xs.map((a): Item => ({ kind: "a", a }));
    const liveTasks = showTasks
      ? tasks.filter((k) => {
          const c = k.courseId ? courses.find((x) => x.id === k.courseId) : undefined;
          return match(k.title, k.courseId, c ? className(c) : "");
        })
      : [];

    if (mode === "missing") {
      const late = live.filter(isLate).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
      return [
        { key: "w", title: "This past week", tone: "red" as const, data: asItems(late.filter((a) => a.dueAt && dayDiff(a.dueAt) >= -7)) },
        { key: "o", title: "Older", data: asItems(late.filter((a) => !a.dueAt || dayDiff(a.dueAt) < -7)) },
      ].filter((g) => g.data.length);
    }

    if (mode === "starred") {
      const a = live.filter((x) => x.starred).sort((x, y) => (x.dueAt ?? "~").localeCompare(y.dueAt ?? "~"));
      const k = liveTasks.filter((x) => x.starred).sort((x, y) => (x.dueAt ?? "~").localeCompare(y.dueAt ?? "~"));
      return [
        { key: "a", title: "Assignments", data: asItems(a) },
        { key: "t", title: "Tasks", data: k.map((task): Item => ({ kind: "t", task })) },
      ].filter((g) => g.data.length);
    }

    if (mode === "done") {
      const done = live.filter(isDone).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
      const doneTasks = liveTasks.filter((k) => k.completed).sort((x, y) => (y.completedAt ?? "").localeCompare(x.completedAt ?? ""));
      return [
        { key: "g", title: "Graded", data: asItems(done.filter((a) => a.score != null || a.grade)) },
        { key: "d", title: "Turned in or done", data: asItems(done.filter((a) => a.score == null && !a.grade).slice(0, 80)) },
        { key: "t", title: "Finished tasks", data: doneTasks.slice(0, 40).map((task): Item => ({ kind: "t", task })) },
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
    for (const k of liveTasks) if (k.dueAt && !k.completed && dayDiff(k.dueAt) >= 0) put(k.dueAt, { kind: "t", task: k });
    const out: Group[] = [...byDay.entries()]
      .sort(([, x], [, y]) => x.at.getTime() - y.at.getTime())
      .map(([key, { at, items }]) => {
        const d = dayDiff(at.toISOString());
        return { key, title: dayLabel(at.toISOString()), sub: d < 7 && d > 1 ? monthDay.format(at) : d >= 7 ? undefined : undefined, data: items.sort((x, y) => x.at - y.at).map((x) => x.item) };
      });
    const undated: Item[] = [...asItems(live.filter((a) => !a.dueAt && !isDone(a))), ...liveTasks.filter((k) => !k.dueAt && !k.completed).map((task): Item => ({ kind: "t", task }))];
    if (undated.length) out.push({ key: "none", title: "No due date", data: undated });
    return out;
  }, [assignments, tasks, courses, mode, query, only, showTasks, showHidden]);

  const active = courses.filter((c) => c.isActive && !c.archived).sort((x, y) => className(x).localeCompare(className(y)));
  const onlyName = only ? className(courses.find((c) => c.id === only)) : null;
  const firstLoad = loadedAt === 0 && assignments.length === 0;

  return (
    <Backdrop>
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: "Search assignments and tasks",
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            onCancelButtonPress: () => setQuery(""),
            hideWhenScrolling: true,
            textColor: t.label,
            tintColor: t.accent,
          },
        }}
      />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button icon="person.crop.circle" accessibilityLabel="You" onPress={() => router.push("/you")} />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon={only || !showTasks || showHidden ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle"} accessibilityLabel="Filter">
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
          <Stack.Toolbar.MenuAction isOn={showHidden} icon="eye.slash" onPress={() => setShowHidden((s) => !s)}>
            Show hidden
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="New task" onPress={() => router.push("/new-task")} />
      </Stack.Toolbar>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        data={firstLoad ? [] : groups}
        keyExtractor={(g) => g.key}
        initialNumToRender={6}
        windowSize={9}
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 2 }}>
            <Segmented
              style={styles.segment}
              values={["Upcoming", missingCount ? `Missing ${missingCount}` : "Missing", "Starred", "Done"]}
              selectedIndex={MODES.indexOf(mode)}
              onChange={(e) => setMode(MODES[e.nativeEvent.selectedSegmentIndex])}
              appearance={t.dark ? "dark" : "light"}
            />
            {onlyName ? <T v="footnote" c="secondary" style={{ marginHorizontal: 4 }}>{`Showing ${onlyName} only`}</T> : null}
          </View>
        }
        ListEmptyComponent={
          firstLoad ? (
            <Card style={{ marginTop: 20, gap: 14 }}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={{ gap: 8 }}>
                  <Skeleton width="70%" height={16} />
                  <Skeleton width="40%" height={12} />
                </View>
              ))}
            </Card>
          ) : (
            <View style={{ marginTop: 20 }}>
              {query || only ? (
                <EmptyState symbol="magnifyingglass" title="No matches" body="Try another word or class." />
              ) : mode === "missing" ? (
                <EmptyState symbol="checkmark.seal.fill" title="Nothing missing" body="Everything past its due date is turned in. Nice work." />
              ) : mode === "starred" ? (
                <EmptyState symbol="star" title="Nothing starred" body="Hold an assignment or task and choose Star to keep it here." />
              ) : mode === "done" ? (
                <EmptyState symbol="checkmark.circle" title="Nothing finished yet" body="Work you turn in or mark done shows up here, with its grade." />
              ) : (
                <EmptyState symbol="calendar" title="Nothing coming up" body="New work from Canvas shows up here as soon as it's posted." action="Add a task" onAction={() => router.push("/new-task")} />
              )}
            </View>
          )
        }
        renderItem={({ item: g }) => (
          <View>
            <View style={styles.header}>
              <Text style={[type.title3, { color: g.tone === "red" ? t.red : t.label, fontWeight: "700" }]} accessibilityRole="header">
                {g.title}
              </Text>
              {g.sub ? <T v="subhead" c="secondary">{g.sub}</T> : null}
              <View style={{ flex: 1 }} />
              <T v="footnote" c="tertiary" style={type.num}>
                {g.data.length}
              </T>
            </View>
            <ListCard inset={56}>
              {g.data.map((item) => (item.kind === "a" ? <AssignmentRow key={item.a.id} a={item.a} showDay={mode !== "upcoming"} /> : <TaskRow key={item.task.id} task={item.task} showDay={mode !== "upcoming"} />))}
            </ListCard>
          </View>
        )}
      />
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  segment: { height: 34 },
  header: { flexDirection: "row", alignItems: "baseline", gap: 8, paddingHorizontal: 4, paddingTop: 22, paddingBottom: 8 },
});
