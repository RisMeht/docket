import { useMemo, useState } from "react";
import {
  ActionSheetIOS,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { DateTime } from "luxon";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { GlassButton, T } from "../components/ui";
import { Icon } from "../components/icon";
import { CheckCircle } from "../components/check-circle";
import { useStore } from "../lib/store";
import { className } from "../lib/work";
import {
  ESTIMATES,
  formatMinutes,
  movePlan,
  reloadPlan,
  saveDayPlan,
  usePlan,
} from "../lib/plan";
import { useTheme } from "../lib/theme";

type Item = {
  key: string;
  kind: "assignment" | "task";
  id: string;
  title: string;
  course: string | null;
  color: string;
  due: DateTime | null;
  estimate: number | null;
  late: boolean;
};
type Mode = "tonight" | "tomorrow";
const BREAK = 5;
const END_OPTIONS = [21, 22, 23, 24];
const fmt = (m: number) =>
  m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`;

/** Plan tonight / Plan tomorrow, the website's plan window as a sheet. */
export default function Plan() {
  const t = useTheme();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(
    params.mode === "tomorrow" ? "tomorrow" : "tonight",
  );
  const {
    me,
    assignments,
    tasks,
    courses,
    updateAssignment,
    updateTask,
    setAssignmentDone,
    setTaskDone,
  } = useStore();
  const planned = usePlan();
  const tz = me?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [now] = useState(() => DateTime.now().setZone(tz));
  const [estimates, setEstimates] = useState<Record<string, number>>({});

  const all: Item[] = useMemo(() => {
    const a = assignments
      .filter(
        (x) => !x.hidden && x.status !== "completed" && x.status !== "excused",
      )
      .map((x): Item => {
        const due = x.dueAt
          ? DateTime.fromISO(x.dueAt, { zone: "utc" }).setZone(tz)
          : null;
        return {
          key: `assignment:${x.id}`,
          kind: "assignment",
          id: x.id,
          title: x.name,
          course: className(x.course),
          color: x.course?.color ?? t.accent,
          due,
          estimate:
            (x as { estimateMinutes?: number | null }).estimateMinutes ?? null,
          late: x.status === "missing" || x.status === "overdue",
        };
      });
    const k = tasks
      .filter((x) => !x.completed)
      .map((x): Item => {
        const due = x.dueAt ? DateTime.fromISO(x.dueAt).setZone(tz) : null;
        const c = x.courseId ? courses.find((y) => y.id === x.courseId) : null;
        return {
          key: `task:${x.id}`,
          kind: "task",
          id: x.id,
          title: x.title,
          course: c ? className(c) : null,
          color: c?.color ?? t.accent,
          due,
          estimate: x.estimateMinutes ?? null,
          late: !!due && due < now.startOf("day"),
        };
      });
    return [...a, ...k];
  }, [assignments, tasks, courses, tz, now, t.accent]);
  const est = (i: Item) => estimates[i.key] ?? i.estimate;

  async function setEstimate(item: Item, minutes: number) {
    setEstimates((e) => ({ ...e, [item.key]: minutes }));
    if (item.kind === "assignment")
      await updateAssignment(item.id, { estimateMinutes: minutes });
    else await updateTask(item.id, { estimateMinutes: minutes });
  }

  const top = (
    <View style={styles.modes}>
      <View style={[styles.segment, { backgroundColor: t.fill }]}>
        {(["tonight", "tomorrow"] as const).map((m) => (
          <Pressable
            key={m}
            onPress={() => setMode(m)}
            style={[
              styles.segBtn,
              mode === m && { backgroundColor: t.selected },
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === m }}
          >
            <T
              v="subhead"
              style={{ fontWeight: "600" }}
              c={mode === m ? "label" : "secondary"}
            >
              {m === "tonight" ? "Tonight" : "Tomorrow"}
            </T>
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      {mode === "tonight" ? (
        <Tonight
          key="tonight"
          top={top}
          all={all}
          now={now}
          planned={planned}
          est={est}
          setEstimate={setEstimate}
        />
      ) : (
        <Tomorrow
          key="tomorrow"
          top={top}
          all={all}
          now={now}
          est={est}
          setEst={(i, m) => setEstimates((e) => ({ ...e, [i.key]: m }))}
          saveEstimates={() =>
            Object.entries(estimates).forEach(([k, m]) => {
              const [kind, id] = k.split(":");
              if (kind === "assignment")
                updateAssignment(id, { estimateMinutes: m });
              else updateTask(id, { estimateMinutes: m });
            })
          }
          markDone={(i) =>
            i.kind === "assignment"
              ? setAssignmentDone(i.id, true)
              : setTaskDone(i.id, true)
          }
        />
      )}
    </View>
  );
}

function pickEstimate(value: number | null, onPick: (m: number) => void) {
  const labels = ESTIMATES.map(formatMinutes);
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "How long?",
        options: [...labels, "Cancel"],
        cancelButtonIndex: labels.length,
      },
      (i) => i < labels.length && onPick(ESTIMATES[i]),
    );
  } else {
    Alert.alert("How long?", undefined, [
      ...ESTIMATES.slice(2, 8).map((m) => ({
        text: formatMinutes(m),
        onPress: () => onPick(m),
      })),
      { text: "Cancel", style: "cancel" as const },
    ]);
  }
}

function dueLabel(it: Item, now: DateTime) {
  if (!it.due) return "No due date";
  if (it.late) return `Was due ${it.due.toFormat("ccc")}`;
  if (it.due.hasSame(now, "day"))
    return `Due tonight ${it.due.toFormat("h:mm a")}`;
  if (it.due.hasSame(now.plus({ days: 1 }), "day"))
    return `Due tomorrow ${it.due.toFormat("h:mm a")}`;
  return `Due ${it.due.toFormat("ccc")}`;
}

function Heading({
  eyebrow,
  title,
  sub,
  warn,
}: {
  eyebrow: string;
  title: string;
  sub: string;
  warn?: boolean;
}) {
  return (
    <Animated.View
      key={title}
      entering={FadeInDown.duration(220)}
      style={styles.heading}
    >
      <T v="caption" c="accent" style={{ fontWeight: "700" }}>
        {eyebrow}
      </T>
      <T v="title2" style={{ fontWeight: "700", marginTop: 4 }}>
        {title}
      </T>
      <T v="subhead" c={warn ? "orange" : "secondary"} style={{ marginTop: 4 }}>
        {sub}
      </T>
    </Animated.View>
  );
}

function Meta({ it, now }: { it: Item; now: DateTime }) {
  const t = useTheme();
  return (
    <View style={styles.meta}>
      <View style={[styles.dot, { backgroundColor: it.color }]} />
      <T v="caption" c="tertiary" numberOfLines={1} style={{ flexShrink: 1 }}>
        {it.course ?? "Task"}
      </T>
      <T v="caption" c="tertiary">
        ·
      </T>
      <T
        v="caption"
        style={{
          color: it.late ? t.red : t.tertiary,
          fontWeight: it.late ? "600" : "400",
        }}
        numberOfLines={1}
      >
        {dueLabel(it, now)}
      </T>
    </View>
  );
}

function Footer({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={[styles.footer, { borderTopColor: t.separator }]}>
      {children}
    </View>
  );
}

function Tonight({
  top,
  all: everything,
  now,
  planned,
  est,
  setEstimate,
}: {
  top: React.ReactNode;
  all: Item[];
  now: DateTime;
  planned: ReturnType<typeof usePlan>;
  est: (i: Item) => number | null;
  setEstimate: (i: Item, m: number) => void;
}) {
  const t = useTheme();
  const todayIso = now.toISODate()!;
  const all = useMemo(() => {
    const horizon = now.plus({ days: 7 }).endOf("day");
    return everything
      .filter((x) =>
        x.kind === "assignment"
          ? !!x.due && (x.late || x.due <= horizon)
          : !x.due || x.due <= horizon,
      )
      .sort(
        (x, y) =>
          Number(y.late) - Number(x.late) ||
          (x.due?.toMillis() ?? Infinity) - (y.due?.toMillis() ?? Infinity),
      );
  }, [everything, now]);
  const byKey = useMemo(() => new Map(all.map((i) => [i.key, i])), [all]);
  const already = planned
    .filter((p) => p.plannedFor === todayIso)
    .sort((a, b) => a.position - b.position)
    .map((p) => `${p.kind}:${p.id}`);
  const [picked, setPicked] = useState<string[] | null>(null);
  const order = (picked ?? already).filter((k) => byKey.has(k));
  const [step, setStep] = useState<"pick" | "time" | "done">("pick");
  const [endHour, setEndHour] = useState(() =>
    Math.min(24, Math.max(22, now.hour + 2)),
  );
  const [breaks, setBreaks] = useState(true);
  const [saving, setSaving] = useState(false);
  const [moved, setMoved] = useState<string[]>([]);

  const toggle = (k: string) => {
    Haptics.selectionAsync();
    setPicked((cur) => {
      const base = cur ?? order;
      return base.includes(k)
        ? base.filter((x) => x !== k)
        : base.length < 8
          ? [...base, k]
          : base;
    });
  };
  const move = (k: string, by: number) =>
    setPicked(() => {
      const base = [...order];
      const i = base.indexOf(k);
      const j = i + by;
      if (i < 0 || j < 0 || j >= base.length) return base;
      [base[i], base[j]] = [base[j], base[i]];
      return base;
    });

  const start = now.plus({ minutes: 5 - (now.minute % 5) }).startOf("minute");
  const end = now.startOf("day").plus({ hours: endHour });
  const items = order.map((k) => byKey.get(k)!);
  const slots = items.reduce<
    { it: Item; s: DateTime; e: DateTime; guessed: boolean }[]
  >((acc, it) => {
    const prev = acc.at(-1);
    const s = prev ? prev.e.plus({ minutes: breaks ? BREAK : 0 }) : start;
    return [
      ...acc,
      {
        it,
        s,
        e: s.plus({ minutes: est(it) ?? 30 }),
        guessed: est(it) == null,
      },
    ];
  }, []);
  const finish = slots.length ? slots[slots.length - 1].e : start;
  const work = items.reduce((n, it) => n + (est(it) ?? 30), 0);
  const over = Math.round(finish.diff(end, "minutes").minutes);

  async function save() {
    setSaving(true);
    try {
      await saveDayPlan(
        todayIso,
        items.map((i) => ({ kind: i.kind, id: i.id })),
      );
      const tomorrow = now.plus({ days: 1 }).toISODate()!;
      for (const k of moved) {
        const [kind, id] = k.split(":");
        await movePlan(kind, id, tomorrow);
      }
      await reloadPlan().catch(() => {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStep("done");
    } catch {
      Alert.alert("Couldn't save your plan. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const heading =
    step === "pick"
      ? {
          eyebrow: "Step 1 of 2",
          title: "What's happening tonight?",
          sub: order.length
            ? `${order.length} picked · about ${formatMinutes(work)} of work`
            : "Pick the things you'll actually do. Late work is at the top.",
        }
      : step === "time"
        ? {
            eyebrow: "Step 2 of 2",
            title: `Done by ${finish.toFormat("h:mm a")}`,
            sub:
              over > 0
                ? `That's ${formatMinutes(over)} past ${end.toFormat("h a")}. Move something to tomorrow, or trim the times.`
                : `${formatMinutes(work)} of work, finished with ${formatMinutes(-over)} to spare.`,
          }
        : {
            eyebrow: "All set",
            title: "Tonight's plan is on Today",
            sub: items.length
              ? `Start with ${items[0].title}.`
              : "Nothing planned. Enjoy the night off.",
          };

  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll}>
        {top}
        <Heading {...heading} warn={step === "time" && over > 0} />
        <View style={styles.body}>
          {step === "pick" ? (
            all.length === 0 ? (
              <T v="subhead" c="secondary" style={styles.empty}>
                Nothing due this week. Take the night off.
              </T>
            ) : (
              <View style={[styles.list, { borderColor: t.separator }]}>
                {all.map((it, i) => {
                  const n = order.indexOf(it.key);
                  const on = n !== -1;
                  return (
                    <View
                      key={it.key}
                      style={[
                        styles.row,
                        i > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: t.separator,
                        },
                        on && { backgroundColor: `${t.accent}1A` },
                      ]}
                    >
                      <Pressable
                        onPress={() => toggle(it.key)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        accessibilityLabel={
                          on
                            ? `Remove ${it.title} from tonight`
                            : `Add ${it.title} to tonight`
                        }
                        style={[
                          styles.pick,
                          on
                            ? { backgroundColor: t.accent }
                            : { borderWidth: 1.5, borderColor: t.tertiary },
                        ]}
                      >
                        {on ? (
                          <T
                            v="caption"
                            style={{ color: t.onAccent, fontWeight: "700" }}
                          >
                            {String(n + 1)}
                          </T>
                        ) : null}
                      </Pressable>
                      <Pressable
                        onPress={() => toggle(it.key)}
                        style={{ flex: 1, minWidth: 0 }}
                      >
                        <T
                          v="subhead"
                          numberOfLines={1}
                          style={{ fontWeight: "500" }}
                        >
                          {it.title}
                        </T>
                        <Meta it={it} now={now} />
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          pickEstimate(est(it), (m) => setEstimate(it, m))
                        }
                        style={[
                          styles.est,
                          est(it)
                            ? { backgroundColor: t.fill }
                            : {
                                borderWidth: 1,
                                borderStyle: "dashed",
                                borderColor: t.tertiary,
                              },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="How long?"
                      >
                        <Icon name="clock" size={12} tintColor={t.secondary} />
                        <T v="caption" style={{ fontWeight: "600" }}>
                          {est(it) ? formatMinutes(est(it)!) : "How long?"}
                        </T>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )
          ) : step === "time" ? (
            <View style={{ gap: 14 }}>
              <View style={styles.chips}>
                <T v="footnote" c="secondary">
                  Finish by
                </T>
                {END_OPTIONS.map((h) => (
                  <Pressable
                    key={h}
                    onPress={() => setEndHour(h)}
                    style={[
                      styles.chip,
                      { backgroundColor: endHour === h ? t.label : t.fill },
                    ]}
                  >
                    <T
                      v="footnote"
                      style={{
                        fontWeight: "600",
                        color: endHour === h ? t.background : t.label,
                      }}
                    >
                      {h === 24
                        ? "Midnight"
                        : DateTime.fromObject({ hour: h }).toFormat("h a")}
                    </T>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => setBreaks((b) => !b)}
                  style={[
                    styles.chip,
                    { backgroundColor: breaks ? `${t.accent}22` : t.fill },
                  ]}
                >
                  <T
                    v="footnote"
                    style={{
                      fontWeight: "600",
                      color: breaks ? t.accent : t.secondary,
                    }}
                  >
                    {breaks ? "5 min breaks: on" : "5 min breaks: off"}
                  </T>
                </Pressable>
              </View>
              {slots.length === 0 ? (
                <T v="subhead" c="secondary" style={styles.empty}>
                  {"You didn't pick anything. Go back, or save an empty night."}
                </T>
              ) : (
                slots.map(({ it, s, e, guessed }, i) => {
                  const late = e > end;
                  return (
                    <View
                      key={it.key}
                      style={[
                        styles.slot,
                        {
                          borderColor: late ? `${t.orange}66` : t.separator,
                          backgroundColor: late
                            ? `${t.orange}14`
                            : "transparent",
                        },
                      ]}
                    >
                      <View style={{ width: 74 }}>
                        <T
                          v="footnote"
                          style={{
                            fontWeight: "600",
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {s.toFormat("h:mm")}
                        </T>
                        <T
                          v="caption"
                          c="tertiary"
                        >{`to ${e.toFormat("h:mm a")}`}</T>
                      </View>
                      <View
                        style={[styles.bar, { backgroundColor: it.color }]}
                      />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T
                          v="subhead"
                          numberOfLines={1}
                          style={{ fontWeight: "500" }}
                        >
                          {it.title}
                        </T>
                        <T
                          v="caption"
                          c="tertiary"
                          numberOfLines={1}
                        >{`${it.course ?? "Task"} · ${guessed ? "about 30m (a guess)" : formatMinutes(est(it)!)}`}</T>
                      </View>
                      {late && !moved.includes(it.key) ? (
                        <Pressable
                          onPress={() => {
                            setMoved((m) => [...m, it.key]);
                            setPicked(order.filter((k) => k !== it.key));
                          }}
                          style={[styles.chip, { backgroundColor: t.fill }]}
                        >
                          <T v="caption" style={{ fontWeight: "600" }}>
                            Tomorrow
                          </T>
                        </Pressable>
                      ) : null}
                      <View>
                        <Pressable
                          disabled={i === 0}
                          onPress={() => move(it.key, -1)}
                          hitSlop={6}
                          accessibilityLabel="Earlier"
                          style={{ opacity: i === 0 ? 0.3 : 1, padding: 3 }}
                        >
                          <Icon
                            name="arrow.up"
                            size={13}
                            tintColor={t.secondary}
                          />
                        </Pressable>
                        <Pressable
                          disabled={i === slots.length - 1}
                          onPress={() => move(it.key, 1)}
                          hitSlop={6}
                          accessibilityLabel="Later"
                          style={{
                            opacity: i === slots.length - 1 ? 0.3 : 1,
                            padding: 3,
                          }}
                        >
                          <Icon
                            name="arrow.down"
                            size={13}
                            tintColor={t.secondary}
                          />
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              )}
              {moved.length ? (
                <T
                  v="footnote"
                  c="secondary"
                >{`${moved.length} moved to tomorrow's plan.`}</T>
              ) : null}
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {slots.map(({ it, s }, i) => (
                <Animated.View
                  key={it.key}
                  entering={FadeInDown.delay(60 * i).duration(260)}
                  style={[styles.slot, { borderColor: t.separator }]}
                >
                  <T
                    v="footnote"
                    style={{
                      width: 56,
                      fontWeight: "600",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {s.toFormat("h:mm")}
                  </T>
                  <View
                    style={[
                      styles.bar,
                      { height: 28, backgroundColor: it.color },
                    ]}
                  />
                  <T
                    v="subhead"
                    numberOfLines={1}
                    style={{ flex: 1, fontWeight: "500" }}
                  >
                    {it.title}
                  </T>
                </Animated.View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
      <Footer>
        {step === "time" ? (
          <GlassButton
            title="Back"
            symbol="arrow.left"
            small
            onPress={() => setStep("pick")}
          />
        ) : null}
        {step === "pick" ? (
          <T v="footnote" c="tertiary" style={{ flex: 1 }}>
            Tap the time to change an estimate.
          </T>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <GlassButton
          prominent
          busy={saving}
          title={
            step === "pick"
              ? "See my night"
              : step === "time"
                ? saving
                  ? "Saving…"
                  : "Save tonight's plan"
                : "Let's go"
          }
          symbol={
            step === "done"
              ? "sun.max"
              : step === "time"
                ? "checkmark"
                : "arrow.right"
          }
          onPress={() =>
            step === "pick"
              ? setStep("time")
              : step === "time"
                ? void save()
                : router.back()
          }
        />
      </Footer>
    </>
  );
}

function Tomorrow({
  top,
  all,
  now,
  est,
  setEst,
  saveEstimates,
  markDone,
}: {
  top: React.ReactNode;
  all: Item[];
  now: DateTime;
  est: (i: Item) => number | null;
  setEst: (i: Item, m: number) => void;
  saveEstimates: () => void;
  markDone: (i: Item) => void;
}) {
  const t = useTheme();
  const today = now;
  const tomorrow = today.plus({ days: 1 });
  const weekAgo = today.startOf("day").minus({ days: 7 });
  const [step, setStep] = useState<"wrap-up" | "plan" | "done">("wrap-up");
  const [sessionDone, setSessionDone] = useState<Map<string, Item>>(new Map());
  const [picked, setPicked] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const sorted = useMemo(
    () =>
      [...all].sort(
        (x, y) =>
          (x.due?.toMillis() ?? Infinity) - (y.due?.toMillis() ?? Infinity),
      ),
    [all],
  );

  const wrapLive = sorted.filter(
    (i) =>
      i.due && (i.due.hasSame(today, "day") || (i.late && i.due >= weekAgo)),
  );
  const olderLate = sorted.filter(
    (i) => i.late && i.due && i.due < weekAgo,
  ).length;
  const wrapList = [
    ...wrapLive,
    ...[...sessionDone.values()].filter(
      (i) => !wrapLive.some((w) => w.key === i.key),
    ),
  ];
  const dueTodayLeft = wrapList.filter((i) => !i.late);
  const lateLeft = wrapList.filter((i) => i.late);
  const wrapped = sessionDone.size;

  const dueTomorrow = sorted.filter(
    (i) => i.due?.hasSame(tomorrow, "day") && !sessionDone.has(i.key),
  );
  const leftToday = wrapLive.filter((i) => !i.late && !sessionDone.has(i.key));
  const catchUp = wrapLive.filter((i) => i.late && !sessionDone.has(i.key));
  const getAhead = sorted.filter(
    (i) =>
      i.due &&
      i.due > tomorrow.endOf("day") &&
      i.due <= tomorrow.plus({ days: 2 }).endOf("day"),
  );
  const pool = [...dueTomorrow, ...leftToday, ...catchUp, ...getAhead];
  const byKey = new Map(pool.map((i) => [i.key, i]));
  const suggested = [
    ...dueTomorrow,
    ...leftToday,
    ...[...catchUp].reverse().slice(0, 2),
  ]
    .slice(0, 5)
    .map((i) => i.key);
  const order = (picked ?? suggested).filter((k) => byKey.has(k));
  const minutesOf = (i: Item) => est(i) ?? 30;
  const plannedMinutes = order.reduce(
    (n, k) => n + minutesOf(byKey.get(k)!),
    0,
  );
  const guessed = order.some((k) => est(byKey.get(k)!) == null);
  const load =
    order.length === 0
      ? "Free day"
      : plannedMinutes <= 60
        ? "Light day"
        : plannedMinutes <= 150
          ? "Steady day"
          : "Busy day";
  const STEPS_MIN = [15, 30, 45, 60, 90, 120];

  const togglePick = (k: string) => {
    Haptics.selectionAsync();
    setPicked((cur) => {
      const base = cur ?? suggested;
      return base.includes(k) ? base.filter((x) => x !== k) : [...base, k];
    });
  };
  async function finish() {
    setSaving(true);
    await saveDayPlan(
      tomorrow.toISODate()!,
      order.map((k) => ({ kind: byKey.get(k)!.kind, id: byKey.get(k)!.id })),
    ).catch(() => {});
    saveEstimates();
    setSaving(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setStep("done");
  }
  const heading =
    step === "wrap-up"
      ? {
          eyebrow: "Step 1 of 2",
          title: "Wrap up today",
          sub: wrapList.length
            ? "Tick off anything you finished, so tomorrow starts clean."
            : "Nothing left from today.",
        }
      : step === "plan"
        ? {
            eyebrow: "Step 2 of 2",
            title: `Plan ${tomorrow.toFormat("cccc")}`,
            sub: "Pick what you'll do, in order. Tap a time to change it.",
          }
        : {
            eyebrow: "All set",
            title: `${tomorrow.toFormat("cccc")} is planned`,
            sub: order.length
              ? `${order.length} ${order.length === 1 ? "thing" : "things"}, about ${fmt(plannedMinutes)}.`
              : "Nothing planned. Enjoy the free day.",
          };

  const group = (
    label: string,
    items: Item[],
    render: (i: Item, idx: number) => React.ReactNode,
  ) =>
    items.length ? (
      <View key={label}>
        <T
          v="caption"
          style={{ fontWeight: "700", marginBottom: 8 }}
        >{`${label}  ${items.length}`}</T>
        <View style={[styles.list, { borderColor: t.separator }]}>
          {items.map(render)}
        </View>
      </View>
    ) : null;
  const sep = (idx: number) =>
    idx > 0
      ? {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: t.separator,
        }
      : null;

  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll}>
        {top}
        <Heading {...heading} />
        <View style={[styles.body, { gap: 18 }]}>
          {step === "wrap-up" ? (
            wrapList.length === 0 ? (
              <T v="subhead" c="secondary" style={styles.empty}>
                {"You're all wrapped up for today."}
              </T>
            ) : (
              <>
                {[
                  { label: "Due today", items: dueTodayLeft },
                  { label: "Late from this week", items: lateLeft },
                ].map((g) =>
                  group(g.label, g.items, (item, idx) => {
                    const done = sessionDone.has(item.key);
                    return (
                      <View
                        key={item.key}
                        style={[styles.row, sep(idx), done && { opacity: 0.6 }]}
                      >
                        <CheckCircle
                          done={done}
                          color={t.green}
                          label={`Mark ${item.title} done`}
                          onToggle={() => {
                            if (done) return;
                            setSessionDone((cur) =>
                              new Map(cur).set(item.key, item),
                            );
                            markDone(item);
                          }}
                        />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <T
                            v="subhead"
                            numberOfLines={1}
                            style={[
                              { fontWeight: "500" },
                              done && { textDecorationLine: "line-through" },
                            ]}
                          >
                            {item.title}
                          </T>
                          <Meta it={item} now={now} />
                        </View>
                      </View>
                    );
                  }),
                )}
                {olderLate ? (
                  <Pressable
                    onPress={() => {
                      router.back();
                      setTimeout(
                        () =>
                          router.push({
                            pathname: "/lists",
                            params: { view: "missing" },
                          }),
                        250,
                      );
                    }}
                  >
                    <T
                      v="footnote"
                      c="accent"
                      style={{ fontWeight: "600" }}
                    >{`${olderLate} older missing ${olderLate === 1 ? "item" : "items"} on the Missing tab`}</T>
                  </Pressable>
                ) : null}
              </>
            )
          ) : step === "plan" ? (
            <>
              <View
                style={[styles.meter, { backgroundColor: `${t.accent}1A` }]}
              >
                <T v="footnote" style={{ fontWeight: "600" }}>
                  {load}
                </T>
                <T
                  v="subhead"
                  style={{ fontWeight: "700", fontVariant: ["tabular-nums"] }}
                >{`${order.length ? `${guessed ? "~" : ""}${fmt(plannedMinutes)}` : "0m"} · ${order.length} planned`}</T>
              </View>
              {pool.length === 0 ? (
                <T v="subhead" c="secondary" style={styles.empty}>
                  Nothing due tomorrow or left from today. A free day.
                </T>
              ) : (
                [
                  {
                    label: `Due ${tomorrow.toFormat("cccc")}`,
                    items: dueTomorrow,
                  },
                  { label: "Left from today", items: leftToday },
                  { label: "Catch up", items: catchUp },
                  { label: "Get ahead", items: getAhead },
                ].map((g) =>
                  group(g.label, g.items, (item, idx) => {
                    const n = order.indexOf(item.key);
                    const on = n !== -1;
                    return (
                      <View key={item.key} style={[styles.row, sep(idx)]}>
                        <Pressable
                          onPress={() => togglePick(item.key)}
                          accessibilityLabel={
                            on ? "Remove from plan" : "Add to plan"
                          }
                          style={[
                            styles.pick,
                            { width: 28, height: 28, borderRadius: 14 },
                            on
                              ? { backgroundColor: t.accent }
                              : { borderWidth: 1.5, borderColor: t.tertiary },
                          ]}
                        >
                          <T
                            v="caption"
                            style={{
                              fontWeight: "700",
                              color: on ? t.onAccent : t.secondary,
                            }}
                          >
                            {on ? String(n + 1) : "+"}
                          </T>
                        </Pressable>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <T
                            v="subhead"
                            numberOfLines={1}
                            style={{ fontWeight: "500" }}
                          >
                            {item.title}
                          </T>
                          <Meta it={item} now={now} />
                        </View>
                        {on ? (
                          <Pressable
                            onPress={() => {
                              const cur = minutesOf(item);
                              setEst(
                                item,
                                STEPS_MIN[
                                  (STEPS_MIN.findIndex((m) => m >= cur) + 1) %
                                    STEPS_MIN.length
                                ] ?? 30,
                              );
                            }}
                            style={[styles.est, { backgroundColor: t.fill }]}
                          >
                            <T
                              v="caption"
                              style={{ fontWeight: "600" }}
                            >{`${est(item) == null ? "~" : ""}${fmt(minutesOf(item))}`}</T>
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  }),
                )
              )}
            </>
          ) : (
            <>
              {order.length ? (
                <View style={[styles.list, { borderColor: t.separator }]}>
                  {order.map((k, i) => {
                    const item = byKey.get(k)!;
                    return (
                      <Animated.View
                        key={k}
                        entering={FadeInDown.delay(60 * i).duration(260)}
                        style={[styles.row, sep(i)]}
                      >
                        <View
                          style={[
                            styles.pick,
                            {
                              width: 28,
                              height: 28,
                              borderRadius: 14,
                              backgroundColor: t.accent,
                            },
                          ]}
                        >
                          <T
                            v="caption"
                            style={{ fontWeight: "700", color: t.onAccent }}
                          >
                            {String(i + 1)}
                          </T>
                        </View>
                        <T
                          v="subhead"
                          numberOfLines={1}
                          style={{ flex: 1, fontWeight: "500" }}
                        >
                          {item.title}
                        </T>
                        <T
                          v="caption"
                          c="secondary"
                          style={{ fontWeight: "600" }}
                        >
                          {fmt(minutesOf(item))}
                        </T>
                      </Animated.View>
                    );
                  })}
                </View>
              ) : (
                <T v="subhead" c="secondary" style={styles.empty}>
                  Nothing planned for tomorrow.
                </T>
              )}
              <Animated.View entering={FadeIn.delay(200)}>
                <T
                  v="footnote"
                  c="tertiary"
                >{`${wrapped > 0 ? `You wrapped up ${wrapped} ${wrapped === 1 ? "thing" : "things"} tonight. ` : ""}Tomorrow, this is your plan on Today.`}</T>
              </Animated.View>
            </>
          )}
        </View>
      </ScrollView>
      <Footer>
        {step === "plan" ? (
          <GlassButton
            title="Back"
            symbol="arrow.left"
            small
            onPress={() => setStep("wrap-up")}
          />
        ) : null}
        <View style={{ flex: 1 }} />
        <GlassButton
          prominent
          busy={saving}
          title={
            step === "wrap-up"
              ? "Plan tomorrow"
              : step === "plan"
                ? saving
                  ? "Saving…"
                  : "Save the plan"
                : "Done"
          }
          symbol={step === "done" ? "checkmark" : "arrow.right"}
          onPress={() =>
            step === "wrap-up"
              ? setStep("plan")
              : step === "plan"
                ? void finish()
                : router.back()
          }
        />
      </Footer>
    </>
  );
}

const styles = StyleSheet.create({
  modes: { paddingHorizontal: 24, paddingTop: 20 },
  segment: { flexDirection: "row", borderRadius: 999, padding: 3 },
  segBtn: {
    flex: 1,
    height: 34,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: { paddingHorizontal: 24, paddingTop: 18, paddingBottom: 10 },
  scroll: { paddingBottom: 24 },
  body: { paddingHorizontal: 24, paddingTop: 4 },
  empty: { textAlign: "center", paddingVertical: 40 },
  list: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pick: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  meta: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  est: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 15,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  chip: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  slot: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bar: { width: 3, height: 36, borderRadius: 2 },
  meter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
