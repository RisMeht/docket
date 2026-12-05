import { useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Backdrop } from "../components/wallpaper";
import { Icon } from "../components/icon";
import { Card, EmptyState, ListCard, PressScale, Ring, SectionHeader, T } from "../components/ui";
import { useStore } from "../lib/store";
import { className } from "../lib/work";
import { scoreColor } from "../lib/grades";
import { type, useTheme } from "../lib/theme";

const when = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

/** Grades across every class (the website's Grades page): your average,
 * each class's grade, and the newest scores. Tap a class for its
 * breakdown and what-if calculator. */
export default function Grades() {
  const t = useTheme();
  const { courses, assignments, refreshing, refresh } = useStore();
  const classes = useMemo(() => courses.filter((c) => c.isActive && !c.archived).sort((a, b) => className(a).localeCompare(className(b))), [courses]);
  const scored = classes.filter((c) => c.currentScore != null);
  const avg = scored.length ? scored.reduce((s, c) => s + (c.currentScore ?? 0), 0) / scored.length : null;
  const recent = useMemo(
    () =>
      assignments
        .filter((a) => a.score != null && a.pointsPossible)
        .sort((a, b) => (b.dueAt ?? "").localeCompare(a.dueAt ?? ""))
        .slice(0, 8),
    [assignments],
  );

  return (
    <Backdrop>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        {classes.length === 0 ? (
          <EmptyState symbol="chart.bar" title="No grades yet" body="Connect Canvas and your grades show up here." action="Connect Canvas" onAction={() => router.push("/connect-canvas")} />
        ) : (
          <>
            <Card>
              <View style={styles.hero}>
                <Ring value={(avg ?? 0) / 100} size={92} stroke={9} color={scoreColor(avg, t)}>
                  <Text style={[type.title3, type.rounded, { color: t.label, fontWeight: "800" }]}>{avg != null ? `${Math.round(avg)}%` : "–"}</Text>
                </Ring>
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="caption2" c="secondary" style={{ fontWeight: "700", letterSpacing: 0.5 }}>AVERAGE</T>
                  <T v="headline">{avg == null ? "No grades posted yet" : avg >= 90 ? "Looking great" : avg >= 80 ? "Doing well" : avg >= 70 ? "Steady" : "Room to grow"}</T>
                  <T v="footnote" c="secondary">{`Across ${scored.length} of ${classes.length} classes with grades`}</T>
                </View>
              </View>
            </Card>

            <SectionHeader title="Classes" style={{ marginTop: 22 }} />
            <ListCard inset={70}>
              {classes.map((c) => {
                const g = c.currentGrade ?? (c.currentScore != null ? `${Math.round(c.currentScore)}%` : "No grade");
                return (
                  <PressScale key={c.id} haptic={false} scaleTo={0.99} onPress={() => router.push({ pathname: "/classes/[id]", params: { id: c.id, section: "grades" } })} accessibilityRole="button" accessibilityLabel={`${className(c)}, ${g}`}>
                    <View style={styles.row}>
                      <Ring value={(c.currentScore ?? 0) / 100} size={42} stroke={4} color={c.color || t.accent}>
                        <View style={[styles.dot, { backgroundColor: c.color || t.accent }]} />
                      </Ring>
                      <View style={{ flex: 1 }}>
                        <T v="headline" numberOfLines={1}>{className(c)}</T>
                        {c.currentScore != null && c.currentGrade ? <T v="caption" c="secondary">{`${c.currentScore.toFixed(1)}%`}</T> : null}
                      </View>
                      <T v="title3" style={[type.rounded, { fontWeight: "800", color: scoreColor(c.currentScore, t) }]}>{g}</T>
                      <Icon name="chevron.right" size={12} weight="semibold" tintColor={t.tertiary} />
                    </View>
                  </PressScale>
                );
              })}
            </ListCard>

            {recent.length ? (
              <>
                <SectionHeader title="Recent scores" style={{ marginTop: 22 }} />
                <ListCard inset={16}>
                  {recent.map((a) => {
                    const pct = (a.score! / a.pointsPossible!) * 100;
                    return (
                      <PressScale key={a.id} haptic={false} scaleTo={0.99} onPress={() => router.push({ pathname: "/assignment/[id]", params: { id: a.id } })} accessibilityRole="button">
                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <T v="subhead" numberOfLines={1} style={{ fontWeight: "600" }}>{a.name}</T>
                            <T v="caption" c="secondary" numberOfLines={1}>{[a.course?.name, a.dueAt ? when.format(new Date(a.dueAt)) : null].filter(Boolean).join("  ·  ")}</T>
                          </View>
                          <View style={{ alignItems: "flex-end" }}>
                            <T v="subhead" style={{ fontWeight: "800", color: scoreColor(pct, t) }}>{a.grade && !/^\d/.test(a.grade) ? a.grade : `${Math.round(pct)}%`}</T>
                            <T v="caption2" c="tertiary">{`${a.score} / ${a.pointsPossible}`}</T>
                          </View>
                        </View>
                      </PressScale>
                    );
                  })}
                </ListCard>
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  hero: { flexDirection: "row", alignItems: "center", gap: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, minHeight: 60 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
