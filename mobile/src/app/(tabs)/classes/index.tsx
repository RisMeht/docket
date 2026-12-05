import { useMemo } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Icon } from "../../../components/icon";
import { Section } from "../../../components/section";
import { Empty } from "../../../components/empty";
import { ClassBadge } from "../../../components/class-badge";
import { useStore, isDone } from "../../../lib/store";
import { dayDiff } from "../../../lib/dates";
import { type, useTheme } from "../../../lib/theme";
import { Backdrop } from "../../../components/wallpaper";

export default function Classes() {
  const t = useTheme();
  const { courses, assignments, refreshing, refresh } = useStore();

  const rows = useMemo(() => {
    return courses
      .filter((c) => c.isActive && !c.archived)
      .map((c) => {
        const mine = assignments.filter((a) => a.courseId === c.id && !a.hidden);
        return {
          c,
          missing: mine.filter((a) => a.status === "missing" && !isDone(a)).length,
          week: mine.filter((a) => a.dueAt && dayDiff(a.dueAt) >= 0 && dayDiff(a.dueAt) < 7 && !isDone(a)).length,
        };
      })
      .sort((x, y) => x.c.name.localeCompare(y.c.name));
  }, [courses, assignments]);

  return (
    <Backdrop>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
       
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        {rows.length === 0 ? <Empty symbol="books.vertical" title="No classes yet" body="Connect Canvas on docketplanner.me and your classes appear here." /> : null}
        <Section>
          {rows.map(({ c, missing, week }) => {
            const detail = missing ? `${missing} missing` : week ? `${week} due this week` : "Nothing due this week";
            return (
              <Pressable
                key={c.id}
                onPress={() => router.push({ pathname: "/classes/[id]", params: { id: c.id } })}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.cardPressed }]}
              >
                <ClassBadge course={c} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text numberOfLines={1} style={[type.body, { color: t.label }]}>
                    {c.name}
                  </Text>
                  <Text style={[type.subhead, { color: missing ? t.red : t.secondary }]}>{detail}</Text>
                </View>
                {c.currentScore != null || c.currentGrade ? (
                  <Text style={[type.body, { color: t.secondary, fontVariant: ["tabular-nums"] }]}>
                    {c.currentGrade ?? `${Math.round(c.currentScore!)}%`}
                  </Text>
                ) : null}
                <Icon name="chevron.right" size={13} weight="semibold" tintColor={t.tertiary} />
              </Pressable>
            );
          })}
        </Section>
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 11, minHeight: 60 },
});
