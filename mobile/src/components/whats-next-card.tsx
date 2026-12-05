import { useMemo, useState } from "react";
import { Alert, LayoutAnimation, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Glass, GlassButton, IconButton, Pill, T } from "./ui";
import { Icon } from "./icon";
import { useStore } from "../lib/store";
import { candidates, rankNext, type NextCandidate, type NextPick } from "../lib/whats-next";
import { dueLabel } from "../lib/dates";
import { canTurnIn } from "../lib/submit";
import { playDone } from "../lib/sound";
import { radius, readable, soft, type, useTheme, type Theme } from "../lib/theme";

const key = (c: NextCandidate) => `${c.kind}:${c.id}`;

function toneColor(tone: NextPick["tone"], t: Theme) {
  return tone === "danger" ? t.red : tone === "warning" ? t.orange : t.green;
}

function open(c: NextCandidate) {
  router.push(c.kind === "task" ? { pathname: "/task/[id]", params: { id: c.id } } : { pathname: "/assignment/[id]", params: { id: c.id } });
}

/**
 * The website's "What's next" for phones, as Today's hero: the one thing
 * worth doing now, why, and what comes after. Same ranking as the web.
 */
export function WhatsNextCard() {
  const t = useTheme();
  const { assignments, tasks, setAssignmentDone, setTaskDone } = useStore();
  const picks = useMemo(() => rankNext(candidates(assignments, tasks)), [assignments, tasks]);
  const [chosen, setChosen] = useState<string | null>(null);
  const idx = Math.max(0, picks.findIndex((p) => key(p.item) === chosen));
  const pick = picks[idx];
  const then = picks.filter((_, i) => i !== idx).slice(0, 2);

  const choose = (k: string | null) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(220, "easeInEaseOut", "opacity"));
    setChosen(k);
  };

  const finish = (c: NextCandidate) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    playDone();
    choose(null);
    const run = c.kind === "task" ? setTaskDone(c.id, true) : setAssignmentDone(c.id, true);
    run.catch((e: Error) => Alert.alert("Couldn't update", e.message));
  };

  if (!pick) {
    return (
      <Glass style={styles.card}>
        <View style={styles.clearRow}>
          <View style={[styles.clearMark, { backgroundColor: t.greenSoft }]}>
            <Icon name="checkmark.seal.fill" size={26} tintColor={t.green} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="title3" style={{ fontWeight: "700" }}>
              {"You're all caught up"}
            </T>
            <T v="subhead" c="secondary">
              Nothing is due in the next two weeks.
            </T>
          </View>
        </View>
        <GlassButton small title="Plan something" symbol="plus" onPress={() => router.push("/new-task")} style={{ alignSelf: "flex-start", marginTop: 16 }} />
      </Glass>
    );
  }

  const c = pick.item;
  const color = c.color ?? t.accent;
  const a = c.kind === "assignment" ? assignments.find((x) => x.id === c.id) : undefined;
  const turnIn = !!a && canTurnIn(a.submissionTypes) && !a.submittedAt;
  const when = pick.why === "late" ? pick.when[0].toUpperCase() + pick.when.slice(1) : c.due ? dueLabel(new Date(c.due).toISOString()) : "No due date";

  return (
    <Glass style={styles.card}>
      {/* A soft wash of the class colour behind the title. */}
      <View pointerEvents="none" style={[styles.glow, { backgroundColor: soft(color, t.dark ? 0.22 : 0.16) }]} />
      <View style={styles.eyebrowRow}>
        <View style={[styles.eyebrowIcon, { backgroundColor: t.accentSoft }]}>
          <Icon name="sparkles" size={12} tintColor={t.accent} weight="bold" />
        </View>
        <T v="eyebrow" c="accent">
          Up next
        </T>
        <View style={{ flex: 1 }} />
        <Pill label={pick.when} color={toneColor(pick.tone, t)} />
      </View>

      <Pressable onPress={() => open(c)} accessibilityRole="button" accessibilityLabel={`Up next: ${c.title}. ${when}. ${pick.reason}`} style={{ marginTop: 12 }}>
        <View style={styles.classLine}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text numberOfLines={1} style={[type.subhead, { color: readable(color, t), fontWeight: "600", flexShrink: 1 }]}>
            {c.kind === "task" ? (c.course ?? "Your task") : c.course}
          </Text>
        </View>
        <Text numberOfLines={3} style={[styles.title, { color: t.label }]}>
          {c.title}
        </Text>
        <T v="subhead" c="secondary" style={{ marginTop: 4 }}>
          {when}
        </T>
      </Pressable>

      <View style={[styles.why, { backgroundColor: t.platter }]}>
        <Icon name="lightbulb.fill" size={14} tintColor={t.gold} />
        <T v="footnote" style={{ flex: 1, lineHeight: 18 }}>
          {pick.reason}
        </T>
      </View>

      <View style={styles.actions}>
        <GlassButton
          prominent
          title={turnIn ? "Turn in" : "Open"}
          symbol={turnIn ? "arrow.up.doc" : undefined}
          onPress={() => (turnIn ? router.push({ pathname: "/turn-in/[id]", params: { id: c.id } }) : open(c))}
          style={{ flex: 1 }}
        />
        <GlassButton title="Done" symbol="checkmark" onPress={() => finish(c)} style={{ flex: 1 }} />
        {picks.length > 1 ? <IconButton symbol="arrow.triangle.2.circlepath" label="Show another suggestion" onPress={() => choose(key(picks[(idx + 1) % picks.length].item))} size={48} /> : null}
      </View>

      {then.length ? (
        <View style={[styles.then, { borderTopColor: t.separator }]}>
          <T v="caption2" c="tertiary" style={{ letterSpacing: 0.6, fontWeight: "700" }}>
            AFTER THAT
          </T>
          {then.map((x) => (
            <Pressable key={key(x.item)} onPress={() => choose(key(x.item))} style={({ pressed }) => [styles.thenRow, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={`${x.item.title}, ${x.when}`}>
              <View style={[styles.dot, { backgroundColor: x.item.color ?? t.tertiary }]} />
              <T v="subhead" numberOfLines={1} style={{ flex: 1 }}>
                {x.item.title}
              </T>
              <T v="footnote" c={x.tone === "calm" ? "secondary" : toneColor(x.tone, t)} style={type.num}>
                {x.when}
              </T>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Glass>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, overflow: "hidden" },
  glow: { position: "absolute", top: -90, right: -70, width: 240, height: 240, borderRadius: 120 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  eyebrowIcon: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  classLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { fontSize: 26, fontWeight: "700", letterSpacing: -0.5, marginTop: 4, lineHeight: 31 },
  why: { flexDirection: "row", gap: 8, alignItems: "flex-start", borderRadius: radius.md, borderCurve: "continuous", paddingHorizontal: 12, paddingVertical: 10, marginTop: 14 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14, alignItems: "center" },
  then: { marginTop: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, gap: 2 },
  thenRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  clearRow: { flexDirection: "row", gap: 14, alignItems: "center" },
  clearMark: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
});
