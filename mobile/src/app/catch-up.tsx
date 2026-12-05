import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import Animated, { FadeIn, FadeOut, SlideInRight, SlideOutLeft } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { isMissingLike } from "@/lib/counts";
import { needsCanvasSubmission } from "@/lib/status";
import { GlassButton, T } from "../components/ui";
import { Icon } from "../components/icon";
import { useStore } from "../lib/store";
import { className, submissionKind } from "../lib/work";
import { useTheme } from "../lib/theme";
import { dayDiff } from "../lib/dates";

export type CatchUpItem = { kind: "assignment" | "task"; id: string; title: string; course: string | null; color: string | null; due: string; needsSubmission: boolean; how: string | null };

/** The website's lateLabel. */
export function lateLabel(due: string) {
  const days = -dayDiff(due);
  if (days <= 0) return "Due earlier today";
  if (days === 1) return "1 day late";
  if (days < 14) return `${days} days late`;
  return `${Math.floor(days / 7)} weeks late`;
}

/** Everything missing, newest first, then your tasks past their date (Today's catchUpItems). */
export function useCatchUpItems(): CatchUpItem[] {
  const { assignments, tasks, courses } = useStore();
  return useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const missing = assignments
      .filter((a) => !a.hidden && isMissingLike(a) && a.status !== "completed" && a.status !== "excused")
      .sort((x, y) => (y.dueAt ?? "").localeCompare(x.dueAt ?? ""))
      .map(
        (a): CatchUpItem => ({
          kind: "assignment",
          id: a.id,
          title: a.name,
          course: className(a.course),
          color: a.course?.color ?? null,
          due: a.dueAt ?? new Date().toISOString(),
          needsSubmission: needsCanvasSubmission({ ...a, dueAt: a.dueAt ? new Date(a.dueAt) : null } as never),
          how: submissionKind(a.submissionTypes ?? []),
        }),
      );
    const late = tasks
      .filter((k) => !k.completed && k.dueAt && new Date(k.dueAt) < today)
      .map((k): CatchUpItem => {
        const c = k.courseId ? courses.find((x) => x.id === k.courseId) : null;
        return { kind: "task", id: k.id, title: k.title, course: c ? className(c) : null, color: c?.color ?? null, due: k.dueAt!, needsSubmission: false, how: null };
      });
    return [...missing, ...late];
  }, [assignments, tasks, courses]);
}

