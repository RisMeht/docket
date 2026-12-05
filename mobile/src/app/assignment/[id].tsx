import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActionSheetIOS,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import Storage from "expo-sqlite/kv-store";
import * as Haptics from "expo-haptics";
import { DateTime } from "luxon";
import {
  acceptsCanvasSubmission,
  canvasSubmissionWindow,
  hasCanvasSubmission,
  needsCanvasSubmission,
} from "@/lib/status";
import { Backdrop } from "../../components/wallpaper";
import { Icon, type IconName } from "../../components/icon";
import { GlassButton, Ring, Skeleton } from "../../components/ui";
import { RichText, openLink } from "../../components/rich-text";
import {
  AssignmentComments,
  SubmissionHistory,
  useSubmission,
} from "../../components/submission-feedback";
import { openCanvasFile, openTeacherLink } from "../../lib/links";
import { useStore, isDone as doneOf } from "../../lib/store";
import { useInbox } from "../../lib/inbox";
import { api } from "../../lib/api";
import { SUBMIT_KINDS } from "../../lib/submit";
import { playDone } from "../../lib/sound";
import { ESTIMATES, formatMinutes } from "../../lib/plan";
import { trim } from "../../lib/work";
import { mix, radius, readable, type, useTheme } from "../../lib/theme";

type Criterion = {
  id: string;
  title: string;
  detail: string | null;
  possible: number;
  earned: number | null;
  rating: string | null;
  comment: string | null;
};
type Live = {
  description?: string | null;
  allowed_attempts?: number | null;
  unlock_at?: string | null;
  lock_at?: string | null;
  allowed_extensions?: string[] | null;
  group_category_id?: number | null;
  peer_reviews?: boolean;
  quiz_id?: number | null;
  is_quiz_lti_assignment?: boolean;
  discussion_topic?: { id: number; require_initial_post?: boolean } | null;
  rubric?: unknown[] | null;
  locked_for_user?: boolean;
  lock_explanation?: string | null;
  submission?: {
    attempt?: number | null;
    late?: boolean;
    points_deducted?: number | null;
    workflow_state?: string;
    submitted_at?: string | null;
  } | null;
};
type LatePolicy = {
  late_submission_deduction_enabled?: boolean;
  late_submission_deduction?: number;
  late_submission_interval?: "day" | "hour";
  late_submission_minimum_percent_enabled?: boolean;
  late_submission_minimum_percent?: number;
};
type Pane = "instructions" | "notes" | "activity";

// The website's lib/submission-types, in words (its icons are web-only).
const TYPES: Record<string, { label: string; short: string; icon: IconName }> =
  {
    online_upload: {
      label: "File upload",
      short: "file upload",
      icon: "arrow.up.doc",
    },
    online_text_entry: {
      label: "Text answer",
      short: "text answer",
      icon: "doc.text",
    },
    online_url: { label: "Website link", short: "link", icon: "link" },
    media_recording: {
      label: "Audio or video",
      short: "recording",
      icon: "mic.fill",
    },
    online_quiz: { label: "Quiz", short: "quiz", icon: "questionmark.circle" },
    discussion_topic: {
      label: "Discussion post",
      short: "discussion post",
      icon: "bubble.left.and.bubble.right.fill",
    },
    student_annotation: {
      label: "Annotation",
      short: "annotation",
      icon: "pencil.and.outline",
    },
    on_paper: {
      label: "On paper or in class",
      short: "on paper",
      icon: "person.2.fill",
    },
    external_tool: {
      label: "External tool",
      short: "external tool",
      icon: "link",
    },
    wiki_page: { label: "Wiki page", short: "wiki page", icon: "doc.text" },
  };
const meta = (k: string) =>
  TYPES[k] ?? {
    label: k.replace(/_/g, " "),
    short: k.replace(/_/g, " "),
    icon: "doc.text" as IconName,
  };
const real = (types: string[]) =>
  types.filter((k) => k !== "none" && k !== "not_graded");
