import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Icon } from "../../../components/icon";
import { Empty } from "../../../components/empty";
import { GlassCard } from "../../../components/glass-card";
import { GlassButton } from "../../../components/glass-button";
import { ClassBadge } from "../../../components/class-badge";
import { Segmented } from "../../../components/segmented";
import { TabToolbar } from "../../../components/tab-toolbar";
import { Backdrop } from "../../../components/wallpaper";
import { useStore, isDone } from "../../../lib/store";
import { dayDiff, dayLabel } from "../../../lib/dates";
import { gradeShort, gradeText, scoreColor } from "../../../lib/grades";
import { type, useTheme } from "../../../lib/theme";

export default function Classes() {
  const t = useTheme();
  const { courses, assignments, refreshing, refresh } = useStore();
  const [view, setView] = useState(0);

  const rows = useMemo(() => {
    return courses
      .filter((c) => c.isActive && !c.archived)
      .map((c) => {
        const mine = assignments.filter((a) => a.courseId === c.id && !a.hidden);
        const next = mine.filter((a) => a.dueAt && !isDone(a) && dayDiff(a.dueAt) >= 0).sort((x, y) => x.dueAt!.localeCompare(y.dueAt!))[0];
        return {
          c,
          next,
          missing: mine.filter((a) => (a.status === "missing" || a.status === "overdue") && !isDone(a)).length,
          week: mine.filter((a) => a.dueAt && dayDiff(a.dueAt) >= 0 && dayDiff(a.dueAt) < 7 && !isDone(a)).length,
        };
      })
      .sort((x, y) => x.c.name.localeCompare(y.c.name));
  }, [courses, assignments]);

  const scored = rows.filter((r) => r.c.currentScore != null);
  const average = scored.length ? scored.reduce((s, r) => s + r.c.currentScore!, 0) / scored.length : null;
  const open = (id: string, tab?: "grades") => router.push({ pathname: "/classes/[id]", params: tab ? { id, tab } : { id } });

  return (
    <Backdrop>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 120 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <TabToolbar />
        {rows.length === 0 ? (
          <View>
            <Empty symbol="books.vertical" title="No classes yet" body="Connect Canvas and your classes, homework and grades appear here." />
            <GlassButton prominent title="Connect Canvas" symbol="link.badge.plus" onPress={() => router.push("/connect-canvas")} style={{ marginHorizontal: 40 }} />
          </View>
        ) : (
          <View style={styles.segment}>
            <Segmented
              values={["Classes", "Grades"]}
              selectedIndex={view}
              onChange={(e) => {
                Haptics.selectionAsync();
                setView(e.nativeEvent.selectedSegmentIndex);
              }}
            />
          </View>
        )}

        {view === 0 ? (
          <View style={styles.list}>
            {rows.map(({ c, next, missing, week }) => (
              <Pressable key={c.id} onPress={() => open(c.id)} accessibilityRole="button" accessibilityLabel={`${c.name}. ${missing ? `${missing} missing.` : ""} ${week} due this week.`}>
                {({ pressed }) => (
                  <GlassCard style={[styles.classCard, pressed && { backgroundColor: t.cardPressed }]}>
                    <View style={styles.classTop}>
                      <ClassBadge course={c} size={44} />
                      <View style={{ flex: 1, gap: 1 }}>
                        <Text numberOfLines={1} style={[type.headline, { color: t.label }]}>
                          {c.name}
                        </Text>
                        <Text numberOfLines={1} style={[type.subhead, { color: missing ? t.red : t.secondary, fontWeight: missing ? "600" : "400" }]}>
                          {missing ? `${missing} missing` : week ? `${week} due this week` : "Nothing due this week"}
                        </Text>
                      </View>
                      {gradeShort(c) ? <Text style={[styles.grade, { color: scoreColor(c.currentScore, t) }]}>{gradeShort(c)}</Text> : null}
                    </View>
                    {next ? (
                      <View style={[styles.next, { borderTopColor: t.separator }]}>
                        <Text style={[type.footnote, { color: t.tertiary, fontWeight: "700" }]}>NEXT</Text>
                        <Text numberOfLines={1} style={[type.subhead, { color: t.label, flex: 1 }]}>
                          {next.name}
                        </Text>
                        <Text style={[type.footnote, { color: t.secondary }]}>{dayLabel(next.dueAt!)}</Text>
                      </View>
                    ) : null}
                  </GlassCard>
                )}
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.list}>
            {average != null ? (
              <GlassCard style={styles.average}>
                <Text style={[type.footnote, { color: t.secondary, fontWeight: "700" }]}>AVERAGE ACROSS CLASSES</Text>
                <Text style={[styles.averageValue, { color: t.label }]}>{Math.round(average * 10) / 10}%</Text>
                <Text style={[type.subhead, { color: t.secondary }]}>From the current grades Canvas shows for {scored.length} {scored.length === 1 ? "class" : "classes"}.</Text>
              </GlassCard>
            ) : null}
            <GlassCard style={{ overflow: "hidden" }}>
              {rows.map(({ c }, i) => (
                <Pressable key={c.id} onPress={() => open(c.id, "grades")} style={({ pressed }) => [styles.gradeRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }, pressed && { backgroundColor: t.cardPressed }]}>
                  <ClassBadge course={c} size={32} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={styles.gradeTop}>
                      <Text numberOfLines={1} style={[type.body, { color: t.label, flex: 1 }]}>
                        {c.name}
                      </Text>
                      <Text style={[type.headline, { color: scoreColor(c.currentScore, t), fontVariant: ["tabular-nums"] }]}>{gradeText(c) ?? "No grade"}</Text>
                    </View>
                    <View style={[styles.track, { backgroundColor: t.fill }]}>
                      {c.currentScore != null ? <View style={[styles.fill, { width: `${Math.min(100, Math.max(2, c.currentScore))}%`, backgroundColor: c.color }]} /> : null}
                    </View>
                  </View>
                  <Icon name="chevron.right" size={13} weight="semibold" tintColor={t.tertiary} />
                </Pressable>
              ))}
            </GlassCard>
          </View>
        )}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  segment: { marginHorizontal: 16, marginTop: 4 },
  list: { marginHorizontal: 16, marginTop: 16, gap: 12 },
  classCard: { padding: 14 },
  classTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  grade: { fontSize: 20, fontWeight: "700", fontVariant: ["tabular-nums"] },
  next: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  average: { padding: 16, gap: 2 },
  averageValue: { fontSize: 40, fontWeight: "700", letterSpacing: -0.8, fontVariant: ["tabular-nums"] },
  gradeRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  gradeTop: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  track: { height: 5, borderRadius: 3, overflow: "hidden" },
  fill: { height: 5, borderRadius: 3 },
});
