import { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Stack } from "expo-router";
import { Backdrop } from "../../../components/wallpaper";
import { Card, EmptyScreen, EmptyState, SectionHeader, T } from "../../../components/ui";
import { useRewards } from "../../../lib/rewards";
import { useStore } from "../../../lib/store";
import { className } from "../../../lib/work";
import { type, useTheme } from "../../../lib/theme";

const narrow = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });

/** Insights: what you got done, when, and where, from the same numbers
 * Rewards uses. */
export default function Insights() {
  const t = useTheme();
  const { progress } = useRewards();
  const { assignments, courses } = useStore();

  const days = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of (progress?.events ?? []).filter((x) => x.kind === "assignment" || x.kind === "task")) counts.set(e.day, (counts.get(e.day) ?? 0) + 1);
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 13 + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      return { label: narrow.format(d), n: counts.get(iso) ?? 0, today: i === 13 };
    });
  }, [progress]);
  const max = Math.max(1, ...days.map((d) => d.n));

  const byClass = useMemo(
    () =>
      courses
        .filter((c) => c.isActive && !c.archived)
        .map((c) => {
          const work = assignments.filter((a) => a.courseId === c.id && a.dueAt && new Date(a.dueAt) < new Date());
          const done = work.filter((a) => a.status === "completed" || a.submittedAt).length;
          return { c, rate: work.length ? done / work.length : null, total: work.length };
        })
        .filter((x) => x.rate != null)
        .sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0)),
    [courses, assignments],
  );

  if (!progress) return <Backdrop><Stack.Screen options={{ title: "Insights" }} /><EmptyScreen symbol="chart.line.uptrend.xyaxis" title="Insights start with Rewards" body="Open Rewards once and your activity shows up here." /></Backdrop>;
  const s = progress.stats;

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Insights" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={styles.grid}>
          <Stat label="Done in all" value={s.totalDone} />
          <Stat label="Turned in early" value={s.early} />
          <Stat label="Perfect days" value={s.perfectDays} />
          <Stat label="Focus minutes" value={s.focusMinutes} />
        </View>

        <SectionHeader title="Last two weeks" style={{ marginTop: 22 }} />
        <Card>
          <View style={styles.chart} accessible accessibilityLabel={`Things done each day for the last 14 days. Today: ${days[13].n}`}>
            {days.map((d, i) => (
              <View key={i} style={styles.col}>
                <View style={[styles.barTrack]}>
                  <View style={{ height: `${(d.n / max) * 100}%`, minHeight: d.n ? 4 : 0, backgroundColor: d.today ? t.accent : t.accentSoft, borderRadius: 4 }} />
                </View>
                <T v="caption2" c={d.today ? "accent" : "tertiary"} style={{ fontWeight: "700" }}>{d.label}</T>
              </View>
            ))}
          </View>
          <T v="footnote" c="secondary" style={{ marginTop: 10 }}>{`Longest streak: ${progress.longestStreak} days  ·  ${s.cleanWeeks} clean weeks`}</T>
        </Card>

        {byClass.length ? (
          <>
            <SectionHeader title="Finished on time, by class" style={{ marginTop: 22 }} />
            <Card style={{ gap: 14 }}>
              {byClass.map(({ c, rate, total }) => (
                <View key={c.id} style={{ gap: 6 }}>
                  <View style={styles.line}>
                    <T v="subhead" numberOfLines={1} style={{ flex: 1, fontWeight: "600" }}>{className(c)}</T>
                    <T v="subhead" style={[type.num, { fontWeight: "700", color: (rate ?? 0) < 0.8 ? t.orange : t.green }]}>{`${Math.round((rate ?? 0) * 100)}%`}</T>
                  </View>
                  <View style={[styles.track, { backgroundColor: t.fill }]}>
                    <View style={{ width: `${(rate ?? 0) * 100}%`, height: "100%", backgroundColor: c.color || t.accent, borderRadius: 4 }} />
                  </View>
                  <T v="caption" c="tertiary">{`${total} past assignments`}</T>
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </Backdrop>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card style={{ width: "48%", flexGrow: 1 }}>
      <T v="title1" style={[type.rounded, { fontWeight: "800" }]}>{value.toLocaleString()}</T>
      <T v="footnote" c="secondary">{label}</T>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chart: { flexDirection: "row", gap: 4, height: 130, alignItems: "flex-end" },
  col: { flex: 1, alignItems: "center", gap: 6, height: "100%" },
  barTrack: { flex: 1, width: "100%", justifyContent: "flex-end" },
  line: { flexDirection: "row", alignItems: "center", gap: 8 },
  track: { height: 8, borderRadius: 4, overflow: "hidden" },
});
