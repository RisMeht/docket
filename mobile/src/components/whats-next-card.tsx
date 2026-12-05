import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { GlassCard } from "./glass-card";
import { GlassButton } from "./glass-button";
import { Icon } from "./icon";
import { useStore } from "../lib/store";
import { candidates, rankNext, type NextCandidate, type NextPick } from "../lib/whats-next";
import { dueLabel } from "../lib/dates";
import { type, useTheme, type Theme } from "../lib/theme";

const key = (c: NextCandidate) => `${c.kind}:${c.id}`;

function toneColor(tone: NextPick["tone"], t: Theme) {
  return tone === "danger" ? t.red : tone === "warning" ? t.gold : t.secondary;
}

function open(c: NextCandidate) {
  router.push(c.kind === "task" ? { pathname: "/task/[id]", params: { id: c.id } } : { pathname: "/assignment/[id]", params: { id: c.id } });
}

/** The website's "What's next" card for phones: the one thing worth doing
 * now, why, and what comes after. Same ranking as the web (lib/whats-next). */
export function WhatsNextCard() {
  const t = useTheme();
  const { assignments, tasks, setAssignmentDone, setTaskDone } = useStore();
  const picks = useMemo(() => rankNext(candidates(assignments, tasks)), [assignments, tasks]);
  const [chosen, setChosen] = useState<string | null>(null);
  const idx = Math.max(0, picks.findIndex((p) => key(p.item) === chosen));
  const pick = picks[idx];
  const then = picks.filter((_, i) => i !== idx).slice(0, 2);

  const finish = (c: NextCandidate) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setChosen(null);
    const run = c.kind === "task" ? setTaskDone(c.id, true) : setAssignmentDone(c.id, true);
    run.catch((e: Error) => Alert.alert("Couldn't update", e.message));
  };

  if (!pick) {
    return (
      <GlassCard style={styles.card}>
        <View style={styles.clearRow}>
          <View style={[styles.clearMark, { backgroundColor: t.green }]}>
            <Icon name="checkmark" size={18} weight="bold" tintColor="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[type.title3, { color: t.label }]}>{"You're all clear"}</Text>
            <Text style={[type.subhead, { color: t.secondary }]}>Nothing is due in the next two weeks.</Text>
          </View>
        </View>
        <GlassButton small title="Add a task" symbol="plus" onPress={() => router.push("/new-task")} style={{ alignSelf: "flex-start", marginTop: 14 }} />
      </GlassCard>
    );
  }

  const c = pick.item;
  const due = c.due ? dueLabel(new Date(c.due).toISOString()) : "No due date";
  const color = c.color ?? t.accent;

  return (
    <GlassCard style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.bar, { backgroundColor: color }]} />
        <Pressable style={{ flex: 1 }} onPress={() => open(c)} accessibilityRole="button" accessibilityLabel={`Up next: ${c.title}. ${due}. ${pick.reason}`}>
          <Text numberOfLines={1} style={[type.footnote, { color: t.secondary }]}>
            <Text style={{ color: t.accent, fontWeight: "700" }}>Up next</Text>
            {"  ·  "}
            {c.kind === "task" ? "Your task" : c.course}
          </Text>
          <Text numberOfLines={2} style={[styles.title, { color: t.label }]}>
            {c.title}
          </Text>
          <Text style={[type.subhead, { color: t.secondary, marginTop: 2 }]}>
            {pick.why === "late" ? null : `${due}  `}
            <Text style={{ color: toneColor(pick.tone, t), fontWeight: "600" }}>{pick.why === "late" ? pick.when[0].toUpperCase() + pick.when.slice(1) : `· ${pick.when}`}</Text>
          </Text>
        </Pressable>
      </View>

      <View style={[styles.why, { backgroundColor: t.accentSoft }]}>
        <Icon name="info.circle" size={15} tintColor={t.accent} weight="semibold" />
        <Text style={[type.subhead, { color: t.label, flex: 1 }]}>{pick.reason}</Text>
      </View>

      <View style={styles.actions}>
        <GlassButton small prominent title="Open" onPress={() => open(c)} style={{ flex: 1 }} />
        <GlassButton small title="Done" symbol="checkmark" onPress={() => finish(c)} style={{ flex: 1 }} />
        {picks.length > 1 ? (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              setChosen(key(picks[(idx + 1) % picks.length].item));
            }}
            style={({ pressed }) => [styles.another, { backgroundColor: t.fill, opacity: pressed ? 0.6 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel="Show another suggestion"
          >
            <Icon name="arrow.triangle.2.circlepath" size={16} tintColor={t.label} weight="semibold" />
          </Pressable>
        ) : null}
      </View>

      {then.length ? (
        <View style={[styles.then, { borderTopColor: t.separator }]}>
          <Text style={[type.footnote, { color: t.tertiary, fontWeight: "600" }]}>THEN</Text>
          {then.map((x) => (
            <Pressable key={key(x.item)} onPress={() => setChosen(key(x.item))} style={styles.thenRow} accessibilityRole="button" accessibilityLabel={`${x.item.title}, ${x.when}`}>
              <View style={[styles.dot, { backgroundColor: x.item.color ?? t.tertiary }]} />
              <Text numberOfLines={1} style={[type.subhead, { color: t.label, flex: 1 }]}>
                {x.item.title}
              </Text>
              <Text style={[type.footnote, { color: toneColor(x.tone, t), fontVariant: ["tabular-nums"] }]}>{x.when}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 16, padding: 16 },
  top: { flexDirection: "row", gap: 12 },
  bar: { width: 4, borderRadius: 2 },
  title: { fontSize: 22, fontWeight: "700", letterSpacing: -0.4, marginTop: 3, lineHeight: 27 },
  why: { flexDirection: "row", gap: 8, alignItems: "flex-start", borderRadius: 14, borderCurve: "continuous", paddingHorizontal: 12, paddingVertical: 9, marginTop: 14 },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  another: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  then: { marginTop: 14, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, gap: 2 },
  thenRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  clearRow: { flexDirection: "row", gap: 12, alignItems: "center" },
  clearMark: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
