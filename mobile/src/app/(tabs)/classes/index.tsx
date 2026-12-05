import { useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { Card, EmptyState, Glass, PressScale, Ring, T } from "../../../components/ui";
import { useStore, isDone } from "../../../lib/store";
import { dayDiff, dayLabel } from "../../../lib/dates";
import { className, isLate } from "../../../lib/work";
import { scoreColor } from "../../../lib/grades";
import { inkOn, readable, soft, type, useTheme } from "../../../lib/theme";

/**
 * Classes, like the website's: your average up top, then a card per class
 * with its grade, what's next and anything missing. Tap one for its work,
 * grades (with what-if), modules, pages, files, people and syllabus.
 */
export default function Classes() {
  const t = useTheme();
  const { courses, assignments, refreshing, refresh } = useStore();

  const rows = useMemo(() => {
    const active = courses.filter((c) => c.isActive && !c.archived);
    return active
      .map((c) => {
        const work = assignments.filter((a) => a.courseId === c.id && !a.hidden);
        const next = work.filter((a) => a.dueAt && !isDone(a) && dayDiff(a.dueAt) >= 0).sort((x, y) => x.dueAt!.localeCompare(y.dueAt!))[0];
        const missing = work.filter(isLate).length;
        const left = work.filter((a) => a.dueAt && !isDone(a) && dayDiff(a.dueAt) >= 0 && dayDiff(a.dueAt) < 7).length;
        return { c, next, missing, left };
      })
      .sort((x, y) => className(x.c).localeCompare(className(y.c)));
  }, [courses, assignments]);

  const scored = rows.filter((r) => r.c.currentScore != null);
  const avg = scored.length ? scored.reduce((s, r) => s + (r.c.currentScore ?? 0), 0) / scored.length : null;
  const missing = rows.reduce((s, r) => s + r.missing, 0);
  const week = rows.reduce((s, r) => s + r.left, 0);

  return (
    <Backdrop>
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button icon="person.crop.circle" accessibilityLabel="You" onPress={() => router.push("/you")} />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="chart.bar.fill" accessibilityLabel="Grades" onPress={() => router.push("/grades")} />
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        {rows.length === 0 ? (
          <EmptyState symbol="books.vertical" title="No classes yet" body="Connect Canvas and your classes appear here with their grades and work." action="Connect Canvas" onAction={() => router.push("/connect-canvas")} />
        ) : (
          <>
            <Card onPress={() => router.push("/grades")}>
              <View style={styles.summary}>
                <Ring value={(avg ?? 0) / 100} size={74} stroke={8} color={scoreColor(avg, t)}>
                  <Text style={[type.headline, type.rounded, { color: t.label }]}>{avg != null ? `${Math.round(avg)}%` : "–"}</Text>
                </Ring>
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="caption2" c="secondary" style={{ fontWeight: "700", letterSpacing: 0.5 }}>
                    AVERAGE ACROSS CLASSES
                  </T>
                  <View style={styles.summaryStats}>
                    <Stat value={String(rows.length)} label="classes" />
                    <Stat value={String(week)} label="due this week" />
                    <Stat value={String(missing)} label="missing" color={missing ? t.red : undefined} />
                  </View>
                </View>
                <Icon name="chevron.right" size={13} weight="semibold" tintColor={t.tertiary} />
              </View>
            </Card>

            <View style={styles.grid}>
              {rows.map(({ c, next, missing: miss }) => {
                const color = c.color || t.accent;
                const grade = c.currentGrade ?? (c.currentScore != null ? `${Math.round(c.currentScore)}%` : null);
                return (
                  <PressScale key={c.id} onPress={() => router.push({ pathname: "/classes/[id]", params: { id: c.id } })} style={styles.tile} accessibilityRole="button" accessibilityLabel={`${className(c)}${grade ? `, ${grade}` : ""}`}>
                    <Glass style={styles.tileInner}>
                      <View style={[styles.band, { backgroundColor: soft(color, t.dark ? 0.32 : 0.22) }]}>
                        <View style={[styles.badge, { backgroundColor: color }]}>
                          <Text style={[type.caption2, { color: inkOn(color), fontWeight: "800" }]} numberOfLines={1}>
                            {(c.badgeLabel || c.courseCode || className(c)).slice(0, 6)}
                          </Text>
                        </View>
                        {grade ? (
                          <Text style={[type.subhead, type.rounded, { color: scoreColor(c.currentScore, t) === t.label ? t.label : scoreColor(c.currentScore, t), fontWeight: "800" }]}>{grade}</Text>
                        ) : null}
                      </View>
                      <View style={styles.tileBody}>
                        <T v="headline" numberOfLines={2} style={{ minHeight: 44 }}>
                          {className(c)}
                        </T>
                        {miss ? (
                          <View style={styles.miss}>
                            <Icon name="exclamationmark.circle.fill" size={12} tintColor={t.red} />
                            <T v="caption" c="red" style={{ fontWeight: "700" }}>{`${miss} missing`}</T>
                          </View>
                        ) : next ? (
                          <T v="caption" c="secondary" numberOfLines={2}>
                            <Text style={{ color: readable(color, t), fontWeight: "700" }}>{dayLabel(next.dueAt!)}</Text>
                            {`  ${next.name}`}
                          </T>
                        ) : (
                          <T v="caption" c="tertiary">
                            Nothing due soon
                          </T>
                        )}
                      </View>
                    </Glass>
                  </PressScale>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </Backdrop>
  );
}

function Stat({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <View style={{ gap: 1 }}>
      <T v="title3" c={color ?? "label"} style={[type.rounded, { fontWeight: "700" }]}>
        {value}
      </T>
      <T v="caption" c="secondary">
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  summary: { flexDirection: "row", alignItems: "center", gap: 16 },
  summaryStats: { flexDirection: "row", gap: 18 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16 },
  tile: { width: "48%", flexGrow: 1 },
  tileInner: { overflow: "hidden" },
  band: { height: 64, paddingHorizontal: 14, paddingTop: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, maxWidth: 90 },
  tileBody: { padding: 14, paddingTop: 10, gap: 6 },
  miss: { flexDirection: "row", alignItems: "center", gap: 4 },
});
