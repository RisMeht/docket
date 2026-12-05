import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { DateTime } from "luxon";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { isMissingLike } from "@/lib/counts";
import { dueLine, rankNext, type NextCandidate, type NextPick } from "@/lib/whats-next";
import { Glass, PressScale, T } from "./ui";
import { Icon } from "./icon";
import { useStore } from "../lib/store";
import { usePlan } from "../lib/plan";
import { className, submissionKind } from "../lib/work";
import { useTheme } from "../lib/theme";

const key = (p: NextPick) => `${p.item.kind}:${p.item.id}`;

/** What's next, the website's card: the pick with Focus and Turn it in, why
 * in one line, then a quiet "Then" with what comes after. */
export function WhatsNextCard() {
  const t = useTheme();
  const { me, assignments, tasks, courses } = useStore();
  const plan = usePlan();
  const tz = me?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { picks, now } = useMemo(() => {
    const now = DateTime.now().setZone(tz);
    const today = now.toISODate();
    const planned = new Map(plan.filter((p) => p.plannedFor === today).sort((a, b) => a.position - b.position).map((p, i) => [`${p.kind}:${p.id}`, i]));
    const cands: NextCandidate[] = [];
    for (const a of assignments) {
      if (a.hidden || a.status === "excused" || a.status === "completed" || a.submittedAt) continue;
      cands.push({
        kind: "assignment",
        id: a.id,
        title: a.name,
        course: className(a.course),
        color: a.course?.color ?? null,
        due: a.dueAt ? Date.parse(a.dueAt) : null,
        how: submissionKind(a.submissionTypes ?? []),
        turnIn: (a.submissionTypes ?? []).some((s) => s.startsWith("online_")),
        starred: !!a.starred,
        priority: a.priority,
        estimate: (a as { estimateMinutes?: number | null }).estimateMinutes ?? null,
        missing: isMissingLike(a),
        planned: planned.get(`assignment:${a.id}`) ?? null,
      });
    }
    for (const k of tasks) {
      if (k.completed) continue;
      const course = k.courseId ? courses.find((c) => c.id === k.courseId) : undefined;
      const steps = k.subtasks ?? [];
      const due = k.dueAt ? Date.parse(k.dueAt) : null;
      cands.push({
        kind: "task",
        id: k.id,
        title: k.title,
        course: course ? className(course) : null,
        color: course?.color ?? null,
        due,
        how: k.status === "doing" ? "In progress" : steps.length ? `${steps.filter((x) => x.done).length} of ${steps.length} steps` : "Your task",
        turnIn: false,
        starred: !!k.starred,
        priority: k.priority,
        estimate: k.estimateMinutes ?? null,
        missing: due !== null && due < now.startOf("day").toMillis(),
        planned: planned.get(`task:${k.id}`) ?? null,
      });
    }
    return { picks: rankNext(cands, now), now };
  }, [assignments, tasks, courses, plan, tz]);
  const [chosen, setChosen] = useState<string | null>(null);
  const at = Math.max(0, picks.findIndex((p) => key(p) === chosen));
  const pick = picks[at] ?? null;
  const after = picks.filter((_, i) => i !== at).slice(0, 2);
  const open = (x: NextCandidate) => router.push(x.kind === "assignment" ? { pathname: "/assignment/[id]", params: { id: x.id } } : { pathname: "/task/[id]", params: { id: x.id } });
  const tint = pick?.item.color ?? t.accent;
  const toneColor = (tone: NextPick["tone"]) => (tone === "danger" ? t.red : tone === "warning" ? t.orange : t.tertiary);
  const due = pick ? (pick.why === "late" ? pick.when[0]?.toUpperCase() + pick.when.slice(1) : dueLine(pick.item, now)) : null;

  return (
    <Glass style={styles.card}>
      <Animated.View key={pick ? key(pick) : "clear"} entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)}>
        <View style={styles.top}>
          <View style={[styles.bar, { backgroundColor: tint }]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.eyebrow}>
              <T v="footnote" c="accent" style={{ fontWeight: "600" }}>
                Up next
              </T>
              {pick ? (
                <>
                  <T v="footnote" c="tertiary">
                    ·
                  </T>
                  <T v="footnote" c="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {pick.item.kind === "task" ? (pick.item.course ? `Your task · ${pick.item.course}` : "Your task") : pick.item.course}
                  </T>
                </>
              ) : null}
            </View>
            {pick ? (
              <Pressable onPress={() => open(pick.item)} accessibilityRole="button">
                <T v="title3" style={{ fontWeight: "700", marginTop: 2 }}>
                  {pick.item.title}
                </T>
              </Pressable>
            ) : (
              <T v="title3" style={{ fontWeight: "700", marginTop: 2 }}>
                {"You're all clear"}
              </T>
            )}
            {pick ? (
              <T v="footnote" style={{ marginTop: 2, color: pick.why === "late" ? t.red : t.secondary, fontWeight: pick.why === "late" ? "600" : "400" }}>
                {due}
                {pick.why !== "late" && pick.tone !== "calm" ? <T v="footnote" style={{ color: toneColor(pick.tone), fontWeight: "600" }}>{` · ${pick.when}`}</T> : null}
              </T>
            ) : null}
          </View>
        </View>

        <View style={styles.buttons}>
          {pick ? (
            <>
              {picks.length > 1 ? (
                <PressScale onPress={() => setChosen(key(picks[(at + 1) % picks.length]))} accessibilityLabel="Show another suggestion">
                  <Glass kind="chrome" interactive r={20} style={styles.round}>
                    <Icon name="arrow.triangle.2.circlepath" size={15} tintColor={t.secondary} />
                  </Glass>
                </PressScale>
              ) : null}
              <PressScale style={{ flex: 1 }} onPress={() => router.push({ pathname: "/more/focus", params: pick.item.kind === "task" ? { taskId: pick.item.id } : {} })} accessibilityRole="button">
                <Glass kind="chrome" interactive r={20} tint={t.accent} style={styles.btn}>
                  <Icon name="clock" size={15} tintColor={t.onAccent} />
                  <T v="subhead" style={{ fontWeight: "600", color: t.onAccent }}>
                    Focus
                  </T>
                </Glass>
              </PressScale>
              <PressScale style={{ flex: 1 }} onPress={() => (pick.item.turnIn ? router.push({ pathname: "/turn-in/[id]", params: { id: pick.item.id } }) : open(pick.item))} accessibilityRole="button">
                <Glass kind="chrome" interactive r={20} style={styles.btn}>
                  <T v="subhead" style={{ fontWeight: "600" }}>
                    {pick.item.turnIn ? "Turn it in" : "Open"}
                  </T>
                </Glass>
              </PressScale>
            </>
          ) : (
            <PressScale onPress={() => router.push("/new-task")} accessibilityRole="button">
              <Glass kind="chrome" interactive r={20} style={[styles.btn, { paddingHorizontal: 14 }]}>
                <Icon name="plus" size={15} tintColor={t.label} />
                <T v="subhead" style={{ fontWeight: "600" }}>
                  Add a task
                </T>
              </Glass>
            </PressScale>
          )}
        </View>

        <View style={[styles.why, { backgroundColor: `${tint}14` }]}>
          <Icon name="sparkles" size={15} tintColor={t.accent} />
          <T v="subhead" style={{ flex: 1, lineHeight: 19 }}>
            {pick ? pick.reason : "Nothing is due in the next two weeks."}
          </T>
        </View>

        {after.length ? (
          <View style={styles.then}>
            <T v="footnote" c="tertiary">
              Then
            </T>
            {after.slice(0, 1).map((x) => (
              <Pressable key={key(x)} onPress={() => setChosen(key(x))} style={styles.thenItem} accessibilityRole="button">
                <View style={[styles.dot, { backgroundColor: x.item.color ?? t.tertiary }]} />
                <T v="footnote" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {x.item.title}
                </T>
                <T v="footnote" style={{ color: x.tone === "calm" ? t.tertiary : toneColor(x.tone) }}>
                  {x.when}
                </T>
              </Pressable>
            ))}
          </View>
        ) : null}
      </Animated.View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16 },
  top: { flexDirection: "row", gap: 12 },
  bar: { width: 4, borderRadius: 2 },
  eyebrow: { flexDirection: "row", alignItems: "center", gap: 5 },
  buttons: { flexDirection: "row", gap: 8, marginTop: 12 },
  round: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  btn: { height: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  why: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 },
  then: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10, paddingLeft: 4 },
  thenItem: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
