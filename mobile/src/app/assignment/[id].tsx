import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../components/wallpaper";
import { Icon } from "../../components/icon";
import { Card, Chip, GlassButton, ListCard, Pill, Ring, Row, SectionHeader, Skeleton, T } from "../../components/ui";
import { RichText, attachmentsIn, openLink } from "../../components/rich-text";
import { DateField } from "../../components/date-field";
import { SubmissionFeedback } from "../../components/submission-feedback";
import { useStore, isDone } from "../../lib/store";
import { api } from "../../lib/api";
import { dayDiff, dueLabel, formatTime } from "../../lib/dates";
import { canTurnIn } from "../../lib/submit";
import { playDone } from "../../lib/sound";
import { className, gradeColor, isSubmitted, submissionKind, trim } from "../../lib/work";
import { radius, readable, soft, type, useTheme } from "../../lib/theme";

const stamp = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const ESTIMATES = [15, 30, 45, 60, 90, 120, 180];

type Criterion = { id: string; title: string; detail: string | null; possible: number; earned: number | null; rating: string | null; comment: string | null };

/**
 * One assignment, the website's assignment page for phones: what it is and
 * when it's due, the teacher's instructions as real rich text (links stay
 * inline where they wrote them), attached files, your grade and rubric,
 * what you turned in and comments, and Docket's own planning fields you
 * can change (star, priority, reminder, time it takes, plan day, list,
 * notes, hide), all saved to your account.
 */
