import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import { Icon } from "./icon";
import { Section } from "./section";
import { ListRow } from "./list-row";
import { api } from "../lib/api";
import { htmlToPlain } from "../lib/inbox";
import { shortStamp } from "../lib/dates";
import { type, useTheme } from "../lib/theme";

interface Attempt {
  attempt: number | null;
  submittedAt: string | null;
  type: string | null;
  late: boolean;
  body: string | null;
  url: string | null;
  files: { id: number; name: string; url: string }[];
}
interface Comment {
  id: number;
  author: string;
  mine: boolean;
  body: string;
  createdAt: string;
}

/** What you turned in and your teacher's comments, read live from Canvas. */
export function SubmissionFeedback({ assignmentId }: { assignmentId: string }) {
  const t = useTheme();
  const [data, setData] = useState<{ attempts: Attempt[]; comments: Comment[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(() => {
    api<{ attempts: Attempt[]; comments: Comment[] }>(`/api/assignments/${assignmentId}/submissions`)
      .then((d) => setData(d))
      .catch(() => setFailed(true));
  }, [assignmentId]);

  useEffect(load, [load]);

  const send = async () => {
    const text = draft.trim();
    if (!text) return;
    setSending(true);
    try {
      await api(`/api/assignments/${assignmentId}/submissions`, { method: "POST", json: { text } });
      setDraft("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      load();
    } catch (e) {
      Alert.alert("Comment not sent", e instanceof Error ? e.message : "Try again.");
    } finally {
      setSending(false);
    }
  };

  if (failed) return null;
  if (!data) return <ActivityIndicator style={{ marginTop: 24, alignSelf: "flex-start" }} />;

  const latest = data.attempts[data.attempts.length - 1];

  return (
    <View style={{ marginHorizontal: -16 }}>
      {latest ? (
        <Section
          title="Your work"
          footer={latest.submittedAt ? `Attempt ${latest.attempt ?? data.attempts.length} · ${shortStamp(latest.submittedAt)}${latest.late ? " · Late" : ""}` : undefined}
        >
          {latest.files.map((f) => (
            <ListRow key={f.id} symbol="doc.fill" tile="#007AFF" label={f.name} accessory="external" onPress={() => WebBrowser.openBrowserAsync(f.url)} />
          ))}
          {latest.url ? <ListRow symbol="link" tile="#8E8E93" label={latest.url} accessory="external" onPress={() => WebBrowser.openBrowserAsync(latest.url!)} /> : null}
          {latest.body ? (
            <Text selectable style={[type.body, styles.body, { color: t.label }]}>
              {htmlToPlain(latest.body)}
            </Text>
          ) : null}
        </Section>
      ) : null}

      <View style={styles.wrap}>
        <Text style={[type.headline, { color: t.label, fontSize: 20, fontWeight: "700", marginLeft: 4, marginBottom: 8 }]}>Comments</Text>
        {data.comments.length === 0 ? (
          <Text style={[type.subhead, { color: t.secondary, marginLeft: 4 }]}>No comments yet. Ask your teacher a question here.</Text>
        ) : (
          data.comments.map((c) => (
            <View key={c.id} style={[styles.comment, c.mine ? styles.mine : styles.theirs]}>
              {!c.mine ? <Text style={[type.footnote, { color: t.secondary, marginLeft: 12, marginBottom: 3 }]}>{c.author}</Text> : null}
              <View style={[styles.bubble, { backgroundColor: c.mine ? t.accent : t.card }]}>
                <Text selectable style={[type.body, { color: c.mine ? t.onAccent : t.label }]}>
                  {c.body}
                </Text>
              </View>
              <Text style={[type.caption, { color: t.tertiary, marginTop: 3, marginHorizontal: 12, alignSelf: c.mine ? "flex-end" : "flex-start" }]}>
                {shortStamp(c.createdAt)}
              </Text>
            </View>
          ))
        )}
        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Comment to your teacher"
            placeholderTextColor={t.tertiary}
            multiline
            style={[type.body, styles.input, { backgroundColor: t.card, color: t.label }]}
          />
          <Pressable onPress={send} disabled={!draft.trim() || sending} accessibilityLabel="Send comment" hitSlop={6} style={{ opacity: !draft.trim() || sending ? 0.35 : 1 }}>
            <Icon name="arrow.up.circle.fill" size={34} tintColor={t.accent} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 22, marginHorizontal: 16 },
  body: { paddingHorizontal: 16, paddingVertical: 12 },
  comment: { marginTop: 10, maxWidth: "86%" },
  mine: { alignSelf: "flex-end" },
  theirs: { alignSelf: "flex-start" },
  bubble: { borderRadius: 20, borderCurve: "continuous", paddingHorizontal: 14, paddingVertical: 10 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 14 },
  input: { flex: 1, minHeight: 40, maxHeight: 140, borderRadius: 20, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 9 },
});
