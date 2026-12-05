import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { AssignmentRow } from "../../../components/rows";
import { Section } from "../../../components/section";
import { Empty } from "../../../components/empty";
import { GlassCard } from "../../../components/glass-card";
import { ClassBadge } from "../../../components/class-badge";
import { Segmented } from "../../../components/segmented";
import { Backdrop } from "../../../components/wallpaper";
import { useStore, isDone } from "../../../lib/store";
import { dayDiff, dayLabel } from "../../../lib/dates";
import { gradeShort, percent, scoreColor } from "../../../lib/grades";
import { type, useTheme } from "../../../lib/theme";

export default function ClassScreen() {
  const t = useTheme();
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const { courses, assignments } = useStore();
  const course = courses.find((c) => c.id === id);
  const [view, setView] = useState(tab === "grades" ? 1 : 0);

  const groups = useMemo(() => {
    const mine = assignments.filter((a) => a.courseId === id && !a.hidden);
    const missing = mine.filter((a) => (a.status === "missing" || a.status === "overdue") && !isDone(a));
    const coming = mine.filter((a) => !isDone(a) && (!a.dueAt || dayDiff(a.dueAt) >= 0)).sort((x, y) => (x.dueAt ?? "~").localeCompare(y.dueAt ?? "~"));
    const done = mine
      .filter(isDone)
      .sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""))
      .slice(0, 15);
    const graded = mine.filter((a) => a.score != null || a.grade).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""));
    return { missing, coming, done, graded };
  }, [assignments, id]);

  if (!course) return <Empty symbol="questionmark.folder" title="Class not found" />;
  const grade = gradeShort(course);

  return (
    <Backdrop>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 120 }}>
        <Stack.Screen options={{ title: course.name, headerLargeTitle: false }} />
        <View style={styles.hero}>
          <ClassBadge course={course} size={68} />
          <Text style={[type.title2, { color: t.label, textAlign: "center" }]}>{course.name}</Text>
          <View style={styles.stats}>
            <Stat label="Grade" value={grade ?? "None"} color={scoreColor(course.currentScore, t)} />
            <Stat label="Missing" value={String(groups.missing.length)} color={groups.missing.length ? t.red : t.label} />
            <Stat label="Coming up" value={String(groups.coming.length)} color={t.label} />
          </View>
        </View>
        <View style={styles.segment}>
          <Segmented
            values={["Work", "Grades"]}
            selectedIndex={view}
            onChange={(e) => {
              Haptics.selectionAsync();
              setView(e.nativeEvent.selectedSegmentIndex);
            }}
          />
        </View>

        {view === 0 ? (
          <>
            {groups.missing.length + groups.coming.length + groups.done.length === 0 ? <Empty symbol="checkmark.circle" title="No work yet" body="Assignments from this class show up here." /> : null}
            <Section title="Missing">
              {groups.missing.map((a) => (
                <AssignmentRow key={a.id} a={a} showDay hideClass />
              ))}
            </Section>
            <Section title="Coming up">
              {groups.coming.map((a) => (
                <AssignmentRow key={a.id} a={a} showDay hideClass />
              ))}
            </Section>
            <Section title="Done">
              {groups.done.map((a) => (
                <AssignmentRow key={a.id} a={a} showDay hideClass />
              ))}
            </Section>
          </>
        ) : groups.graded.length === 0 ? (
          <Empty symbol="graduationcap.fill" title="No grades yet" body="Scores appear here as soon as your teacher posts them." />
        ) : (
          <Section title="Graded work" footer="Grades come from Canvas. Your teacher may weight categories differently.">
            {groups.graded.map((a) => {
              const p = percent(a);
              return (
                <Pressable key={a.id} onPress={() => router.push({ pathname: "/assignment/[id]", params: { id: a.id } })} style={({ pressed }) => [styles.gradeRow, pressed && { backgroundColor: t.cardPressed }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text numberOfLines={2} style={[type.body, { color: t.label }]}>
                      {a.name}
                    </Text>
                    <Text style={[type.subhead, { color: t.secondary }]}>{a.dueAt ? dayLabel(a.dueAt) : "No due date"}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={[type.headline, { color: scoreColor(p, t), fontVariant: ["tabular-nums"] }]}>{p != null ? `${Math.round(p)}%` : a.grade}</Text>
                    {a.score != null && a.pointsPossible ? (
                      <Text style={[type.footnote, { color: t.secondary, fontVariant: ["tabular-nums"] }]}>
                        {Math.round(a.score * 100) / 100} / {a.pointsPossible}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </Section>
        )}
      </ScrollView>
    </Backdrop>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  const t = useTheme();
  return (
    <GlassCard style={styles.stat}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.statValue, { color }]}>
        {value}
      </Text>
      <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>{label}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 8 },
  stats: { flexDirection: "row", gap: 10, alignSelf: "stretch", marginTop: 8 },
  stat: { flex: 1, alignItems: "center", paddingVertical: 12, paddingHorizontal: 6, borderRadius: 20, gap: 2 },
  statValue: { fontSize: 22, fontWeight: "700", fontVariant: ["tabular-nums"] },
  segment: { marginHorizontal: 16, marginTop: 18 },
  gradeRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 60 },
});