const joinOr = (xs: string[]) =>
  xs.length <= 1
    ? (xs[0] ?? "")
    : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`;
const phrase = (k: string) =>
  `${/^[aeiou]/.test(meta(k).short) ? "an" : "a"} ${meta(k).short}`;
const exts = (xs: string[]) =>
  joinOr(xs.map((x) => x.replace(/^\./, "").toUpperCase()));
function primaryType(types: string[]) {
  if (!types.length) return null;
  const list = real(types);
  if (list.length <= 1) return meta(list[0] ?? types[0]);
  const words = joinOr(list.map((k) => meta(k).short));
  return { ...meta(list[0]), label: words[0].toUpperCase() + words.slice(1) };
}
function acceptsSentence(types: string[], allowed?: string[] | null) {
  const list = real(types);
  if (!list.length) return null;
  const here = [
    "online_upload",
    "online_text_entry",
    "online_url",
    "media_recording",
  ];
  const p = (k: string) =>
    k === "online_upload" && allowed?.length
      ? `${phrase(k)} (${exts(allowed)})`
      : phrase(k);
  const inDocket = list.filter((k) => here.includes(k));
  const elsewhere = list.filter((k) => !here.includes(k));
  const parts: string[] = [];
  if (inDocket.length) parts.push(`Accepts ${joinOr(inDocket.map(p))}.`);
  if (elsewhere.length)
    parts.push(
      `${inDocket.length ? "Also takes" : "Takes"} ${joinOr(elsewhere.map(p))} on Canvas.`,
    );
  return parts.join(" ");
}
function filesIn(html: string | null | undefined) {
  if (!html) return [];
  const out = new Map<string, string>();
  for (const m of html.matchAll(
    /<a\b[^>]*?href="([^"]*\/files\/(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi,
  )) {
    const name = m[3]
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .trim();
    if (!out.has(m[2])) out.set(m[2], name || "File");
  }
  return [...out].map(([id, name]) => ({ id, name })).slice(0, 12);
}
function planDayLabel(day: string, zone: string) {
  const d = DateTime.fromISO(day, { zone });
  const diff = Math.round(
    d.diff(DateTime.now().setZone(zone).startOf("day"), "days").days,
  );
  if (diff === 0) return "Tonight";
  if (diff === 1) return "Tomorrow";
  if (diff > 1 && diff < 7) return d.toFormat("cccc");
  if (diff < 0) return `${d.toFormat("LLL d")} (past)`;
  return d.toFormat("LLL d");
}
function pick(
  title: string,
  options: string[],
  onPick: (i: number) => void,
  destructive?: number,
) {
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...options, "Cancel"],
        cancelButtonIndex: options.length,
        destructiveButtonIndex: destructive,
      },
      (i) => i < options.length && onPick(i),
    );
  } else {
    Alert.alert(title, undefined, [
      ...options.map((o, i) => ({ text: o, onPress: () => onPick(i) })),
      { text: "Cancel", style: "cancel" as const },
    ]);
  }
}
const SIZE_KEY = "docket-desc-size";

/**
 * One assignment, as the website's assignment window lays it out on a
 * phone: class, title, one line of facts, Mark done and the progress track;
 * Instructions / Notes / Comments; then turning it in (every Canvas state),
 * Details, quick actions, the live Canvas facts and the rubric.
 */
export default function AssignmentScreen() {
  const t = useTheme();
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const { assignments, me, canvas, setAssignmentDone, updateAssignment } =
    useStore();
  const { topics } = useInbox();
  const a = assignments.find((x) => x.id === id);
  const zone = me?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;

  const [pane, setPane] = useState<Pane>(
    tab === "comments" ? "activity" : "instructions",
  );
  const [saved, setSaved] = useState<string | null | false | undefined>(
    undefined,
  );
  const [liveRaw, setLive] = useState<Live | null | undefined>(undefined);
  const [policy, setPolicy] = useState<LatePolicy | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const [rubric, setRubric] = useState<Criterion[] | null>(null);
  const [notes, setNotes] = useState(a?.personalNotes ?? "");
  const [size, setSize] = useState(() => {
    const n = Number(Storage.getItemSync(SIZE_KEY));
    return n >= 13 && n <= 20 ? n : 15;
  });
  const [summary, setSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);
  const sub = useSubmission(id);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const turnInY = useRef(0);

  // Saved instructions from Docket, and the live details from Canvas.
  const hasToken = !!canvas && canvas.connectionSource !== "extension";
  const courseCanvas = a?.course?.canvasId;
  const assignmentCanvas = a?.canvasId;
  const live = hasToken && courseCanvas && assignmentCanvas ? liveRaw : null;
  useEffect(() => {
    let on = true;
    api<{ description: string | null }>(`/api/assignments/${id}`)
      .then((d) => on && setSaved(d.description))
      .catch(() => on && setSaved(false));
    if (hasToken && courseCanvas && assignmentCanvas) {
      const base = `/courses/${courseCanvas}`;
      api<{ data: Live | null }>(
        `/api/canvas/live?path=${encodeURIComponent(`${base}/assignments/${assignmentCanvas}`)}&include[]=submission`,
      )
        .then((r) => on && setLive(r.data ?? null))
        .catch(() => on && setLive(null));
      api<{ data: { late_policy?: LatePolicy } | LatePolicy | null }>(
        `/api/canvas/live?path=${encodeURIComponent(`${base}/late_policy`)}`,
      )
        .then(
          (r) =>
            on &&
            setPolicy(
              r.data
                ? "late_policy" in r.data
                  ? r.data.late_policy
                  : (r.data as LatePolicy)
                : undefined,
            ),
        )
        .catch(() => {});
    }
    return () => {
      on = false;
    };
  }, [id, attempt, hasToken, courseCanvas, assignmentCanvas]);

  const showRubric =
    !!a && (a.score != null || (live?.rubric?.length ?? 0) > 0);
  useEffect(() => {
    if (!showRubric) return;
    let on = true;
    api<{ criteria: Criterion[] }>(`/api/assignments/${id}/rubric`)
      .then((r) => on && setRubric(r.criteria ?? []))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [id, showRubric]);

  // Notes save themselves a moment after you stop typing, like the website.
  const lastNotes = useRef(a?.personalNotes ?? "");
  useEffect(() => {
    if (!a || notes === lastNotes.current) return;
    const timer = setTimeout(() => {
      lastNotes.current = notes;
      updateAssignment(a.id, { personalNotes: notes }).catch(() => {});
    }, 700);
    return () => clearTimeout(timer);
  }, [notes, a, updateAssignment]);

  const description = useMemo(
    () => (saved ? saved : live?.description ? live.description : null),
    [saved, live],
  );

  if (!a) {
    return (
      <Backdrop>
        <Stack.Screen options={{ title: "" }} />
        <View style={styles.center}>
          <Text style={[type.body, { color: t.secondary }]}>
            {"This assignment isn't in Docket anymore."}
          </Text>
        </View>
      </Backdrop>
    );
  }

  const fail = (e: Error) => Alert.alert("Couldn't save", e.message);
  const save = (patch: Parameters<typeof updateAssignment>[1]) =>
    updateAssignment(a.id, patch).catch(fail);
  const color = a.course?.color ?? t.accent;
  const ink = readable(color, t);
  const isDone = doneOf(a);
  const current = {
    submissionStatus: live?.submission?.workflow_state ?? a.submissionStatus,
    submittedAt:
      live?.submission?.submitted_at !== undefined
        ? live.submission.submitted_at
        : a.submittedAt,
  };
  const needsSubmission = needsCanvasSubmission({
    dueAt: a.dueAt ? new Date(a.dueAt) : null,
    submissionTypes: a.submissionTypes,
    ...current,
    excused: !!a.excused,
    missingFlag: !!a.missingFlag,
    completedOverride: a.completedOverride,
  });
  const type1 = primaryType(a.submissionTypes);
  const due = a.dueAt ? DateTime.fromISO(a.dueAt).setZone(zone) : null;
  const overdueish = a.status === "missing" || a.status === "overdue";
  const dueRelative =
    due && !isDone
      ? `${due < DateTime.now() ? "Was due" : "Due"} ${due.toRelative({ style: "long" })}`
      : null;
  const accepts = acceptsCanvasSubmission(a.submissionTypes);
  const submitted = hasCanvasSubmission(current);
  const docketTypes = SUBMIT_KINDS.filter((k) => a.submissionTypes.includes(k));
  const submittedAt = current.submittedAt
    ? DateTime.fromISO(current.submittedAt).setZone(zone)
    : null;
  const submittedLate = !!(submittedAt && due && submittedAt > due);
  const window_ = canvasSubmissionWindow({
    lockAt: live?.lock_at !== undefined ? live.lock_at : a.lockAt,
    unlockAt: live?.unlock_at !== undefined ? live.unlock_at : a.unlockAt,
  });
  const locked = window_ !== "open" || !!live?.locked_for_user;
  const isQuiz =
    a.submissionTypes.includes("online_quiz") ||
    !!live?.quiz_id ||
    !!live?.is_quiz_lti_assignment;
  const canTurnIn =
    !a.excused &&
    !locked &&
    docketTypes.length > 0 &&
    (!submitted || resubmitting);
  const today = DateTime.now().setZone(zone).toISODate()!;
  const descText = (description ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const readMins = Math.max(
    1,
    Math.round(descText.split(" ").filter(Boolean).length / 220),
  );
  const loadingDesc = saved === undefined || (!saved && live === undefined);
  const base = a.htmlUrl
    ? (a.htmlUrl.match(/^https?:\/\/[^/]+/)?.[0] ?? null)
    : null;
  const topic = live?.discussion_topic?.id
    ? topics.find(
        (x) =>
          String((x as { canvasId?: string }).canvasId) ===
          String(live.discussion_topic!.id),
      )
    : undefined;

  const complete = (next: boolean) => {
    if (next) playDone();
    Haptics.notificationAsync(
      next
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Warning,
    );
    setAssignmentDone(a.id, next).catch(fail);
  };
  const onComplete = () => {
    if (isDone) return complete(false);
    if (needsSubmission) {
      return Alert.alert(
        "This needs a submission",
        "Checking it off won't turn anything in. Hand it in first.",
        [
          {
            text: "Turn it in",
            onPress: () =>
              scroll.current?.scrollTo({
                y: Math.max(0, turnInY.current - 80),
                animated: true,
              }),
          },
          { text: "Mark done anyway", onPress: () => complete(true) },
          { text: "Cancel", style: "cancel" },
        ],
      );
    }
    complete(true);
  };
  const cycleSize = () => {
    const next = size < 16 ? 17 : size < 19 ? 19 : 15;
    setSize(next);
    Storage.setItem(SIZE_KEY, String(next)).catch(() => {});
  };
  const summarize = async () => {
    setPane("instructions");
    setSummarizing(true);
    try {
      const r = await api<{ summary: string }>(
        "/api/ai/summarize-description",
        {
          method: "POST",
          json: { assignmentId: a.id, description: description ?? undefined },
        },
      );
      setSummary(r.summary);
    } catch (e) {
      Alert.alert(
        "Couldn't summarize this",
        e instanceof Error ? e.message : "Try again.",
      );
    } finally {
      setSummarizing(false);
    }
  };
  const planDays = (() => {
    const start = DateTime.now().setZone(zone).startOf("day");
    const dueDay = due?.startOf("day");
    const last =
      dueDay && dueDay > start
        ? DateTime.min(dueDay, start.plus({ days: 6 }))
        : start.plus({ days: 1 });
    const out: DateTime[] = [];
    for (let d = start; d <= last; d = d.plus({ days: 1 })) out.push(d);
    return out;
  })();
  const code =
    (a.course?.courseCode ?? "")
      .replace(/[^A-Za-z0-9 ]/g, "")
      .split(/\s+/)[0]
      ?.slice(0, 6) ?? "";
  const redundant =
    !code ||
    (a.course?.name ?? "").toLowerCase().startsWith(code.toLowerCase());

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "" }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={a.starred ? "star.fill" : "star"}
          accessibilityLabel={a.starred ? "Unstar" : "Star"}
          onPress={() => save({ starred: !a.starred })}
        />
        <Stack.Toolbar.Button
          icon={a.hidden ? "eye" : "eye.slash"}
          accessibilityLabel={
            a.hidden ? "Show on Today again" : "Hide from Today"
          }
          onPress={() => save({ hidden: !a.hidden })}
        />
        {a.htmlUrl ? (
          <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
            <Stack.Toolbar.MenuAction
              icon="safari.fill"
              onPress={() => openLink(a.htmlUrl!)}
            >
              Open in Canvas
            </Stack.Toolbar.MenuAction>
            <Stack.Toolbar.MenuAction
              icon="square.and.arrow.up"
              onPress={() => Share.share({ url: a.htmlUrl!, message: a.name })}
            >
              Share
            </Stack.Toolbar.MenuAction>
          </Stack.Toolbar.Menu>
        ) : null}
      </Stack.Toolbar>

      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        keyboardDismissMode="interactive"
      >
        {/* Header: class, title, the one primary action. */}
        <View
          style={[
            styles.panel,
            {
              backgroundColor: t.card,
              borderColor: t.separator,
              paddingTop: 16,
            },
          ]}
        >
          <Pressable
            onPress={() =>
              a.courseId &&
              router.push({
                pathname: "/classes/[id]",
                params: { id: a.courseId },
              })
            }
            style={[
              styles.classChip,
              { backgroundColor: mix(color, "transparent", 0.13) },
            ]}
            accessibilityRole="link"
            hitSlop={4}
          >
            {redundant ? (
              <View style={[styles.dot, { backgroundColor: color }]} />
            ) : (
              <Text style={[styles.code, { backgroundColor: color }]}>
                {code}
              </Text>
            )}
            <Text
              numberOfLines={1}
              style={[
                type.footnote,
                { color: ink, fontWeight: "600", flexShrink: 1 },
              ]}
            >
              {a.course?.name}
            </Text>
          </Pressable>
          <Text style={[styles.title, { color: t.label }]} selectable>
            {a.name}
          </Text>
          <Text
            style={[
              type.subhead,
              { color: t.secondary, marginTop: 10, lineHeight: 21 },
            ]}
          >
            {[
              dueRelative ? (
                <Text
                  key="due"
                  style={
                    overdueish ? { color: t.red, fontWeight: "600" } : undefined
                  }
                >
                  {dueRelative}
                </Text>
              ) : null,
              a.pointsPossible != null ? (
                <Text key="pts" style={type.num}>
                  {a.score != null
                    ? `${trim(a.score)} of ${trim(a.pointsPossible)} points`
                    : `${trim(a.pointsPossible)} points`}
                </Text>
              ) : null,
              type1 ? <Text key="type">{type1.label}</Text> : null,
              a.status === "missing" ? (
                <Text key="st" style={{ color: t.red, fontWeight: "600" }}>
                  Missing
                </Text>
              ) : a.status === "excused" || a.excused ? (
                <Text key="st">Excused</Text>
              ) : null,
            ]
              .filter(Boolean)
              .flatMap((n, i) =>
                i
                  ? [
                      <Text key={`s${i}`} style={{ color: t.tertiary }}>
                        {"  ·  "}
                      </Text>,
                      n,
                    ]
                  : [n],
              )}
          </Text>
          <GlassButton
            title={isDone ? "Completed" : "Mark done"}
            symbol={isDone ? "checkmark.circle.fill" : "checkmark"}
            prominent={!(docketTypes.length && !submitted && !isDone)}
            color={isDone ? t.green : undefined}
            onPress={onComplete}
            small
            style={{ alignSelf: "flex-start", marginTop: 14 }}
          />
          <Journey
            color={color}
            steps={[
              {
                label: "Planned",
                done: !!a.plannedFor || isDone || submitted,
                hint: a.plannedFor
                  ? planDayLabel(a.plannedFor, zone)
                  : undefined,
              },
              { label: "Working", done: !!notes.trim() || isDone || submitted },
              {
                label: accepts ? "Turned in" : "Done",
                done: submitted || isDone,
                hint: submittedAt
                  ? (submittedAt.toRelative() ?? undefined)
                  : undefined,
              },
              {
                label: "Graded",
                done: a.score != null,
                hint:
                  a.score != null && a.pointsPossible
                    ? `${trim(a.score)}/${trim(a.pointsPossible)}`
                    : undefined,
              },
            ]}
          />
        </View>

        {/* One thing at a time: what to do, your notes, the conversation. */}
        <Segment
          value={pane}
          onChange={setPane}
          options={[
            { value: "instructions", label: "Instructions" },
            { value: "notes", label: "Notes", dot: !!notes.trim() },
            { value: "activity", label: "Comments" },
          ]}
        />

        {pane === "instructions" ? (
          <Animated.View
            key="i"
            entering={FadeIn.duration(200)}
            style={{ gap: 12 }}
          >
            <View style={styles.instrTop}>
              <Text style={[styles.label, { color: t.secondary }]}>
                INSTRUCTIONS
                {description ? (
                  <Text
                    style={{
                      color: t.tertiary,
                      fontWeight: "400",
                      letterSpacing: 0,
                    }}
                  >{`  · ${readMins} min read`}</Text>
                ) : null}
              </Text>
              {description ? (
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <Pressable
                    onPress={cycleSize}
                    accessibilityLabel="Text size"
                    hitSlop={6}
                    style={[styles.sizeBtn, { backgroundColor: t.fill }]}
                  >
                    <Text
                      style={{
                        color: t.secondary,
                        fontWeight: "700",
                        fontSize: 11,
                      }}
                    >
                      A
                    </Text>
                    <Text
                      style={{
                        color: t.secondary,
                        fontWeight: "700",
                        fontSize: 15,
                      }}
                    >
                      A
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={summarize}
                    disabled={summarizing}
                    hitSlop={6}
                    style={[
                      styles.sizeBtn,
                      {
                        backgroundColor: mix(t.accent, "transparent", 0.16),
                        gap: 5,
                        opacity: summarizing ? 0.6 : 1,
                      },
                    ]}
                    accessibilityRole="button"
                  >
                    <Icon
                      name="text.alignleft"
                      size={12}
                      tintColor={t.accent}
                    />
                    <Text
                      style={[
                        type.footnote,
                        { color: t.accent, fontWeight: "600" },
                      ]}
                    >
                      {summary ? "Summarize again" : "Summarize"}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
            {summarizing || summary ? (
              <Animated.View
                entering={FadeInDown.duration(220)}
                style={[
                  styles.summary,
                  {
                    backgroundColor: mix(t.accent, "transparent", 0.1),
                    borderColor: mix(t.accent, "transparent", 0.25),
                  },
                ]}
              >
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <Icon name="sparkles" size={12} tintColor={t.accent} />
                  <Text
                    style={[
                      type.caption,
                      { color: t.accent, fontWeight: "700", flex: 1 },
                    ]}
                  >
                    {summarizing ? "Reading the instructions…" : "Summary"}
                  </Text>
                  {!summarizing ? (
                    <Pressable
                      onPress={() => setSummary(null)}
                      hitSlop={10}
                      accessibilityLabel="Hide summary"
                    >
                      <Icon name="xmark" size={11} tintColor={t.tertiary} />
                    </Pressable>
                  ) : null}
                </View>
                {summarizing ? (
                  <View style={{ gap: 8, marginTop: 4 }}>
                    <Skeleton width="92%" height={11} />
                    <Skeleton width="78%" height={11} />
                    <Skeleton width="55%" height={11} />
                  </View>
                ) : (
                  <Text
                    style={[type.subhead, { color: t.label, lineHeight: 21 }]}
                  >
                    {summary}
                  </Text>
                )}
              </Animated.View>
            ) : null}
            {description ? (
              <RichText
                html={description}
                base={base}
                size={size}
                onLink={openTeacherLink}
              />
            ) : loadingDesc ? (
              <View style={{ gap: 10 }}>
                <Skeleton width="92%" />
                <Skeleton width="84%" />
                <Skeleton width="60%" />
              </View>
            ) : (
              <View style={[styles.note, { backgroundColor: t.platter }]}>
                <Text style={[type.subhead, { color: t.secondary }]}>
                  {saved === false
                    ? "We couldn’t load the instructions. Your work and notes are still here."
                    : "No instructions came through from Canvas for this assignment."}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 16,
                    marginTop: 12,
                  }}
                >
                  <GlassButton
                    small
                    title={saved === false ? "Try again" : "Check again"}
                    onPress={() => {
                      setSaved(undefined);
                      setLive(undefined);
                      setAttempt((n) => n + 1);
                    }}
                  />
                  {a.htmlUrl ? (
                    <Pressable onPress={() => openLink(a.htmlUrl!)} hitSlop={8}>
                      <Text
                        style={[
                          type.subhead,
                          { color: t.accent, fontWeight: "600" },
                        ]}
                      >
                        View in Canvas
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            )}
          </Animated.View>
        ) : pane === "notes" ? (
          <Animated.View
            key="n"
            entering={FadeIn.duration(200)}
            style={{ gap: 10 }}
          >
            <Text style={[type.footnote, { color: t.secondary }]}>
              Only you can see these. Start a line with [ ] to make a checklist.
            </Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder={
                "What the teacher said, ideas, links…\n[ ] Read the rubric\n[ ] Outline"
              }
              placeholderTextColor={t.tertiary}
              multiline
              style={[
                type.callout,
                styles.notes,
                {
                  color: t.label,
                  backgroundColor: t.card,
                  borderColor: t.separator,
                },
              ]}
            />
            <Text
              style={[type.caption, { color: t.tertiary, textAlign: "right" }]}
            >
              {notes === lastNotes.current ? "Saved" : "Saving…"}
            </Text>
          </Animated.View>
        ) : (
          <Animated.View
            key="c"
            entering={FadeIn.duration(200)}
            style={{ gap: 24 }}
          >
            <AssignmentComments
              assignmentId={a.id}
              data={sub.data}
              setData={sub.setData}
              reload={sub.reload}
            />
            {submitted && sub.data ? (
              <SubmissionHistory attempts={sub.data.attempts} />
            ) : null}
            {sub.failed && !sub.data ? (
              <Text style={[type.footnote, { color: t.secondary }]}>
                {"Couldn't load comments from Canvas."}
              </Text>
            ) : null}
          </Animated.View>
        )}

        {/* Turning it in, in whatever state Canvas is in. */}
        <View
          onLayout={(e) => (turnInY.current = e.nativeEvent.layout.y)}
          style={{ marginTop: 28, gap: 16 }}
        >
          {isQuiz && !isDone ? (
            <Panel>
              <PanelHead
                icon="questionmark.circle"
                color={t.accent}
                title="Quiz on Canvas"
                body={`${live?.quiz_id ? "" : "This quiz runs in Canvas. "}It'll show as done here once you finish.`}
              />
              {live?.locked_for_user ? (
                <Note
                  text={
                    live.lock_explanation?.replace(/<[^>]*>/g, " ").trim() ||
                    "This quiz is locked right now."
                  }
                />
              ) : null}
              {a.htmlUrl ? (
                <GlassButton
                  prominent
                  title="Open in Canvas"
                  symbol="arrow.up.right"
                  onPress={() => openLink(a.htmlUrl!)}
                />
              ) : null}
            </Panel>
          ) : canTurnIn ? (
            <Panel>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text
                    style={[type.title3, { color: t.label, fontWeight: "700" }]}
                  >
                    {submitted ? "Submit again" : "Turn it in"}
                  </Text>
                  <Text style={[type.footnote, { color: t.secondary }]}>
                    {acceptsSentence(
                      a.submissionTypes,
                      live?.allowed_extensions,
                    ) ?? "Goes straight to Canvas."}
                  </Text>
                  {!submitted && current.submissionStatus === "graded" ? (
                    <Text
                      style={[
                        type.footnote,
                        { color: t.secondary, marginTop: 6 },
                      ]}
                    >
                      Canvas has a grade, but no submission is recorded. You can
                      still turn in your work here.
                    </Text>
                  ) : null}
                  {!submitted && a.completedOverride === true ? (
                    <Text
                      style={[
                        type.footnote,
                        { color: t.secondary, marginTop: 6 },
                      ]}
                    >
                      Marked done in Docket. No Canvas submission is recorded.
                    </Text>
                  ) : null}
                </View>
                {submitted ? (
                  <Pressable onPress={() => setResubmitting(false)} hitSlop={8}>
                    <Text
                      style={[
                        type.footnote,
                        { color: t.secondary, fontWeight: "600" },
                      ]}
                    >
                      Cancel
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {docketTypes.map((k) => (
                  <GlassButton
                    key={k}
                    small
                    symbol={meta(k).icon}
                    title={meta(k).label}
                    prominent={docketTypes.length === 1}
                    onPress={() =>
                      router.push({
                        pathname: "/turn-in/[id]",
                        params: { id: a.id, kind: k },
                      })
                    }
                    style={docketTypes.length === 1 ? { flex: 1 } : undefined}
                  />
                ))}
              </View>
            </Panel>
          ) : submitted ? (
            <Panel row>
              <Icon
                name="checkmark.icloud.fill"
                size={22}
                tintColor={t.green}
              />
              <View style={{ flex: 1 }}>
                <Text style={[type.headline, { color: t.label }]}>
                  Turned in
                </Text>
                <Text style={[type.footnote, { color: t.secondary }]}>
                  {submittedAt
                    ? `Submitted ${submittedAt.toRelative()}`
                    : "Canvas has your submission"}
                  {submittedLate ? (
                    <Text style={{ color: t.orange, fontWeight: "600" }}>
                      {" "}
                      · late
                    </Text>
                  ) : null}
                </Text>
              </View>
              {docketTypes.length && !locked ? (
                <Pressable onPress={() => setResubmitting(true)} hitSlop={8}>
                  <Text
                    style={[
                      type.footnote,
                      { color: t.accent, fontWeight: "600" },
                    ]}
                  >
                    Submit again
                  </Text>
                </Pressable>
              ) : null}
            </Panel>
          ) : accepts && !a.excused && locked ? (
            <Panel>
              <Text style={[type.headline, { color: t.label }]}>
                {window_ === "not_open"
                  ? "Not open for submissions yet"
                  : window_ === "locked"
                    ? "Closed for submissions"
                    : "Submission unavailable"}
              </Text>
              <Text
                style={[type.footnote, { color: t.secondary, lineHeight: 19 }]}
              >
                {live?.lock_explanation?.replace(/<[^>]*>/g, " ").trim() ||
                  (window_ === "not_open"
                    ? "Your teacher has set a later opening time. You can read the instructions now."
                    : "Canvas is not accepting submissions for this assignment right now.")}
              </Text>
            </Panel>
          ) : accepts && !a.excused && live?.discussion_topic?.id ? (
            <Panel>
              <PanelHead
                icon="bubble.left.and.bubble.right.fill"
                color={t.accent}
                title="Post in the discussion"
                body={`Your reply goes straight to Canvas and counts as your submission.${live.discussion_topic.require_initial_post ? " You'll see classmates' posts after you post." : ""}`}
              />
              {topic ? (
                <GlassButton
                  prominent
                  title="Open the discussion"
                  symbol="arrow.right"
                  onPress={() =>
                    router.push({
                      pathname: "/update/[id]",
                      params: { id: topic.id },
                    })
                  }
                />
              ) : a.htmlUrl ? (
                <GlassButton
                  title="Open in Canvas"
                  symbol="arrow.up.right"
                  onPress={() => openLink(a.htmlUrl!)}
                />
              ) : null}
            </Panel>
          ) : accepts && !a.excused ? (
            <Panel>
              <PanelHead
                icon={type1?.icon ?? "doc.text"}
                color={t.accent}
                title="Turn it in on Canvas"
                body={`${acceptsSentence(a.submissionTypes) ?? "Canvas handles this submission."} It'll show as done here once you finish.`}
              />
              {a.htmlUrl ? (
                <GlassButton
                  prominent
                  title="Open in Canvas"
                  symbol="arrow.up.right"
                  onPress={() => openLink(a.htmlUrl!)}
                />
              ) : null}
            </Panel>
          ) : (
            <Note
              text={
                a.excused
                  ? "Your teacher excused this assignment. You don’t need to submit it."
                  : a.submissionTypes.length === 0
                    ? "Canvas hasn’t provided a submission method for this assignment yet."
                    : "Nothing to hand in on Canvas for this one. Check it off when it’s done."
              }
            />
          )}

          {/* Details, like a properties panel. */}
          <Panel>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text style={[type.headline, { color: t.label }]}>Details</Text>
              {a.score != null && a.pointsPossible ? (
                <Ring
                  value={a.score / a.pointsPossible}
                  size={58}
                  stroke={6}
                  color={color}
                >
                  <Text
                    style={[
                      type.footnote,
                      type.num,
                      { color: t.label, fontWeight: "700" },
                    ]}
                  >
                    {a.grade ??
                      `${Math.round((a.score / a.pointsPossible) * 100)}%`}
                  </Text>
                </Ring>
              ) : null}
            </View>
            <View>
              <Prop
                label="Due"
                value={
                  due ? due.toFormat("ccc, LLL d · h:mm a") : "No due date"
                }
                tone={overdueish ? t.red : undefined}
              />
              {a.pointsPossible != null ? (
                <Prop
                  label="Points"
                  value={
                    a.score != null
                      ? `${trim(a.score)} of ${trim(a.pointsPossible)}`
                      : trim(a.pointsPossible)
                  }
                />
              ) : null}
              {type1 ? <Prop label="Turn in by" value={type1.label} /> : null}
              <View style={[styles.prop, { borderTopColor: t.separator }]}>
                <Text style={[type.subhead, { color: t.tertiary }]}>
                  Priority
                </Text>
                <View style={[styles.miniSeg, { backgroundColor: t.fill }]}>
                  {([null, "low", "medium", "high"] as const).map((p) => {
                    const on = (a.priority ?? null) === p;
                    const c =
                      p === "high"
                        ? t.red
                        : p === "medium"
                          ? t.orange
                          : p === "low"
                            ? t.accent
                            : t.label;
                    return (
                      <Pressable
                        key={p ?? "none"}
                        onPress={() => {
                          Haptics.selectionAsync();
                          save({ priority: p });
                        }}
                        style={[
                          styles.miniOpt,
                          on && { backgroundColor: t.selected },
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        {p ? (
                          <Icon
                            name="flag.fill"
                            size={9}
                            tintColor={on ? c : t.tertiary}
                          />
                        ) : null}
                        <Text
                          style={[
                            type.caption,
                            {
                              color: on ? c : t.secondary,
                              fontWeight: on ? "700" : "500",
                            },
                          ]}
                        >
                          {p ? p[0].toUpperCase() + p.slice(1) : "None"}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <Prop
                icon="clock"
                label="Time it'll take"
                value={
                  a.estimateMinutes
                    ? formatMinutes(a.estimateMinutes)
                    : "Not set"
                }
                onPress={() => {
                  const opts = ESTIMATES.map(formatMinutes);
                  if (a.estimateMinutes) opts.push("No estimate");
                  pick(
                    "Time it'll take",
                    opts,
                    (i) =>
                      save({
                        estimateMinutes:
                          i < ESTIMATES.length ? ESTIMATES[i] : null,
                      }),
                    a.estimateMinutes ? ESTIMATES.length : undefined,
                  );
                }}
              />
              <Prop
                icon="calendar.badge.clock"
                label="Work on it"
                value={
                  a.plannedFor
                    ? planDayLabel(a.plannedFor, zone)
                    : "Not planned"
                }
                onPress={() => {
                  const opts = planDays.map(
                    (d) =>
                      `${planDayLabel(d.toISODate()!, zone)}${due?.hasSame(d, "day") ? " (due)" : ""}`,
                  );
                  if (a.plannedFor) opts.push("Not planned");
                  pick(
                    "Work on it",
                    opts,
                    (i) =>
                      save({
                        plannedFor:
                          i < planDays.length ? planDays[i].toISODate()! : null,
                      }),
                    a.plannedFor ? planDays.length : undefined,
                  );
                }}
              />
            </View>
          </Panel>

          {/* The things you'd do next, one tap each. */}
          {!isDone ? (
            <View style={styles.quick}>
              <Quick
                icon="timer"
                label="Focus on this"
                onPress={() => router.push("/more/focus")}
              />
              <Quick
                icon="calendar.badge.clock"
                label={
                  a.plannedFor === today ? "Planned tonight" : "Do it tonight"
                }
                onPress={() => save({ plannedFor: today })}
              />
              <Quick
                icon="square.and.pencil"
                label="Take notes"
                onPress={() => {
                  setPane("notes");
                  scroll.current?.scrollTo({ y: 0, animated: true });
                }}
              />
              <Quick
                icon="text.alignleft"
                label="Summarize"
                onPress={() => {
                  scroll.current?.scrollTo({ y: 0, animated: true });
                  summarize();
                }}
              />
            </View>
          ) : null}

          <Facts
            live={live ?? undefined}
            policy={policy}
            zone={zone}
            description={description}
          />

          {showRubric && rubric?.length ? (
            <Rubric criteria={rubric} color={color} />
          ) : null}
        </View>
      </ScrollView>
    </Backdrop>
  );
}

function Journey({
  steps,
  color,
}: {
  steps: { label: string; done: boolean; hint?: string }[];
  color: string;
}) {
  const t = useTheme();
  const reached = steps.reduce((n, s, i) => (s.done ? i : n), -1);
  const now = reached + 1 < steps.length ? reached + 1 : -1;
  return (
    <View style={styles.journey} accessibilityLabel="Progress">
      {steps.map((s, i) => {
        const done = i <= reached;
        return (
          <View key={s.label} style={{ flex: 1, minWidth: 0 }}>
            <View style={[styles.track, { backgroundColor: t.fill }]}>
              <View
                style={{
                  height: "100%",
                  borderRadius: 3,
                  backgroundColor: color,
                  width: done ? "100%" : i === now ? "35%" : "0%",
                }}
              />
            </View>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 3,
                marginTop: 6,
              }}
            >
              {done ? (
                <Icon
                  name="checkmark"
                  size={9}
                  weight="bold"
                  tintColor={color}
                />
              ) : null}
              <Text
                numberOfLines={1}
                style={[
                  type.caption,
                  {
                    color: done || i === now ? t.label : t.tertiary,
                    fontWeight: "600",
                    flexShrink: 1,
                  },
                ]}
              >
                {s.label}
              </Text>
            </View>
            {s.hint ? (
              <Text
                numberOfLines={1}
                style={[type.caption2, { color: t.tertiary }]}
              >
                {s.hint}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function Segment<V extends string>({
  value,
  onChange,
  options,
}: {
  value: V;
  onChange: (v: V) => void;
  options: { value: V; label: string; dot?: boolean }[];
}) {
  const t = useTheme();
  return (
    <View
      style={[styles.segment, { backgroundColor: t.fill }]}
      accessibilityRole="tablist"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(o.value);
            }}
            style={[styles.segOpt, on && { backgroundColor: t.selected }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text
              style={[
                type.subhead,
                {
                  color: on ? t.label : t.secondary,
                  fontWeight: on ? "600" : "500",
                },
              ]}
            >
              {o.label}
            </Text>
            {o.dot ? (
              <View style={[styles.segDot, { backgroundColor: t.accent }]} />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function Panel({
  children,
  row,
}: {
  children: React.ReactNode;
  row?: boolean;
}) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: t.card, borderColor: t.separator },
        row && { flexDirection: "row", alignItems: "center", gap: 14 },
      ]}
    >
      {children}
    </View>
  );
}

function PanelHead({
  icon,
  color,
  title,
  body,
}: {
  icon: IconName;
  color: string;
  title: string;
  body: string;
}) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <Icon name={icon} size={18} tintColor={color} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[type.headline, { color: t.label }]}>{title}</Text>
        <Text style={[type.footnote, { color: t.secondary, lineHeight: 19 }]}>
          {body}
        </Text>
      </View>
    </View>
  );
}

function Note({ text }: { text: string }) {
  const t = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: t.platter }]}>
      <Text style={[type.footnote, { color: t.secondary, lineHeight: 19 }]}>
        {text}
      </Text>
    </View>
  );
}

function Prop({
  label,
  value,
  tone,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  tone?: string;
  icon?: IconName;
  onPress?: () => void;
}) {
  const t = useTheme();
  const body = (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {icon ? <Icon name={icon} size={14} tintColor={t.tertiary} /> : null}
        <Text style={[type.subhead, { color: t.tertiary }]}>{label}</Text>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          flexShrink: 1,
        }}
      >
        <Text
          numberOfLines={1}
          style={[
            type.subhead,
            {
              color: tone ?? t.label,
              fontWeight: tone ? "700" : "500",
              flexShrink: 1,
            },
          ]}
        >
          {value}
        </Text>
        {onPress ? (
          <Icon
            name="chevron.up.chevron.down"
            size={11}
            tintColor={t.tertiary}
          />
        ) : null}
      </View>
    </>
  );
  return onPress ? (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.prop,
        { borderTopColor: t.separator, opacity: pressed ? 0.6 : 1 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
    >
      {body}
    </Pressable>
  ) : (
    <View
      style={[styles.prop, { borderTopColor: t.separator }]}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      {body}
    </View>
  );
}

function Quick({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.quickBtn,
        {
          backgroundColor: t.card,
          borderColor: t.separator,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
      accessibilityRole="button"
    >
      <Icon name={icon} size={15} tintColor={t.accent} />
      <Text
        numberOfLines={1}
        style={[
          type.footnote,
          { color: t.label, fontWeight: "600", flexShrink: 1 },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** The live Canvas facts (the website's AssignmentFacts). */
function Facts({
  live,
  policy,
  zone,
  description,
}: {
  live: Live | undefined;
  policy: LatePolicy | undefined;
  zone: string;
  description: string | null;
}) {
  const t = useTheme();
  const files = filesIn(description);
  const fmt = (iso: string) =>
    DateTime.fromISO(iso).setZone(zone).toFormat("ccc, LLL d 'at' h:mm a");
  const now = DateTime.now();
  const rows: {
    key: string;
    icon: IconName;
    label: string;
    body: React.ReactNode;
  }[] = [];
  if (live) {
    const unlock = live.unlock_at ? DateTime.fromISO(live.unlock_at) : null;
    const lock = live.lock_at ? DateTime.fromISO(live.lock_at) : null;
    if (unlock && unlock > now)
      rows.push({
        key: "open",
        icon: "lock.fill",
        label: "Opens",
        body: `${fmt(live.unlock_at!)} · ${unlock.toRelative()}`,
      });
    if (lock)
      rows.push({
        key: "close",
        icon: "calendar.badge.clock",
        label: lock > now ? "Closes" : "Closed",
        body: `${fmt(live.lock_at!)} · ${lock.toRelative()}`,
      });
    const used = live.submission?.attempt ?? 0;
    const allowed = live.allowed_attempts;
    if (allowed && allowed > 0)
      rows.push({
        key: "att",
        icon: "repeat",
        label: "Attempts",
        body: `${used} of ${allowed} used${allowed - used > 0 ? ` · ${allowed - used} left` : " · none left"}`,
      });
    if (live.allowed_extensions?.length)
      rows.push({
        key: "types",
        icon: "doc.text",
        label: "File types",
        body: (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 4,
              paddingTop: 3,
            }}
          >
            {live.allowed_extensions.map((x) => (
              <Text
                key={x}
                style={[
                  styles.ext,
                  { backgroundColor: t.fill, color: t.secondary },
                ]}
              >
                {x.replace(/^\./, "").toUpperCase()}
              </Text>
            ))}
          </View>
        ),
      });
    if (live.group_category_id)
      rows.push({
        key: "group",
        icon: "person.2.fill",
        label: "Group work",
        body: "This is a group assignment. One submission counts for your whole group.",
      });
    if (live.peer_reviews)
      rows.push({
        key: "peer",
        icon: "person.2.fill",
        label: "Peer review",
        body: "Classmates review each other's work on this one.",
      });
    const s = live.submission;
    if (s?.late && s.points_deducted)
      rows.push({
        key: "pen",
        icon: "clock",
        label: "Late penalty",
        body: (
          <Text>
            <Text
              style={{ color: t.red, fontWeight: "700" }}
            >{`−${s.points_deducted} points`}</Text>{" "}
            for turning it in late.
          </Text>
        ),
      });
  }
  if (
    policy?.late_submission_deduction_enabled &&
    policy.late_submission_deduction
  ) {
    const per = policy.late_submission_interval === "hour" ? "hour" : "day";
    rows.push({
      key: "pol",
      icon: "clock",
      label: "Late policy",
      body: `Late work loses ${policy.late_submission_deduction}% each ${per}${policy.late_submission_minimum_percent_enabled ? `, down to ${policy.late_submission_minimum_percent}% at the lowest` : ""}.`,
    });
  }
  if (!rows.length && !files.length) return null;
  return (
    <Panel>
      <Text style={[type.headline, { color: t.label }]}>Details</Text>
      <View>
        {rows.map((r, i) => (
          <View
            key={r.key}
            style={[
              styles.fact,
              i > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: t.separator,
              },
            ]}
          >
            <View style={[styles.factIcon, { backgroundColor: t.fill }]}>
              <Icon name={r.icon} size={12} tintColor={t.secondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[type.caption, { color: t.tertiary, fontWeight: "600" }]}
              >
                {r.label}
              </Text>
              {typeof r.body === "string" ? (
                <Text style={[type.subhead, { color: t.label }]}>{r.body}</Text>
              ) : (
                <Text style={[type.subhead, { color: t.label }]}>{r.body}</Text>
              )}
            </View>
          </View>
        ))}
      </View>
      {files.length ? (
        <View style={{ gap: 2 }}>
          <Text
            style={[
              type.caption,
              { color: t.tertiary, fontWeight: "600", marginBottom: 4 },
            ]}
          >
            Files in the instructions
          </Text>
          {files.map((f) => (
            <Pressable
              key={f.id}
              onPress={() => openCanvasFile(f.id)}
              style={({ pressed }) => [
                styles.fileRow,
                pressed && { backgroundColor: t.fill },
              ]}
              accessibilityRole="link"
            >
              <Icon name="doc.text.fill" size={15} tintColor={t.accent} />
              <Text
                numberOfLines={1}
                style={[type.footnote, { color: t.label, flex: 1 }]}
              >
                {f.name}
              </Text>
              <Icon name="arrow.down.circle" size={15} tintColor={t.tertiary} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </Panel>
  );
}

/** How the teacher scored each part of the rubric (the website's RubricFeedback). */
function Rubric({ criteria, color }: { criteria: Criterion[]; color: string }) {
  const t = useTheme();
  const scored = criteria.some((c) => c.earned != null);
  return (
    <Panel>
      <Text style={[type.headline, { color: t.label }]}>Rubric</Text>
      <View style={{ gap: 12 }}>
        {criteria.map((c) => {
          const ratio =
            c.earned != null && c.possible
              ? Math.max(0, Math.min(1, c.earned / c.possible))
              : null;
          return (
            <View key={c.id} style={{ gap: 5 }}>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Text
                  style={[
                    type.footnote,
                    { color: t.label, fontWeight: "500", flex: 1 },
                  ]}
                >
                  {c.title}
                </Text>
                <Text
                  style={[
                    type.footnote,
                    type.num,
                    { color: t.secondary, fontWeight: "700" },
                  ]}
                >
                  {c.earned != null
                    ? `${trim(c.earned)}/${trim(c.possible)}`
                    : `${trim(c.possible)} pts`}
                </Text>
              </View>
              {ratio != null ? (
                <View style={[styles.rubricBar, { backgroundColor: t.fill }]}>
                  <View
                    style={{
                      width: `${ratio * 100}%`,
                      height: "100%",
                      borderRadius: 2,
                      backgroundColor: color,
                    }}
                  />
                </View>
              ) : null}
              {c.rating ? (
                <Text style={[type.caption, { color: t.secondary }]}>
                  {c.rating}
                </Text>
              ) : null}
              {c.comment ? (
                <Text
                  style={[
                    type.footnote,
                    styles.rubricComment,
                    { color: t.label, backgroundColor: t.platter },
                  ]}
                >
                  {c.comment}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
      {!scored ? (
        <Text style={[type.caption, { color: t.tertiary }]}>
          Not scored on the rubric yet.
        </Text>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 80, paddingTop: 8, gap: 16 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  panel: {
    borderRadius: radius.xl,
    borderCurve: "continuous",
    padding: 18,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  classChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    maxWidth: "100%",
    borderRadius: 999,
    paddingLeft: 4,
    paddingRight: 12,
    paddingVertical: 4,
  },
  dot: { width: 10, height: 10, borderRadius: 5, marginLeft: 6 },
  code: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    borderRadius: 10,
    overflow: "hidden",
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.7,
    lineHeight: 30,
    marginTop: 4,
  },
  journey: { flexDirection: "row", gap: 4, marginTop: 4 },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  segment: { flexDirection: "row", borderRadius: 999, padding: 3 },
  segOpt: {
    flex: 1,
    height: 34,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 5,
  },
  segDot: { width: 6, height: 6, borderRadius: 3 },
  instrTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    minHeight: 32,
  },
  label: { fontSize: 12, fontWeight: "700", letterSpacing: 0.6 },
  sizeBtn: {
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 1,
  },
  summary: {
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 6,
  },
  note: {
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  notes: {
    minHeight: 200,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    textAlignVertical: "top",
  },
  prop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  miniSeg: { flexDirection: "row", borderRadius: 999, padding: 2 },
  miniOpt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    height: 26,
    borderRadius: 999,
  },
  quick: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  quickBtn: {
    width: "48.8%",
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
  },
  fact: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 9,
  },
  factIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  ext: {
    fontSize: 11,
    fontWeight: "600",
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 10,
  },
  rubricBar: { height: 4, borderRadius: 2, overflow: "hidden" },
  rubricComment: {
    borderRadius: 10,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