const when = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Catch up: the missing work one at a time, like the website's Catch up window. */
export default function CatchUp() {
  const t = useTheme();
  const live = useCatchUpItems();
  const { setAssignmentDone, setTaskDone, updateAssignment } = useStore();
  const [items] = useState(live);
  const [index, setIndex] = useState(0);
  const [tally, setTally] = useState({ done: 0, hidden: 0, skipped: 0 });
  const item = items[index];
  const finished = index >= items.length;
  const next = (k: keyof typeof tally) => {
    Haptics.selectionAsync();
    setTally((x) => ({ ...x, [k]: x[k] + 1 }));
    setIndex((i) => i + 1);
  };
  const open = () => {
    router.back();
    setTimeout(() => router.push(item.kind === "assignment" ? { pathname: "/assignment/[id]", params: { id: item.id } } : { pathname: "/task/[id]", params: { id: item.id } }), 250);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <T v="headline">Catch up</T>
        {!finished ? (
          <T v="subhead" c="secondary" style={{ fontVariant: ["tabular-nums"] }}>
            {`${index + 1} of ${items.length}`}
          </T>
        ) : null}
      </View>
      <View style={[styles.track, { backgroundColor: t.fill }]}>
        <View style={[styles.fill, { backgroundColor: t.accent, width: `${(Math.min(index, items.length) / Math.max(1, items.length)) * 100}%` }]} />
      </View>

      {finished ? (
        <Animated.View key="end" entering={FadeIn.duration(250)} style={styles.end}>
          <View style={[styles.endIcon, { backgroundColor: `${t.green}26` }]}>
            <Icon name="checkmark" size={24} weight="bold" tintColor={t.green} />
          </View>
          <T v="title3" style={{ fontWeight: "700", marginTop: 16 }}>
            {items.length ? "You went through all of it" : "Nothing missing"}
          </T>
          <T v="subhead" c="secondary" style={{ marginTop: 6, textAlign: "center" }}>
            {[tally.done && `${tally.done} done`, tally.hidden && `${tally.hidden} hidden`, tally.skipped && `${tally.skipped} skipped for later`].filter(Boolean).join(" · ") || (items.length ? "Nothing changed." : "Everything is turned in, excused or not due yet.")}
          </T>
          <GlassButton title="Done" prominent onPress={() => router.back()} style={{ marginTop: 24, alignSelf: "stretch" }} />
        </Animated.View>
      ) : (
        <Animated.View key={item.id} entering={SlideInRight.duration(220)} exiting={SlideOutLeft.duration(120)} style={styles.card}>
          <View style={styles.course}>
            <View style={[styles.dot, { backgroundColor: item.color ?? t.tertiary }]} />
            <T v="subhead" c="secondary" numberOfLines={1} style={{ fontWeight: "500", flexShrink: 1 }}>
              {item.course ?? "Your task"}
            </T>
          </View>
          <T v="title2" style={{ fontWeight: "700", marginTop: 8 }}>
            {item.title}
          </T>
          <T v="subhead" c="secondary" style={{ marginTop: 8 }}>
            {`Was due ${when.format(new Date(item.due))} · `}
            <T v="subhead" c="red" style={{ fontWeight: "600" }}>
              {lateLabel(item.due)}
            </T>
            {item.how ? ` · ${item.how}` : ""}
          </T>

          <View style={{ marginTop: 24, gap: 10 }}>
            <GlassButton title={item.needsSubmission ? "Open it to turn it in" : "Open it"} prominent symbol="arrow.right" onPress={open} />
            <View style={styles.three}>
              <Choice
                label={item.needsSubmission ? "Turned in" : "Done"}
                symbol="checkmark"
                color={t.green}
                onPress={() => {
                  if (item.kind === "assignment") setAssignmentDone(item.id, true);
                  else setTaskDone(item.id, true);
                  next("done");
                }}
              />
              {item.kind === "assignment" ? (
                <Choice
                  label="Won't do"
                  symbol="eye.slash"
                  onPress={() => {
                    updateAssignment(item.id, { hidden: true });
                    next("hidden");
                  }}
                />
              ) : (
                <View style={{ flex: 1 }} />
              )}
              <Choice label="Skip" plain onPress={() => next("skipped")} />
            </View>
          </View>
          {item.needsSubmission ? (
            <T v="caption" c="tertiary" style={{ textAlign: "center", marginTop: 12 }}>
              {"Checking it off here doesn't turn it in on Canvas."}
            </T>
          ) : null}
        </Animated.View>
      )}
    </View>
  );
}

function Choice({ label, symbol, color, plain, onPress }: { label: string; symbol?: "checkmark" | "eye.slash"; color?: string; plain?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.choice, !plain && { backgroundColor: t.fill }, pressed && { opacity: 0.6 }]}>
      {symbol ? <Icon name={symbol} size={15} weight="semibold" tintColor={color ?? t.label} /> : null}
      <T v="footnote" c={plain ? "secondary" : "label"} style={{ fontWeight: "600" }} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 24, paddingTop: 22, paddingBottom: 24 },
  head: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  track: { height: 4, borderRadius: 2, marginTop: 12, overflow: "hidden" },
  fill: { height: 4, borderRadius: 2 },
  end: { alignItems: "center", paddingTop: 32 },
  endIcon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  card: { paddingTop: 24 },
  course: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  three: { flexDirection: "row", gap: 8 },
  choice: { flex: 1, height: 44, borderRadius: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
});