export default function AssignmentScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { assignments, lists, setAssignmentDone, updateAssignment } = useStore();
  const a = assignments.find((x) => x.id === id);
  // undefined while loading, false when it couldn't load.
  const [html, setHtml] = useState<string | null | false | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const [rubric, setRubric] = useState<Criterion[] | null>(null);
  const [notes, setNotes] = useState(a?.personalNotes ?? "");
  const [estimate, setEstimate] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    api<{ description: string | null }>(`/api/assignments/${id}`)
      .then((d) => live && setHtml(d.description))
      .catch(() => live && setHtml(false));
    return () => {
      live = false;
    };
  }, [id, attempt]);

  const graded = !!a && (a.score != null || !!a.grade);
  useEffect(() => {
    if (!graded) return;
    let live = true;
    api<{ criteria: Criterion[] }>(`/api/assignments/${id}/rubric`)
      .then((r) => live && setRubric(r.criteria ?? []))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id, graded]);

  const base = a?.htmlUrl ? a.htmlUrl.match(/^https?:\/\/[^/]+/)?.[0] : null;
  const files = attachmentsIn(html || null, base);

  if (!a) {
    return (
      <Backdrop>
        <Stack.Screen options={{ title: "" }} />
        <View style={styles.center}>
          <T v="body" c="secondary">
            {"This assignment isn't in Docket anymore."}
          </T>
        </View>
      </Backdrop>
    );
  }

  const fail = (e: Error) => Alert.alert("Couldn't save", e.message);
  const save = (patch: Parameters<typeof updateAssignment>[1]) => updateAssignment(a.id, patch).catch(fail);
  const done = isDone(a);
  const submitted = isSubmitted(a);
  const late = (a.status === "missing" || a.status === "overdue") && !done;
  const turnIn = canTurnIn(a.submissionTypes);
  const color = a.course?.color ?? t.accent;
  const ratio = a.score != null && a.pointsPossible ? a.score / a.pointsPossible : null;
  const status = a.excused
    ? { label: "Excused", color: t.secondary }
    : graded
      ? { label: "Graded", color: t.accent }
      : submitted
        ? { label: "Turned in", color: t.green }
        : done
          ? { label: "Done", color: t.green }
          : a.status === "missing"
            ? { label: "Missing", color: t.red }
            : late
              ? { label: "Late", color: t.red }
              : a.dueAt && dayDiff(a.dueAt) === 0
                ? { label: "Due today", color: t.orange }
                : null;
  const how = submissionKind(a.submissionTypes);
  const reminder = a.reminderAt ? new Date(a.reminderAt) : null;
  const list = lists.find((l) => l.id === a.listId);

  const toggleDone = () => {
    if (!done) playDone();
    Haptics.notificationAsync(done ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success);
    setAssignmentDone(a.id, !done).catch(fail);
  };

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "" }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon={a.starred ? "star.fill" : "star"} accessibilityLabel={a.starred ? "Unstar" : "Star"} onPress={() => save({ starred: !a.starred })} />
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
          <Stack.Toolbar.MenuAction icon={done ? "arrow.uturn.backward" : "checkmark.circle"} onPress={toggleDone}>
            {done ? "Mark not done" : "Mark done"}
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon={a.hidden ? "eye" : "eye.slash"} onPress={() => save({ hidden: !a.hidden })}>
            {a.hidden ? "Unhide" : "Hide from lists"}
          </Stack.Toolbar.MenuAction>
          {a.htmlUrl ? (
            <Stack.Toolbar.MenuAction icon="safari.fill" onPress={() => openLink(a.htmlUrl!)}>
              Open in Canvas
            </Stack.Toolbar.MenuAction>
          ) : null}
          {a.htmlUrl ? (
            <Stack.Toolbar.MenuAction icon="square.and.arrow.up" onPress={() => Share.share({ url: a.htmlUrl!, message: a.name })}>
              Share
            </Stack.Toolbar.MenuAction>
          ) : null}
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>

      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} keyboardDismissMode="interactive">
        {/* Hero */}
        <Card pad={18} style={{ overflow: "hidden" }}>
          <View pointerEvents="none" style={[styles.glow, { backgroundColor: soft(color, t.dark ? 0.24 : 0.16) }]} />
          <Pressable onPress={() => a.courseId && router.push({ pathname: "/classes/[id]", params: { id: a.courseId } })} style={styles.classLine} hitSlop={6} accessibilityRole="link">
            <View style={[styles.dot, { backgroundColor: color }]} />
            <Text style={[type.subhead, { color: readable(color, t), fontWeight: "700" }]} numberOfLines={1}>
              {className(a.course)}
            </Text>
            <Icon name="chevron.right" size={10} weight="bold" tintColor={readable(color, t)} />
          </Pressable>
          <Text style={[styles.title, { color: t.label }]} selectable>
            {a.name}
          </Text>
          <View style={styles.pills}>
            {status ? <Pill label={status.label} color={status.color} solid={status.color === t.red} /> : null}
            {a.priority ? <Pill label={`${a.priority[0].toUpperCase()}${a.priority.slice(1)} priority`} color={a.priority === "high" ? t.red : a.priority === "medium" ? t.orange : t.accent} symbol="flag.fill" /> : null}
            {a.hidden ? <Pill label="Hidden" color={t.secondary} symbol="eye.slash" /> : null}
          </View>

          <View style={[styles.facts, { backgroundColor: t.platter }]}>
            <Fact label="Due" value={a.dueAt ? dueLabel(a.dueAt).replace(/^(Due|Was due) /, "") : "No date"} tone={late ? t.red : undefined} />
            <View style={[styles.factSep, { backgroundColor: t.separator }]} />
            <Fact label="Points" value={a.pointsPossible != null ? trim(a.pointsPossible) : "None"} />
            <View style={[styles.factSep, { backgroundColor: t.separator }]} />
            <Fact label="Turn in" value={how ?? "Nothing"} />
          </View>
          {a.submittedAt ? (
            <View style={styles.receipt}>
              <Icon name="checkmark.circle.fill" size={14} tintColor={t.green} />
              <T v="footnote" c="secondary">{`Turned in ${stamp.format(new Date(a.submittedAt))}${a.late ? " (late)" : ""}`}</T>
            </View>
          ) : null}

          <View style={styles.actions}>
            {turnIn && !a.excused ? (
              <GlassButton prominent symbol="arrow.up.doc" title={submitted ? "Turn in again" : "Turn in"} onPress={() => router.push({ pathname: "/turn-in/[id]", params: { id: a.id } })} style={{ flex: 1 }} />
            ) : null}
            <GlassButton symbol={done ? "arrow.uturn.backward" : "checkmark"} title={done ? "Not done" : "Mark done"} onPress={toggleDone} prominent={!turnIn && !done} style={{ flex: 1 }} />
          </View>
        </Card>

        {/* Grade */}
        {graded ? (
          <Card style={{ marginTop: 14 }}>
            <View style={styles.gradeRow}>
              <Ring value={ratio ?? 1} size={64} stroke={7} color={ratio != null ? gradeColor(ratio, t) : t.accent}>
                <Text style={[type.subhead, { color: t.label, fontWeight: "700" }, type.num]}>{ratio != null ? `${Math.round(ratio * 100)}%` : (a.grade ?? "")}</Text>
              </Ring>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="caption2" c="secondary" style={{ fontWeight: "700", letterSpacing: 0.5 }}>
                  YOUR GRADE
                </T>
                <T v="title2" style={type.num}>
                  {a.score != null && a.pointsPossible ? `${trim(a.score)} / ${trim(a.pointsPossible)}` : (a.grade ?? "Graded")}
                </T>
                {a.grade && a.score != null ? <T v="footnote" c="secondary">{`Grade: ${a.grade}`}</T> : null}
              </View>
            </View>
            {rubric?.length ? (
              <View style={{ marginTop: 14, gap: 10 }}>
                {rubric.map((c) => (
                  <View key={c.id} style={[styles.criterion, { backgroundColor: t.platter }]}>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <T v="subhead" style={{ flex: 1, fontWeight: "600" }}>
                        {c.title}
                      </T>
                      <T v="subhead" c={c.earned != null ? gradeColor(c.earned / (c.possible || 1), t) : "secondary"} style={[type.num, { fontWeight: "700" }]}>
                        {`${c.earned != null ? trim(c.earned) : "–"}/${trim(c.possible)}`}
                      </T>
                    </View>
                    {c.rating ? <T v="footnote" c="secondary">{c.rating}</T> : null}
                    {c.comment ? <T v="footnote" style={{ fontStyle: "italic" }}>{`"${c.comment}"`}</T> : null}
                  </View>
                ))}
              </View>
            ) : null}
          </Card>
        ) : null}

        {/* Instructions */}
        <SectionHeader title="Instructions" />
        <Card>
          {html === undefined ? (
            <View style={{ gap: 10 }}>
              <Skeleton width="92%" />
              <Skeleton width="100%" />
              <Skeleton width="78%" />
              <Skeleton width="60%" />
            </View>
          ) : html === false ? (
            <View style={{ gap: 10, alignItems: "flex-start" }}>
              <T v="callout" c="secondary">
                {"Couldn't load the instructions."}
              </T>
              <GlassButton small title="Try again" symbol="arrow.clockwise" onPress={() => { setHtml(undefined); setAttempt((n) => n + 1); }} />
            </View>
          ) : html ? (
            <RichText html={html} base={base} />
          ) : (
            <T v="callout" c="secondary">
              {"Your teacher didn't add instructions."}
            </T>
          )}
        </Card>

        {files.length ? (
          <>
            <SectionHeader title="Attachments" count={files.length} />
            <ListCard inset={58}>
              {files.map((f) => (
                <Row key={f.url} symbol={/\.pdf/i.test(f.name) ? "doc.text.fill" : /\.(png|jpe?g|gif)/i.test(f.name) ? "photo" : "paperclip"} tile={t.accent} title={f.name} accessory="external" onPress={() => openLink(f.url)} />
              ))}
            </ListCard>
          </>
        ) : null}

        {/* Your submission and comments */}
        {submitted || graded ? <SubmissionFeedback assignmentId={a.id} /> : null}

        {/* Your plan: Docket's own fields, same as the website */}
        <SectionHeader title="Your plan" />
        <Card pad={0}>
          <View style={styles.planRow}>
            <T v="body" style={{ flex: 1 }}>
              Priority
            </T>
          </View>
          <View style={styles.chips}>
            {(["high", "medium", "low"] as const).map((p) => (
              <Chip key={p} label={p[0].toUpperCase() + p.slice(1)} on={a.priority === p} color={p === "high" ? t.red : p === "medium" ? t.orange : t.accent} symbol="flag.fill" onPress={() => save({ priority: a.priority === p ? null : p })} />
            ))}
          </View>
          <Divider />
          <View style={styles.planRow}>
            <T v="body" style={{ flex: 1 }}>
              Remind me
            </T>
            {reminder ? (
              <>
                <DateField value={reminder} onChange={(d) => save({ reminderAt: d.toISOString() })} />
                <Pressable hitSlop={10} onPress={() => save({ reminderAt: null })} accessibilityLabel="Remove reminder">
                  <Icon name="xmark.circle.fill" size={20} tintColor={t.tertiary} />
                </Pressable>
              </>
            ) : (
              <Pressable
                onPress={() => {
                  const due = a.dueAt ? new Date(a.dueAt) : null;
                  const at = due && due.getTime() - 3 * 3_600_000 > Date.now() ? new Date(due.getTime() - 3 * 3_600_000) : new Date(Date.now() + 3_600_000);
                  save({ reminderAt: at.toISOString() });
                }}
                hitSlop={8}
                accessibilityRole="button"
              >
                <T v="body" c="accent">
                  Add
                </T>
              </Pressable>
            )}
          </View>
          <Divider />
          <View style={styles.planRow}>
            <T v="body" style={{ flex: 1 }}>
              Time it takes
            </T>
          </View>
          <View style={styles.chips}>
            {ESTIMATES.map((m) => (
              <Chip
                key={m}
                label={m < 60 ? `${m}m` : `${m / 60}h`.replace(".5h", "½h")}
                on={estimate === m}
                onPress={() => {
                  const next = estimate === m ? null : m;
                  setEstimate(next);
                  save({ estimateMinutes: next });
                }}
              />
            ))}
          </View>
          <Divider />
          <View style={styles.planRow}>
            <T v="body" style={{ flex: 1 }}>
              Work on it
            </T>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Chip label="Today" onPress={() => save({ plannedFor: localDay(0) })} />
              <Chip label="Tomorrow" onPress={() => save({ plannedFor: localDay(1) })} />
            </View>
          </View>
          {lists.length ? (
            <>
              <Divider />
              <View style={styles.planRow}>
                <T v="body" style={{ flex: 1 }}>
                  List
                </T>
              </View>
              <View style={styles.chips}>
                <Chip label="None" on={!a.listId} onPress={() => save({ listId: null })} />
                {lists.map((l) => (
                  <Chip key={l.id} label={l.name} on={a.listId === l.id} color={l.color} onPress={() => save({ listId: l.id })} />
                ))}
              </View>
            </>
          ) : null}
          <Divider />
          <View style={{ padding: 16, gap: 8 }}>
            <T v="body">Notes</T>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              onEndEditing={() => notes !== (a.personalNotes ?? "") && save({ personalNotes: notes.trim() ? notes : null })}
              placeholder="Only you see these"
              placeholderTextColor={t.tertiary}
              multiline
              style={[type.callout, styles.notes, { color: t.label, backgroundColor: t.platter }]}
            />
          </View>
        </Card>
        {list ? <T v="footnote" c="secondary" style={{ marginTop: 8, marginHorizontal: 6 }}>{`In your ${list.name} list.`}</T> : null}
        {a.reminderAt && reminder ? <T v="footnote" c="secondary" style={{ marginTop: 4, marginHorizontal: 6 }}>{`Reminder ${stamp.format(reminder)}${formatTime(a.reminderAt) ? "" : ""}.`}</T> : null}
      </ScrollView>
    </Backdrop>
  );
}

