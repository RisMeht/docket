import { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { AssignmentRow } from "../../../components/rows";
import { Section } from "../../../components/section";
import { Empty } from "../../../components/empty";
import { ClassBadge } from "../../../components/class-badge";
import { useStore, isDone } from "../../../lib/store";
import { dayDiff } from "../../../lib/dates";
import { type, useTheme } from "../../../lib/theme";
import { Backdrop } from "../../../components/wallpaper";

export default function ClassScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { courses, assignments } = useStore();
  const course = courses.find((c) => c.id === id);

  const groups = useMemo(() => {
    const mine = assignments.filter((a) => a.courseId === id && !a.hidden);
    const missing = mine.filter((a) => (a.status === "missing" || a.status === "overdue") && !isDone(a));
    const coming = mine.filter((a) => !isDone(a) && (!a.dueAt || dayDiff(a.dueAt) >= 0));
    const done = mine
      .filter(isDone)
      .sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""))
      .slice(0, 15);
    return { missing, coming, done };
  }, [assignments, id]);

  if (!course) return <Empty symbol="questionmark.folder" title="Class not found" />;
  const grade = course.currentGrade ?? (course.currentScore != null ? `${Math.round(course.currentScore)}%` : null);

  return (
    <Backdrop>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 120 }}>
        <Stack.Screen options={{ title: course.name }} />
        <View style={styles.hero}>
          <ClassBadge course={course} size={64} />
          <Text style={[type.title2, { color: t.label, textAlign: "center" }]}>{course.name}</Text>
          <View style={styles.stats}>
            {grade ? <Stat label="Grade" value={grade} /> : null}
            <Stat label="Missing" value={String(groups.missing.length)} danger={groups.missing.length > 0} />
            <Stat label="Coming up" value={String(groups.coming.length)} />
          </View>
        </View>
        <Section title="Missing">
          {groups.missing.map((a) => (
            <AssignmentRow key={a.id} a={a} showDay />
          ))}
        </Section>
        <Section title="Coming up">
          {groups.coming.map((a) => (
            <AssignmentRow key={a.id} a={a} showDay />
          ))}
        </Section>
        <Section title="Done">
          {groups.done.map((a) => (
            <AssignmentRow key={a.id} a={a} showDay />
          ))}
        </Section>
      </ScrollView>
    </Backdrop>
  );
}

function Stat({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  const t = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: t.card }]}>
      <Text style={[styles.statValue, { color: danger ? t.red : t.label }]}>{value}</Text>
      <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: 10, paddingHorizontal: 20, paddingTop: 8 },
  stats: { flexDirection: "row", gap: 10, alignSelf: "stretch", marginTop: 8 },
  stat: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 20, borderCurve: "continuous", gap: 2 },
  statValue: { fontSize: 22, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
