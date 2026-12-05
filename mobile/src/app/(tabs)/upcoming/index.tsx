import { useMemo } from "react";
import { RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { Empty } from "../../../components/empty";
import { NewTaskButton } from "../../../components/new-task-button";
import { useStore, isDone } from "../../../lib/store";
import { dayDiff, dayLabel, startOfDay } from "../../../lib/dates";
import { type, useTheme } from "../../../lib/theme";
import type { Assignment, Task } from "../../../lib/types";
import { Backdrop } from "../../../components/wallpaper";

type Item = { kind: "a"; a: Assignment } | { kind: "t"; task: Task };
interface DaySection {
  key: string;
  title: string;
  sub?: string;
  data: Item[];
}

const sub = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" });

export default function Upcoming() {
  const t = useTheme();
  const { assignments, tasks, refreshing, refresh } = useStore();

  const sections = useMemo<DaySection[]>(() => {
    const byDay = new Map<string, { at: Date; items: { at: number; item: Item }[] }>();
    const put = (iso: string, item: Item) => {
      const at = startOfDay(new Date(iso));
      const key = at.toISOString();
      const bucket = byDay.get(key) ?? { at, items: [] };
      bucket.items.push({ at: new Date(iso).getTime(), item });
      byDay.set(key, bucket);
    };
    for (const a of assignments) if (a.dueAt && !a.hidden && !isDone(a) && dayDiff(a.dueAt) >= 0) put(a.dueAt, { kind: "a", a });
    for (const k of tasks) if (k.dueAt && !k.completed && dayDiff(k.dueAt) >= 0) put(k.dueAt, { kind: "t", task: k });

    const out: DaySection[] = [...byDay.entries()]
      .sort(([, x], [, y]) => x.at.getTime() - y.at.getTime())
      .map(([key, { at, items }]) => {
        const label = dayLabel(at.toISOString());
        return {
          key,
          title: label,
          sub: label === "Today" || label === "Tomorrow" || dayDiff(at.toISOString()) < 7 ? sub.format(at) : undefined,
          data: items.sort((x, y) => x.at - y.at).map((x) => x.item),
        };
      });
    const undated = assignments.filter((a) => !a.dueAt && !a.hidden && !isDone(a)).map((a): Item => ({ kind: "a", a }));
    if (undated.length) out.push({ key: "none", title: "No due date", data: undated });
    return out;
  }, [assignments, tasks]);

  return (
    <Backdrop>
      <SectionList
       
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: 120 }}
        sections={sections}
        keyExtractor={(item) => (item.kind === "a" ? item.a.id : item.task.id)}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={<NewTaskButton />}
        ListEmptyComponent={<Empty symbol="calendar" title="Nothing coming up" body="New work from Canvas shows up here as soon as it's posted." />}
        renderSectionHeader={({ section }) => (
          <View style={styles.header}>
            <Text style={[type.title3, { color: t.label, fontWeight: "700" }]}>{section.title}</Text>
            {section.sub ? <Text style={[type.subhead, { color: t.secondary }]}>{section.sub}</Text> : null}
          </View>
        )}
        renderItem={({ item, index, section }) => {
          const firstRow = index === 0;
          const lastRow = index === section.data.length - 1;
          return (
            <View
              style={[
                styles.cell,
                { backgroundColor: t.card },
                firstRow && styles.top,
                lastRow && styles.bottom,
              ]}
            >
              {!firstRow ? <View style={[styles.sep, { backgroundColor: t.separator }]} /> : null}
              {item.kind === "a" ? <AssignmentRow a={item.a} /> : <TaskRow task={item.task} />}
            </View>
          );
        }}
      />
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "baseline", gap: 8, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 8 },
  cell: { marginHorizontal: 16, overflow: "hidden" },
  top: { borderTopLeftRadius: 26, borderTopRightRadius: 26, borderCurve: "continuous" },
  bottom: { borderBottomLeftRadius: 26, borderBottomRightRadius: 26, borderCurve: "continuous" },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 56 },
});
