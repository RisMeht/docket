import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import { GlassButton } from "../../components/glass-button";
import { Section } from "../../components/section";
import { ListRow } from "../../components/list-row";
import { useStore, isDone } from "../../lib/store";
import { api } from "../../lib/api";
import { dueLabel } from "../../lib/dates";
import { parseInstructions } from "../../lib/html";
import { canTurnIn } from "../../lib/submit";
import { SubmissionFeedback } from "../../components/submission-feedback";
import { type, useTheme } from "../../lib/theme";

const stamp = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function AssignmentSheet() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { assignments, setAssignmentDone } = useStore();
  const a = assignments.find((x) => x.id === id);
  const [html, setHtml] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    api<{ description: string | null }>(`/api/assignments/${id}`)
      .then((d) => live && setHtml(d.description))
      .catch(() => live && setHtml(null));
    return () => {
      live = false;
    };
  }, [id]);

  const doc = useMemo(() => parseInstructions(html), [html]);

  if (!a) {
    return (
      <View style={styles.center}>
        <Text style={[type.body, { color: t.secondary }]}>{"This assignment isn't in Docket anymore."}</Text>
      </View>
    );
  }

  const done = isDone(a);
  const submitted = a.submissionStatus === "submitted" || a.submissionStatus === "graded" || a.submissionStatus === "pending_review";
  const late = (a.status === "missing" || a.status === "overdue") && !done;
  const turnIn = canTurnIn(a.submissionTypes);
  const graded = a.score != null || !!a.grade;
  const facts = graded ? null : a.pointsPossible != null ? `${a.pointsPossible} points` : null;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.classLine}>
        <View style={[styles.dot, { backgroundColor: a.course.color }]} />
        <Text numberOfLines={1} style={[type.subhead, { color: t.secondary, fontWeight: "600" }]}>
          {a.course.name}
        </Text>
      </View>
      <Text style={[type.title2, { color: t.label, marginTop: 6 }]}>{a.name}</Text>
      <Text style={[type.callout, { color: late ? t.red : t.secondary, marginTop: 6 }]}>
        {dueLabel(a.dueAt)}
        {late ? (a.status === "missing" ? " · Missing" : " · Late") : ""}
      </Text>
      {facts ? <Text style={[type.callout, { color: t.secondary, marginTop: 2 }]}>{facts}</Text> : null}
      {graded ? (
        <View style={[styles.grade, { backgroundColor: t.accentSoft }]}>
          <Text style={[styles.gradeValue, { color: t.accent }]}>
            {a.score != null ? `${Math.round(a.score * 100) / 100}` : a.grade}
            {a.score != null && a.pointsPossible ? <Text style={[type.title3, { color: t.accent, fontWeight: "600" }]}> / {a.pointsPossible}</Text> : null}
          </Text>
          <Text style={[type.subhead, { color: t.accent, fontWeight: "600" }]}>
            {a.score != null && a.pointsPossible ? `${Math.round((a.score / a.pointsPossible) * 100)}%` : "Graded"}
          </Text>
        </View>
      ) : null}
      {submitted && a.submittedAt ? (
        <Text style={[type.callout, { color: t.green, marginTop: 2, fontWeight: "600" }]}>Turned in {stamp.format(new Date(a.submittedAt))}</Text>
      ) : null}

      <View style={styles.actions}>
        {turnIn ? (
          <GlassButton
            prominent
            symbol="arrow.up.doc"
            title={submitted ? "Resubmit" : "Turn in"}
            onPress={() => router.push({ pathname: "/turn-in/[id]", params: { id: a.id } })}
            style={{ flex: 1 }}
          />
        ) : null}
        <GlassButton
          prominent={!turnIn && !done}
          symbol={done ? "arrow.uturn.backward" : "checkmark"}
          title={done ? "Not done" : "Mark done"}
          onPress={() => {
            Haptics.notificationAsync(done ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success);
            setAssignmentDone(a.id, !done).catch((e: Error) => Alert.alert("Couldn't update", e.message));
          }}
          style={{ flex: 1 }}
        />
      </View>

      <Text style={[type.headline, { color: t.label, marginTop: 28 }]}>Instructions</Text>
      {html === undefined ? (
        <ActivityIndicator style={{ marginTop: 16, alignSelf: "flex-start" }} />
      ) : doc.blocks.length === 0 ? (
        <Text style={[type.body, { color: t.secondary, marginTop: 8 }]}>{"Your teacher didn't add instructions."}</Text>
      ) : (
        <View style={{ gap: 10, marginTop: 10 }}>
          {doc.blocks.map((b, i) =>
            b.kind === "h" ? (
              <Text key={i} style={[type.headline, { color: t.label, marginTop: 6 }]}>
                {b.text}
              </Text>
            ) : b.kind === "li" ? (
              <View key={i} style={styles.li}>
                <Text style={[type.body, { color: t.secondary }]}>•</Text>
                <Text selectable style={[type.body, { color: t.label, flex: 1, lineHeight: 24 }]}>
                  {b.text}
                </Text>
              </View>
            ) : (
              <Text key={i} selectable style={[type.body, { color: t.label, lineHeight: 24 }]}>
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
            <ListRow key={l.url} symbol="link" tile="#8E8E93" label={l.label} accessory="external" onPress={() => WebBrowser.openBrowserAsync(l.url)} />
          ))}
        </Section>
        <Section>
          {a.htmlUrl ? (
            <ListRow symbol="safari.fill" tile="#E66000" label="Open in Canvas" accessory="external" onPress={() => WebBrowser.openBrowserAsync(a.htmlUrl!)} />
          ) : null}
        </Section>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 48 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  classLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  actions: { flexDirection: "row", gap: 10, marginTop: 20 },
  li: { flexDirection: "row", gap: 10, paddingLeft: 4 },
  grade: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 14, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18, borderCurve: "continuous" },
  gradeValue: { fontSize: 28, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
