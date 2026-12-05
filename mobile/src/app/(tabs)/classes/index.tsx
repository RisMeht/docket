import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Stack, router } from "expo-router";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useUnread } from "../../../components/header";
import { Backdrop } from "../../../components/wallpaper";
import { CourseCover } from "../../../components/course-cover";
import { EmptyState, Glass, PressScale, T } from "../../../components/ui";
import { useStore } from "../../../lib/store";
import { radius, useTheme } from "../../../lib/theme";
import type { Assignment, Course } from "../../../lib/types";

/** Classes, the website's /courses: "N this term", the Classes / Grades
 * switch, then a card per class with its cover art, to do, missing and
 * how much is done. Past classes follow. */
export default function Classes() {
  const t = useTheme();
  const unread = useUnread();
  const { courses, assignments, refreshing, refresh } = useStore();
  const active = courses.filter((c) => c.isActive && !c.archived);
  const inactive = courses.filter((c) => !c.isActive || c.archived);

  return (
    <Backdrop>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="tray" accessibilityLabel={unread ? `Inbox, ${unread} unread` : "Inbox"} onPress={() => router.push("/inbox")}>
          {unread ? <Stack.Toolbar.Badge>{String(unread)}</Stack.Toolbar.Badge> : null}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <View style={styles.head}>
          <T v="subhead" c="secondary">
            {active.length ? `${active.length} this term` : "From Canvas"}
          </T>
          <Switch />
        </View>
        {courses.length === 0 ? (
          <EmptyState symbol="book" title="No classes yet" body="Connect Canvas in Settings and your classes show up here." action="Connect Canvas" onAction={() => router.push("/connect-canvas")} />
        ) : (
          <>
            {active.map((c, i) => (
              <ClassCard key={c.id} c={c} assignments={assignments} i={i} />
            ))}
            {inactive.length ? (
              <>
                <Glass kind="chrome" r={999} style={styles.pastLabel}>
                  <T v="footnote" c="secondary" style={{ fontWeight: "600" }}>
                    Past classes
                  </T>
                </Glass>
                {inactive.map((c, i) => (
                  <ClassCard key={c.id} c={c} assignments={assignments} i={i} past />
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Backdrop>
  );

  function Switch() {
    return (
      <View style={[styles.switch, { backgroundColor: t.fill }]}>
        <View style={[styles.switchOn, { backgroundColor: t.selected }]}>
          <T v="subhead" style={{ fontWeight: "600" }}>
            Classes
          </T>
        </View>
        <PressScale onPress={() => router.push("/grades")} style={styles.switchOff} accessibilityRole="tab">
          <T v="subhead" c="secondary" style={{ fontWeight: "600", textAlign: "center" }}>
            Grades
          </T>
        </PressScale>
      </View>
    );
  }
}

function ClassCard({ c, assignments, i, past }: { c: Course; assignments: Assignment[]; i: number; past?: boolean }) {
  const t = useTheme();
  const mine = assignments.filter((a) => a.courseId === c.id && !a.hidden);
  const todo = mine.filter((a) => a.status === "upcoming" || a.status === "due_today").length;
  const missing = mine.filter((a) => a.status === "missing" || a.status === "overdue").length;
  const done = mine.filter((a) => a.status === "completed").length;
  const pct = mine.length ? Math.round((done / mine.length) * 100) : 0;
  const grade = c.currentGrade ?? (c.currentScore != null ? `${Math.round(c.currentScore * 10) / 10}%` : null);
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(i, 8) * 40).duration(320)}>
      <PressScale onPress={() => router.push({ pathname: "/classes/[id]", params: { id: c.id } })} accessibilityRole="button" accessibilityLabel={`${c.name}, ${todo} to do${missing ? `, ${missing} missing` : ""}, ${grade ?? `${pct}% done`}`}>
        <Glass r={radius.lg} style={styles.card}>
          <View style={styles.cover}>
            <CourseCover seed={c.id} color={c.color || t.accent} muted={past} />
            {c.courseCode && c.courseCode !== c.name ? (
              <View style={styles.code}>
                <T v="caption" numberOfLines={1} style={{ color: "#171717", fontWeight: "600" }}>
                  {c.courseCode}
                </T>
              </View>
            ) : null}
          </View>
          <View style={styles.body}>
            <T v="callout" numberOfLines={2} style={{ fontWeight: "600" }}>
              {c.name}
            </T>
            {c.term ? (
              <T v="footnote" c="secondary" style={{ marginTop: 2 }}>
                {c.term}
              </T>
            ) : null}
            <View style={styles.stats}>
              <T v="footnote" c="secondary">
                <T v="footnote" style={{ fontWeight: "600", fontVariant: ["tabular-nums"] }}>
                  {String(todo)}
                </T>
                {" to do"}
              </T>
              {missing > 0 ? (
                <>
                  <T v="footnote" c="tertiary">
                    ·
                  </T>
                  <T v="footnote" c="red" style={{ fontWeight: "600" }}>{`${missing} missing`}</T>
                </>
              ) : null}
              <View style={{ flex: 1 }} />
              {grade ? (
                <T v="subhead" style={{ fontWeight: "600", fontVariant: ["tabular-nums"] }}>
                  {grade}
                </T>
              ) : (
                <T v="footnote" c="tertiary" style={{ fontVariant: ["tabular-nums"] }}>{`${pct}% done`}</T>
              )}
            </View>
            <View style={[styles.track, { backgroundColor: t.fill }]}>
              <View style={[styles.fill, { width: `${pct}%`, backgroundColor: c.color || t.accent }]} />
            </View>
          </View>
        </Glass>
      </PressScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 130, gap: 14 },
  head: { gap: 12, marginBottom: 2 },
  switch: { flexDirection: "row", borderRadius: 999, padding: 3 },
  switchOn: { flex: 1, height: 36, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  switchOff: { flex: 1, height: 36, justifyContent: "center" },
  card: { overflow: "hidden" },
  cover: { height: 56, overflow: "hidden" },
  code: { position: "absolute", left: 14, bottom: 10, backgroundColor: "rgba(255,255,255,0.9)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, maxWidth: "80%" },
  body: { padding: 16 },
  stats: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 16 },
  track: { height: 4, borderRadius: 2, marginTop: 8, overflow: "hidden" },
  fill: { height: 4, borderRadius: 2 },
  pastLabel: { alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 4, marginTop: 4 },
});
