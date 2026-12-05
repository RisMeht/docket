import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { AssignmentRow, TaskRow } from "../../../components/rows";
import { Section } from "../../../components/section";
import { GlassCard } from "../../../components/glass-card";
import { Icon } from "../../../components/icon";
import { TabToolbar } from "../../../components/tab-toolbar";
import { WhatsNextCard } from "../../../components/whats-next-card";
import { WeekStrip, type StripDay } from "../../../components/week-strip";
import { Backdrop } from "../../../components/wallpaper";
import { useStore, isDone } from "../../../lib/store";
import { dayDiff, fullDate, greeting } from "../../../lib/dates";
import { type, useTheme } from "../../../lib/theme";

const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" });

export default function Today() {
  const t = useTheme();
  const { me, assignments, tasks, courses, refreshing, refresh } = useStore();
  const [selected, setSelected] = useState(0);

  const view = useMemo(() => {
    const live = assignments.filter((a) => !a.hidden);
    const now = new Date();
    const days: StripDay[] = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const count =
        live.filter((a) => a.dueAt && dayDiff(a.dueAt) === i && !isDone(a)).length + tasks.filter((k) => !k.completed && k.dueAt && dayDiff(k.dueAt) === i).length;
      return { key: i, weekday: weekday.format(d), day: String(d.getDate()), count, today: i === 0 };
    });
    const inWeek = (iso: string | null) => !!iso && dayDiff(iso) >= 0 && dayDiff(iso) < 7;
    const weekItems = [...live.filter((a) => inWeek(a.dueAt)).map(isDone), ...tasks.filter((k) => inWeek(k.dueAt)).map((k) => k.completed)];
    const missing = live.filter((a) => (a.status === "missing" || a.status === "overdue") && !isDone(a));
    return { live, days, missing, weekDone: weekItems.filter(Boolean).length, weekTotal: weekItems.length };
  }, [assignments, tasks]);

  const day = useMemo(() => {
    const due = view.live.filter((a) => a.dueAt && dayDiff(a.dueAt) === selected).sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || a.dueAt!.localeCompare(b.dueAt!));
    // Today also holds undated tasks and ones that slipped past their day.
    const todo = tasks.filter((k) => (k.dueAt ? (selected === 0 ? dayDiff(k.dueAt) <= 0 && !k.completed : dayDiff(k.dueAt) === selected) : selected === 0 && !k.completed));
    return { due, todo };
  }, [view.live, tasks, selected]);

  const first = me?.name?.split(" ")[0];
  const name = selected === 0 ? "today" : selected === 1 ? "tomorrow" : view.days[selected].weekday;
  const pct = view.weekTotal ? view.weekDone / view.weekTotal : 0;

  return (
    <Backdrop>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <TabToolbar />
        <Text style={[type.subhead, styles.date, { color: t.secondary }]}>
          {fullDate(new Date())}
          {first ? `  ·  ${greeting()}, ${first}` : ""}
        </Text>

        {courses.length === 0 ? (
          <Pressable onPress={() => router.push("/connect-canvas")} accessibilityRole="button">
            <GlassCard style={[styles.card, styles.connect]}>
              <View style={[styles.connectIcon, { backgroundColor: t.accent }]}>
                <Icon name="link.badge.plus" size={20} tintColor={t.onAccent} weight="semibold" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[type.headline, { color: t.label }]}>Connect Canvas</Text>
                <Text style={[type.subhead, { color: t.secondary }]}>Sign in to your school once and your classes and homework appear here.</Text>
              </View>
              <Icon name="chevron.right" size={14} tintColor={t.tertiary} weight="semibold" />
            </GlassCard>
          </Pressable>
        ) : null}

        <WhatsNextCard />

        <GlassCard style={[styles.card, styles.week]}>
          <WeekStrip days={view.days} selected={selected} onPick={setSelected} />
          {view.weekTotal > 0 ? (
            <View style={styles.progress}>
              <View style={styles.progressText}>
                <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>{view.weekDone === view.weekTotal ? "Week cleared" : "This week"}</Text>
                <Text style={[type.footnote, { color: t.secondary, fontVariant: ["tabular-nums"] }]}>
                  {view.weekDone} of {view.weekTotal} done
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: t.fill }]}>
                <View style={[styles.fill, { width: `${Math.max(pct * 100, pct ? 4 : 0)}%`, backgroundColor: view.weekDone === view.weekTotal ? t.green : t.accent }]} />
              </View>
            </View>
          ) : null}
        </GlassCard>

        {day.due.length + day.todo.length === 0 ? (
          <GlassCard style={[styles.card, styles.nothing]}>
            <Icon name="checkmark.circle" size={22} tintColor={t.green} weight="semibold" />
            <Text style={[type.callout, { color: t.secondary, flex: 1 }]}>Nothing due {name}.</Text>
          </GlassCard>
        ) : null}
        <Section title={`Due ${name}`}>
          {day.due.map((a) => (
            <AssignmentRow key={a.id} a={a} />
          ))}
        </Section>
        <Section title={selected === 0 ? "Your tasks" : `Tasks ${name}`}>
          {day.todo.map((k) => (
            <TaskRow key={k.id} task={k} />
          ))}
        </Section>
        {selected === 0 ? (
          <Section title="Catch up" trailing={<Text style={[type.subhead, { color: t.red, fontWeight: "600" }]}>{view.missing.length || ""}</Text>}>
            {view.missing.slice(0, 6).map((a) => (
              <AssignmentRow key={a.id} a={a} showDay />
            ))}
          </Section>
        ) : null}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 120 },
  date: { marginHorizontal: 20, marginTop: 2 },
  card: { marginHorizontal: 16, marginTop: 16 },
  connect: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  connectIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  week: { paddingHorizontal: 8, paddingVertical: 12 },
  progress: { marginTop: 12, marginHorizontal: 8, gap: 6 },
  progressText: { flexDirection: "row", justifyContent: "space-between" },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  nothing: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 14, marginTop: 22 },
});
