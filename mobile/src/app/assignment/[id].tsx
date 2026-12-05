import { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import { GlassButton } from "../../components/glass-button";
import { Section } from "../../components/section";
import { ListRow } from "../../components/list-row";
import { useStore, isDone } from "../../lib/store";
import { api } from "../../lib/api";
import { dayDiff, dayLabel, formatTime } from "../../lib/dates";
import { Icon } from "../../components/icon";
import { parseInstructions } from "../../lib/html";
import { canTurnIn } from "../../lib/submit";
import { SubmissionFeedback } from "../../components/submission-feedback";
import { type, useTheme } from "../../lib/theme";

const stamp = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** The course colour, faint, for chips. */
function soft(hex: string, alpha = 0.16) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return "rgba(128,128,128,0.16)";
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** How Canvas takes this work, in a word or two. */
function howToTurnIn(types: string[]): { short: string; sub?: string } {
  const has = (x: string) => types.includes(x);
  if (has("online_upload"))
    return {
      short: "File",
      sub:
        has("online_text_entry") || has("online_url")
          ? "or text, link"
          : "upload",
    };
  if (has("online_text_entry"))
    return { short: "Text", sub: has("online_url") ? "or link" : "entry" };
  if (has("online_url")) return { short: "Link", sub: "website" };
  if (has("online_quiz")) return { short: "Quiz", sub: "in Canvas" };
  if (has("discussion_topic")) return { short: "Post", sub: "discussion" };
  if (has("external_tool")) return { short: "Canvas", sub: "outside tool" };
  if (has("on_paper")) return { short: "Paper", sub: "in class" };
  return { short: "Nothing", sub: "to submit" };
}

function Fact({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}) {
  const t = useTheme();
  return (
    <View
      style={styles.fact}
      accessible
      accessibilityLabel={`${label}: ${value} ${sub ?? ""}`}
    >
      <Text style={[type.caption, { color: t.secondary, fontWeight: "600" }]}>
        {label.toUpperCase()}
      </Text>
      <Text
        numberOfLines={1}
        style={[type.headline, { color: tone ?? t.label }]}
      >
        {value}
      </Text>
      {sub ? (
        <Text
          numberOfLines={1}
          style={[type.footnote, { color: tone ?? t.secondary }]}
        >
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

export default function AssignmentSheet() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { assignments, setAssignmentDone } = useStore();
  const a = assignments.find((x) => x.id === id);
  // undefined while loading, false when it couldn't load.
  const [html, setHtml] = useState<string | null | false | undefined>(
    undefined,
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    api<{ description: string | null }>(`/api/assignments/${id}`)
      .then((d) => live && setHtml(d.description))
      .catch(() => live && setHtml(false));
    return () => {
      live = false;
    };
  }, [id, attempt]);

  const doc = useMemo(() => parseInstructions(html || null), [html]);

  if (!a) {
    return (
      <View style={styles.center}>
        <Text style={[type.body, { color: t.secondary }]}>
          {"This assignment isn't in Docket anymore."}
        </Text>
      </View>
    );
  }

  const done = isDone(a);
  const submitted =
    a.submissionStatus === "submitted" ||
    a.submissionStatus === "graded" ||
    a.submissionStatus === "pending_review";
  const late = (a.status === "missing" || a.status === "overdue") && !done;
  const turnIn = canTurnIn(a.submissionTypes);
  const graded = a.score != null || !!a.grade;

  const status = graded
    ? { label: "Graded", color: t.accent }
    : submitted
      ? { label: "Turned in", color: t.green }
      : done
        ? { label: "Done", color: t.green }
        : late
          ? { label: a.status === "missing" ? "Missing" : "Late", color: t.red }
          : a.dueAt && dayDiff(a.dueAt) === 0
            ? { label: "Due today", color: t.gold }
            : null;
  const how = howToTurnIn(a.submissionTypes);
  const pct =
    a.score != null && a.pointsPossible
      ? Math.round((a.score / a.pointsPossible) * 100)
      : null;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.chips}>
        <View style={[styles.chip, { backgroundColor: soft(a.course.color) }]}>
          <View style={[styles.dot, { backgroundColor: a.course.color }]} />
          <Text numberOfLines={1} style={[styles.chipText, { color: t.label }]}>
            {a.course.name}
          </Text>
        </View>
        {status ? (
          <View style={[styles.chip, { backgroundColor: soft(status.color) }]}>
            <Text style={[styles.chipText, { color: status.color }]}>
              {status.label}
            </Text>
          </View>
        ) : null}
      </View>
      <Text selectable style={[styles.title, { color: t.label }]}>
        {a.name}
      </Text>

      <View style={[styles.facts, { backgroundColor: t.fill }]}>
        <Fact
          label="Due"
          value={a.dueAt ? dayLabel(a.dueAt) : "No date"}
          sub={a.dueAt ? formatTime(a.dueAt) : undefined}
          tone={late ? t.red : undefined}
        />
        <View style={[styles.factSep, { backgroundColor: t.separator }]} />
        <Fact
          label="Points"
          value={a.pointsPossible != null ? String(a.pointsPossible) : "None"}
          sub={a.pointsPossible != null ? "possible" : undefined}
        />
        <View style={[styles.factSep, { backgroundColor: t.separator }]} />
        <Fact label="Turn in" value={how.short} sub={how.sub} />
      </View>

      {graded ? (
        <View style={[styles.grade, { backgroundColor: t.accentSoft }]}>
          <View>
            <Text
              style={[type.footnote, { color: t.accent, fontWeight: "700" }]}
            >
              YOUR GRADE
            </Text>
            <Text style={[styles.gradeValue, { color: t.accent }]}>
              {a.score != null ? `${Math.round(a.score * 100) / 100}` : a.grade}
              {a.score != null && a.pointsPossible ? (
                <Text
                  style={[type.title3, { color: t.accent, fontWeight: "600" }]}
                >
                  {" "}
                  / {a.pointsPossible}
                </Text>
              ) : null}
            </Text>
          </View>
          {pct != null ? (
            <Text style={[styles.pct, { color: t.accent }]}>{pct}%</Text>
          ) : null}
        </View>
      ) : null}
      {submitted && a.submittedAt ? (
        <View style={styles.turnedIn}>
          <Icon name="checkmark.circle.fill" size={16} tintColor={t.green} />
          <Text style={[type.subhead, { color: t.green, fontWeight: "600" }]}>
            Turned in {stamp.format(new Date(a.submittedAt))}
          </Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        {turnIn ? (
          <GlassButton
            prominent
            symbol="arrow.up.doc"
            title={submitted ? "Resubmit" : "Turn in"}
            onPress={() =>
              router.push({ pathname: "/turn-in/[id]", params: { id: a.id } })
            }
            style={{ flex: 1 }}
          />
        ) : null}
        {submitted || graded ? null : (
          <GlassButton
            prominent={!turnIn && !done}
            symbol={done ? "arrow.uturn.backward" : "checkmark"}
            title={done ? "Not done" : "Mark done"}
            onPress={() => {
              Haptics.notificationAsync(
                done
                  ? Haptics.NotificationFeedbackType.Warning
                  : Haptics.NotificationFeedbackType.Success,
              );
              setAssignmentDone(a.id, !done).catch((e: Error) =>
                Alert.alert("Couldn't update", e.message),
              );
            }}
            style={{ flex: 1 }}
          />
        )}
      </View>

      <Text
        style={[
          type.title3,
          { color: t.label, marginTop: 30, fontWeight: "700" },
        ]}
      >
        Instructions
      </Text>
      {html === undefined ? (
        <View
          style={{ gap: 10, marginTop: 12 }}
          accessibilityLabel="Loading instructions"
        >
          {[1, 0.92, 0.6].map((w, i) => (
            <View
              key={i}
              style={[
                styles.skeleton,
                { width: `${w * 100}%`, backgroundColor: t.fill },
              ]}
            />
          ))}
        </View>
      ) : html === false ? (
        <Text style={[type.body, { color: t.secondary, marginTop: 8 }]}>
          {"Couldn't load the instructions. "}
          <Text
            style={{ color: t.accent, fontWeight: "600" }}
            onPress={() => {
              setHtml(undefined);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Text>
        </Text>
      ) : doc.blocks.length === 0 ? (
        <Text style={[type.body, { color: t.secondary, marginTop: 8 }]}>
          {"Your teacher didn't add instructions."}
        </Text>
      ) : (
        <View style={{ gap: 10, marginTop: 10 }}>
          {doc.blocks.map((b, i) =>
            b.kind === "h" ? (
              <Text
                key={i}
                style={[type.headline, { color: t.label, marginTop: 6 }]}
              >
                {b.text}
              </Text>
            ) : b.kind === "li" ? (
              <View key={i} style={styles.li}>
                <Text style={[type.body, { color: t.secondary }]}>•</Text>
                <Text
                  selectable
                  style={[
                    type.body,
                    { color: t.label, flex: 1, lineHeight: 24 },
                  ]}
                >
                  {b.text}
                </Text>
              </View>
            ) : (
              <Text
                key={i}
                selectable
                style={[type.body, { color: t.label, lineHeight: 24 }]}
              >
                {b.text}
              </Text>
            ),
          )}
        </View>
      )}

      {submitted || graded ? <SubmissionFeedback assignmentId={a.id} /> : null}

      <View style={{ marginHorizontal: -16 }}>
        <Section title={doc.links.length ? "Links and files" : undefined}>
          {doc.links.map((l) => (
            <ListRow
              key={l.url}
              symbol="link"
              tile="#8E8E93"
              label={l.label}
              accessory="external"
              onPress={() => WebBrowser.openBrowserAsync(l.url)}
            />
          ))}
        </Section>
        <Section>
          {a.htmlUrl ? (
            <ListRow
              symbol="safari.fill"
              tile="#E66000"
              label="Open in Canvas"
              accessory="external"
              onPress={() => WebBrowser.openBrowserAsync(a.htmlUrl!)}
            />
          ) : null}
        </Section>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 30, paddingBottom: 48 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  chips: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 14,
    maxWidth: "100%",
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: -0.08,
    flexShrink: 1,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: {
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.5,
    lineHeight: 31,
    marginTop: 12,
  },
  facts: {
    flexDirection: "row",
    marginTop: 18,
    borderRadius: 18,
    borderCurve: "continuous",
    paddingVertical: 12,
  },
  fact: { flex: 1, paddingHorizontal: 14, gap: 1 },
  factSep: { width: StyleSheet.hairlineWidth, marginVertical: 4 },
  turnedIn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
  },
  pct: { fontSize: 22, fontWeight: "700", fontVariant: ["tabular-nums"] },
  skeleton: { height: 14, borderRadius: 7 },
  actions: { flexDirection: "row", gap: 10, marginTop: 20 },
  li: { flexDirection: "row", gap: 10, paddingLeft: 4 },
  grade: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    borderCurve: "continuous",
  },
  gradeValue: {
    fontSize: 28,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