function localDay(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Divider() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.separator, marginLeft: 16 }} />;
}

function Fact({ label, value, tone }: { label: string; value: string; tone?: string }) {
  const t = useTheme();
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[type.caption2, { color: t.secondary, fontWeight: "700", letterSpacing: 0.5 }]}>{label.toUpperCase()}</Text>
      <Text numberOfLines={2} style={[type.subhead, { color: tone ?? t.label, fontWeight: "600" }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 80, paddingTop: 8 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  glow: { position: "absolute", top: -100, right: -80, width: 260, height: 260, borderRadius: 130 },
  classLine: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  dot: { width: 9, height: 9, borderRadius: 4.5 },
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.6, lineHeight: 33, marginTop: 8 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  facts: { flexDirection: "row", borderRadius: radius.md, borderCurve: "continuous", marginTop: 16, paddingVertical: 12 },
  fact: { flex: 1, paddingHorizontal: 12, gap: 3 },
  factSep: { width: StyleSheet.hairlineWidth },
  receipt: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 },
  actions: { flexDirection: "row", gap: 10, marginTop: 16 },
  gradeRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  criterion: { padding: 12, borderRadius: radius.md, gap: 4 },
  planRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, minHeight: 52 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingBottom: 14 },
  notes: { minHeight: 90, borderRadius: radius.md, padding: 12, textAlignVertical: "top" },
});
