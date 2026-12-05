import { useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Empty } from "../../../components/empty";
import { ClassBadge } from "../../../components/class-badge";
import { Card, PressScale, Ring, withAlpha } from "../../../components/ui";
import { TabToolbar } from "../../../components/header";
import { Backdrop } from "../../../components/wallpaper";
import { useStore } from "../../../lib/store";
import { dayDiff } from "../../../lib/dates";
import { className, gradeColor, isDone, isLate } from "../../../lib/work";
import { radius, type, useTheme } from "../../../lib/theme";

/*
 * Your classes as tiles, each in its own colour with the grade up front and
 * the one thing worth knowing (missing work, or what's due this week).
 * Above them, how your grades look overall.
 */
export default function Classes() {
  const t = useTheme();
  const { courses, assignments, refreshing, refresh, canvas } = useStore();

  const rows = useMemo(
    () =>
      courses
        .filter((c) => c.isActive && !c.archived)
        .map((c) => {
          const mine = assignments.filter((a) => a.courseId === c.id && !a.hidden);
          return {
            c,
            missing: mine.filter(isLate).length,
            week: mine.filter((a) => a.dueAt && dayDiff(a.dueAt) >= 0 && dayDiff(a.dueAt) < 7 && !isDone(a)).length,
          };
        })
        .sort((x, y) => className(x.c).localeCompare(className(y.c))),
    [courses, assignments],
  );

  const scored = rows.filter((r) => r.c.currentScore != null);
  const avg = scored.length ? scored.reduce((s, r) => s + (r.c.currentScore ?? 0), 0) / scored.length : null;
  const missing = rows.reduce((s, r) => s + r.missing, 0);

  return (
    <Backdrop>
      <TabToolbar />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        {rows.length === 0 ? (
          <Empty
            symbol="books.vertical"
            title="No classes yet"
            body={canvas ? "Docket is still bringing your classes over from Canvas." : "Connect Canvas and your classes, assignments and grades appear here."}
          />
        ) : null}

        {avg != null ? (
          <Card style={{ marginBottom: 16 }}>
            <View style={styles.summary}>
              <Ring size={64} stroke={7} progress={avg / 100} color={gradeColor(avg / 100, t)}>
                <Text style={[type.subhead, type.rounded, { color: t.label, fontWeight: "700" }]}>{`${Math.round(avg)}%`}</Text>
              </Ring>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.headline, { color: t.label }]}>Average across classes</Text>
                <Text style={[type.footnote, { color: missing ? t.red : t.secondary }]}>
                  {missing ? `${missing} missing ${missing === 1 ? "assignment is" : "assignments are"} pulling grades down.` : `From ${scored.length} ${scored.length === 1 ? "class" : "classes"} with grades. Nothing missing.`}
                </Text>
              </View>
            </View>
          </Card>
        ) : null}

        <View style={styles.grid}>
          {rows.map(({ c, missing: m, week }) => {
            const grade = c.currentGrade ?? (c.currentScore != null ? `${Math.round(c.currentScore)}%` : null);
            return (
              <PressScale
                key={c.id}
                onPress={() => router.push({ pathname: "/classes/[id]", params: { id: c.id } })}
                style={[styles.tile, { backgroundColor: t.card, borderColor: t.cardBorder, shadowColor: t.shadow }]}
                accessibilityLabel={`${className(c)}${grade ? `, ${grade}` : ""}${m ? `, ${m} missing` : ""}`}
              >
                <View style={[styles.wash, { backgroundColor: withAlpha(c.color, t.dark ? 0.28 : 0.18) }]} />
                <View style={styles.tileTop}>
                  <ClassBadge course={c} size={38} />
                  {grade ? <Text style={[styles.grade, type.rounded, { color: t.label }]}>{grade}</Text> : null}
                </View>
                <Text numberOfLines={2} style={[type.headline, { color: t.label, minHeight: 44 }]}>
                  {className(c)}
                </Text>
                <Text numberOfLines={1} style={[type.footnote, { color: m ? t.red : t.secondary, fontWeight: m ? "600" : "400" }]}>
                  {m ? `${m} missing` : week ? `${week} due this week` : "Nothing due this week"}
                </Text>
              </PressScale>
            );
          })}
        </View>
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 120 },
  summary: { flexDirection: "row", alignItems: "center", gap: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  tile: {
    width: "48.3%",
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 8,
    overflow: "hidden",
    shadowOpacity: 1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 66 },
  tileTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  grade: { fontSize: 22, fontWeight: "700", letterSpacing: -0.3 },
});
