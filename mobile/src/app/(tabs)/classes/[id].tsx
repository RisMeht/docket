import { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { AssignmentRow } from "../../../components/rows";
import { Empty } from "../../../components/empty";
import { ClassBadge } from "../../../components/class-badge";
import { Segmented } from "../../../components/segmented";
import { Card, ListCard, Ring, Row, Stat, withAlpha } from "../../../components/ui";
import { Backdrop } from "../../../components/wallpaper";
import { useStore } from "../../../lib/store";
import { api } from "../../../lib/api";
import { dayDiff } from "../../../lib/dates";
import { parseInstructions } from "../../../lib/html";
import { className, gradeColor, isDone, isLate } from "../../../lib/work";
import { type, useTheme } from "../../../lib/theme";

type Tab = "coming" | "missing" | "graded";
const TABS: Tab[] = ["coming", "missing", "graded"];

/** One class: its grade, what's coming, what's missing, what's graded, and the syllabus. */
export default function ClassScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { courses, assignments } = useStore();
  const course = courses.find((c) => c.id === id) as (ReturnType<typeof useStore>["courses"][number] & { hasSyllabus?: boolean }) | undefined;
  const [tab, setTab] = useState<Tab>("coming");
  const [syllabus, setSyllabus] = useState<string | null | undefined>(undefined);
  const [open, setOpen] = useState(false);

  const g = useMemo(() => {
    const mine = assignments.filter((a) => a.courseId === id && !a.hidden);
    return {
      missing: mine.filter(isLate).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? "")),
      coming: mine.filter((a) => !isDone(a) && (!a.dueAt || dayDiff(a.dueAt) >= 0)).sort((x, y) => (x.dueAt ?? "9").localeCompare(y.dueAt ?? "9")),
      graded: mine.filter((a) => a.score != null || a.grade).sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? "")),
    };
  }, [assignments, id]);

  const doc = useMemo(() => parseInstructions(syllabus), [syllabus]);

  if (!course) return <Empty symbol="questionmark.folder" title="Class not found" />;
  const grade = course.currentGrade ?? (course.currentScore != null ? `${Math.round(course.currentScore)}%` : null);
  const ratio = course.currentScore != null ? course.currentScore / 100 : null;
  const list = g[tab];

  const toggleSyllabus = () => {
    setOpen((o) => !o);
    if (syllabus === undefined)
      api<{ syllabusBody?: string | null }>(`/api/courses/${course.id}`)
        .then((d) => setSyllabus(d.syllabusBody ?? null))
        .catch(() => setSyllabus(null));
  };

  return (
    <Backdrop>
      <Stack.Screen options={{ title: className(course) }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Card padded={false}>
          <View style={[styles.wash, { backgroundColor: withAlpha(course.color, t.dark ? 0.3 : 0.18) }]} />
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <ClassBadge course={course} size={56} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.title2, { color: t.label }]} numberOfLines={2}>
                  {className(course)}
                </Text>
                {course.name !== className(course) ? (
                  <Text style={[type.footnote, { color: t.secondary }]} numberOfLines={1}>
                    {course.name}
                  </Text>
                ) : null}
              </View>
              {grade ? (
                <Ring size={62} stroke={6} progress={ratio ?? 1} color={ratio != null ? gradeColor(ratio, t) : course.color}>
                  <Text style={[type.subhead, type.rounded, { color: t.label, fontWeight: "700" }]}>{grade}</Text>
                </Ring>
              ) : null}
            </View>
            <View style={[styles.stats, { borderTopColor: t.separator }]}>
              <Stat value={String(g.coming.length)} label="Coming up" />
              <Stat value={String(g.missing.length)} label="Missing" color={g.missing.length ? t.red : undefined} />
              <Stat value={String(g.graded.length)} label="Graded" />
            </View>
          </View>
        </Card>

        <Segmented
          style={styles.segment}
          values={["Coming up", g.missing.length ? `Missing (${g.missing.length})` : "Missing", "Graded"]}
          selectedIndex={TABS.indexOf(tab)}
          onChange={(e) => setTab(TABS[e.nativeEvent.selectedSegmentIndex])}
        />

        {list.length ? (
          <ListCard inset={54}>
            {list.slice(0, 40).map((a) => (
              <AssignmentRow key={a.id} a={a} showDay />
            ))}
          </ListCard>
        ) : (
          <Card>
            <Text style={[type.callout, { color: t.secondary }]}>
              {tab === "coming" ? "Nothing coming up in this class." : tab === "missing" ? "Nothing missing. Nice work." : "No graded work yet."}
            </Text>
          </Card>
        )}

        {course.hasSyllabus ? (
          <View style={{ marginTop: 22 }}>
            <ListCard inset={58}>
              <Row symbol="doc.text" tile={course.color} title="Syllabus" accessory="none" onPress={toggleSyllabus} trailing={<Text style={[type.subhead, { color: t.accent }]}>{open ? "Hide" : "Show"}</Text>} />
              {open ? (
                <View style={styles.syllabus}>
                  {syllabus === undefined ? (
                    <ActivityIndicator style={{ alignSelf: "flex-start" }} />
                  ) : doc.blocks.length === 0 ? (
                    <Text style={[type.body, { color: t.secondary }]}>{"Couldn't load the syllabus."}</Text>
                  ) : (
                    doc.blocks.map((b, i) => (
                      <Text key={i} selectable style={[b.kind === "h" ? type.headline : type.body, { color: t.label, lineHeight: b.kind === "h" ? undefined : 24 }]}>
                        {b.kind === "li" ? `•  ${b.text}` : b.text}
                      </Text>
                    ))
                  )}
                </View>
              ) : null}
            </ListCard>
          </View>
        ) : null}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 120, paddingTop: 4 },
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 96 },
  hero: { padding: 16, gap: 16 },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  stats: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 14 },
  segment: { height: 34, marginVertical: 16 },
  syllabus: { padding: 16, gap: 10 },
});
