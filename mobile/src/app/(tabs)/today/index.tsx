import { useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Icon, type IconName } from "../../../components/icon";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { Section } from "../../../components/section";
import { Empty } from "../../../components/empty";
import { NewTaskButton } from "../../../components/new-task-button";
import { useStore, isDone } from "../../../lib/store";
import { dayDiff, fullDate, greeting } from "../../../lib/dates";
import { type, useTheme } from "../../../lib/theme";
import { Backdrop } from "../../../components/wallpaper";

export default function Today() {
  const t = useTheme();
  const { me, assignments, tasks, refreshing, refresh } = useStore();

  const view = useMemo(() => {
    const live = assignments.filter((a) => !a.hidden);
    const missing = live.filter((a) => (a.status === "missing" || a.status === "overdue") && !isDone(a));
    const today = live.filter((a) => a.dueAt && dayDiff(a.dueAt) === 0);
    const tomorrow = live.filter((a) => a.dueAt && dayDiff(a.dueAt) === 1 && !isDone(a));
    const week = live.filter((a) => a.dueAt && dayDiff(a.dueAt) >= 0 && dayDiff(a.dueAt) < 7 && !isDone(a));
    const todayTasks = tasks.filter((k) => !k.completed && (!k.dueAt || dayDiff(k.dueAt) <= 0));
    return { missing, today, tomorrow, week, todayTasks, left: today.filter((a) => !isDone(a)).length };
  }, [assignments, tasks]);

  const first = me?.name?.split(" ")[0];
  const nothing = view.missing.length + view.today.length + view.todayTasks.length + view.tomorrow.length === 0;

  return (
    <Backdrop>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
       
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <NewTaskButton />
        <Text style={[type.subhead, styles.date, { color: t.secondary }]}>
          {fullDate(new Date())}
          {first ? `  ·  ${greeting()}, ${first}` : ""}
        </Text>

        <View style={styles.tiles}>
          <Tile symbol="sun.max.fill" color={t.accent} count={view.left} label="Due today" />
          <Tile symbol="exclamationmark.circle.fill" color={t.red} count={view.missing.length} label="Missing" />
          <Tile symbol="calendar" color={t.gold} count={view.week.length} label="This week" />
        </View>

        {nothing ? <Empty symbol="checkmark.circle" title="You're all caught up" body="Nothing due today or tomorrow. Enjoy it." /> : null}

        <Section title="Missing">
          {view.missing.map((a) => (
            <AssignmentRow key={a.id} a={a} showDay />
          ))}
        </Section>
        <Section title="Due today">
          {view.today.map((a) => (
            <AssignmentRow key={a.id} a={a} />
          ))}
        </Section>
        <Section title="Tasks">
          {view.todayTasks.map((k) => (
            <TaskRow key={k.id} task={k} />
          ))}
        </Section>
        <Section title="Tomorrow">
          {view.tomorrow.map((a) => (
            <AssignmentRow key={a.id} a={a} />
          ))}
        </Section>
      </ScrollView>
    </Backdrop>
  );
}

function Tile({ symbol, color, count, label }: { symbol: IconName; color: string; count: number; label: string }) {
  const t = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: t.card, borderColor: t.cardBorder }]} accessible accessibilityLabel={`${count} ${label}`}>
      <View style={styles.tileTop}>
        <View style={[styles.tileIcon, { backgroundColor: color }]}>
          <Icon name={symbol} size={16} tintColor="#fff" weight="semibold" />
        </View>
        <Text style={[styles.count, { color: t.label }]}>{count}</Text>
      </View>
      <Text numberOfLines={1} style={[type.subhead, { color: t.secondary, fontWeight: "600" }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 120 },
  date: { marginHorizontal: 20, marginTop: 2 },
  tiles: { flexDirection: "row", gap: 10, marginHorizontal: 16, marginTop: 16 },
  tile: { flex: 1, borderRadius: 22, borderCurve: "continuous", padding: 12, gap: 8, borderWidth: StyleSheet.hairlineWidth },
  tileTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  tileIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  count: { fontSize: 26, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
