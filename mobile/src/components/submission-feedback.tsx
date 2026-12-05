import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  LinearTransition,
} from "react-native-reanimated";
import { DateTime } from "luxon";
import * as Haptics from "expo-haptics";
import { Icon } from "./icon";
import { RichText, openLink } from "./rich-text";
import { openCanvasFile, openTeacherLink } from "../lib/links";
import { api } from "../lib/api";
import { radius, type, useTheme } from "../lib/theme";

export interface Attempt {
  attempt: number | null;
  submittedAt: string | null;
  type: string | null;
  late: boolean;
  media?: { url: string; kind: "audio" | "video"; name: string } | null;
  body: string | null;
  url: string | null;
  files: {
    id: number;
    name: string;
    url: string;
    size: number | null;
    contentType: string | null;
  }[];
}
interface Comment {
  id: number;
  author: string;
  mine: boolean;
  body: string;
  createdAt: string;
  sending?: boolean;
}
export interface SubmissionData {
  attempts: Attempt[];
  comments: Comment[];
}

const PHRASE: Record<string, string> = {
  online_upload: "a file upload",
  online_text_entry: "a text answer",
  online_url: "a link",
  media_recording: "a recording",
  online_quiz: "a quiz",
  discussion_topic: "a discussion post",
  student_annotation: "an annotation",
  external_tool: "an external tool",
};

function ago(iso: string) {
  const d = DateTime.fromISO(iso);
  return DateTime.now().diff(d, "seconds").seconds < 60
    ? "just now"
    : (d.toRelative() ?? "");
}

function bytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** This assignment's submission and comment thread, live from Canvas. */
export function useSubmission(assignmentId: string) {
  const [data, setData] = useState<SubmissionData | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    api<SubmissionData>(`/api/assignments/${assignmentId}/submissions`)
      .then((d) => {
        setData({ attempts: d.attempts ?? [], comments: d.comments ?? [] });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [assignmentId]);
  useEffect(load, [load]);
  return { data, setData, failed, reload: load };
}

/** What the student turned in on Canvas, every attempt, newest first (the
 * website's SubmissionHistory). */
export function SubmissionHistory({ attempts }: { attempts: Attempt[] }) {
  const t = useTheme();
  const [showEarlier, setShowEarlier] = useState(false);
  if (!attempts.length) return null;
  const [latest, ...earlier] = attempts;
  return (
    <Animated.View
      entering={FadeIn.duration(220)}
      style={[
        styles.panel,
        { backgroundColor: t.card, borderColor: t.separator },
      ]}
    >
      <T2>Your submission</T2>
      <AttemptView attempt={latest} />
      {earlier.length ? (
        <>
          <Pressable
            onPress={() => setShowEarlier((v) => !v)}
            hitSlop={8}
            style={styles.earlier}
            accessibilityRole="button"
          >
            <Text
              style={[type.footnote, { color: t.accent, fontWeight: "600" }]}
            >{`${showEarlier ? "Hide" : "Show"} ${earlier.length === 1 ? "1 earlier attempt" : `${earlier.length} earlier attempts`}`}</Text>
            <Icon
              name={showEarlier ? "chevron.up" : "chevron.down"}
              size={11}
              weight="semibold"
              tintColor={t.accent}
            />
          </Pressable>
          {showEarlier ? (
            <Animated.View
              entering={FadeInDown.duration(220)}
              style={{ gap: 16 }}
            >
              {earlier.map((a, i) => (
                <AttemptView key={`${a.attempt}-${i}`} attempt={a} />
              ))}
            </Animated.View>
          ) : null}
        </>
      ) : null}
    </Animated.View>
  );
}

function AttemptView({ attempt }: { attempt: Attempt }) {
  const t = useTheme();
  const when = attempt.submittedAt
    ? DateTime.fromISO(attempt.submittedAt).toFormat("LLL d, h:mm a")
    : null;
  const hasText = attempt.type === "online_text_entry" && !!attempt.body;
  const hasUrl = attempt.type === "online_url" && !!attempt.url;
  return (
    <View style={{ gap: 8 }}>
      <Text style={[type.caption, { color: t.tertiary }]}>
        {attempt.attempt ? `Attempt ${attempt.attempt}` : "Submitted"}
        {when ? ` · ${when}` : ""}
        {attempt.late ? (
          <Text style={{ color: t.orange, fontWeight: "600" }}> · late</Text>
        ) : null}
      </Text>
      {attempt.media ? (
        <Pressable
          onPress={() => openLink(attempt.media!.url)}
          style={[
            styles.file,
            { borderColor: t.separator, backgroundColor: t.platter },
          ]}
          accessibilityRole="link"
        >
          <Icon
            name={
              attempt.media.kind === "audio"
                ? "waveform"
                : "play.rectangle.fill"
            }
            size={18}
            tintColor={t.accent}
          />
          <Text
            numberOfLines={1}
            style={[
              type.subhead,
              { color: t.label, flex: 1, fontWeight: "500" },
            ]}
          >
            {attempt.media.name}
          </Text>
          <Icon name="arrow.up.right" size={12} tintColor={t.tertiary} />
        </Pressable>
      ) : null}
      {attempt.files.map((f) => (
        <Pressable
          key={f.id}
          onPress={() =>
            openCanvasFile(String(f.id)).then((r) => r ?? openLink(f.url))
          }
          style={[
            styles.file,
            { borderColor: t.separator, backgroundColor: t.platter },
          ]}
          accessibilityRole="link"
        >
          <Icon name="paperclip" size={16} tintColor={t.accent} />
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={[type.subhead, { color: t.label, fontWeight: "500" }]}
            >
              {f.name}
            </Text>
            {f.size != null ? (
              <Text style={[type.caption, type.num, { color: t.tertiary }]}>
                {bytes(f.size)}
              </Text>
            ) : null}
          </View>
          <Icon name="arrow.up.right" size={12} tintColor={t.tertiary} />
        </Pressable>
      ))}
      {hasText ? (
        <View
          style={[
            styles.textBox,
            { borderColor: t.separator, backgroundColor: t.platter },
          ]}
        >
          <RichText html={attempt.body!} size={14} onLink={openTeacherLink} />
        </View>
      ) : null}
      {hasUrl ? (
        <Pressable
          onPress={() => openLink(attempt.url!)}
          style={[
            styles.file,
            { borderColor: t.separator, backgroundColor: t.platter },
          ]}
          accessibilityRole="link"
        >
          <Icon name="link" size={15} tintColor={t.accent} />
          <Text
            numberOfLines={1}
            style={[
              type.subhead,
              { color: t.accent, flex: 1, fontWeight: "500" },
            ]}
          >
            {attempt.url}
          </Text>
        </Pressable>
      ) : null}
      {!attempt.media && !attempt.files.length && !hasText && !hasUrl ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Icon name="doc.text" size={15} tintColor={t.tertiary} />
          <Text style={[type.footnote, { color: t.secondary }]}>
            {attempt.type
              ? `Turned in as ${PHRASE[attempt.type] ?? `a ${attempt.type.replace(/_/g, " ")}`} on Canvas`
              : "Turned in on Canvas"}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const URL_SPLIT = /(https?:\/\/[^\s<>"')]+)/g;
function Linked({ text, color }: { text: string; color: string }) {
  const t = useTheme();
  return (
    <Text selectable style={[type.subhead, { color, lineHeight: 21 }]}>
      {text.split(URL_SPLIT).map((part, i) => {
        if (i % 2 === 0) return part;
        let label = part;
        try {
          const u = new URL(part);
          label =
            u.host.replace(/^www\./, "") +
            (u.pathname.length > 1
              ? u.pathname.slice(0, 18) + (u.pathname.length > 18 ? "…" : "")
              : "");
        } catch {}
        return (
          <Text
            key={i}
            onPress={() => openTeacherLink(part)}
            style={{
              color: t.accent,
              fontWeight: "600",
              textDecorationLine: "underline",
            }}
          >
            {label}
          </Text>
        );
      })}
    </Text>
  );
}

/** The Canvas comment thread on this assignment (the website's
 * AssignmentComments): feedback from the teacher, your replies, delete your
 * own, and a box to write one. Shown turned in or not. */
export function AssignmentComments({
  assignmentId,
  data,
  setData,
  reload,
}: {
  assignmentId: string;
  data: SubmissionData | null;
  setData: (d: SubmissionData) => void;
  reload: () => void;
}) {
  const t = useTheme();
  const [text, setText] = useState("");
  const items = data?.comments ?? [];

  const send = async () => {
    const body = text.trim();
    if (!body || !data) return;
    setText("");
    const temp: Comment = {
      id: -Date.now(),
      author: "You",
      mine: true,
      body,
      createdAt: new Date().toISOString(),
      sending: true,
    };
    setData({ ...data, comments: [...data.comments, temp] });
    try {
      await api(`/api/assignments/${assignmentId}/submissions`, {
        method: "POST",
        json: { text: body },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      reload();
    } catch (e) {
      setData(data);
      setText(body);
      Alert.alert(
        "Couldn't send that comment",
        e instanceof Error ? e.message : "Try again.",
      );
    }
  };

  const remove = (id: number) =>
    Alert.alert(
      "Delete your comment?",
      "Your teacher won't see it on Canvas anymore.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api(
                `/api/assignments/${assignmentId}/submissions?commentId=${id}`,
                { method: "DELETE" },
              );
              if (data)
                setData({
                  ...data,
                  comments: data.comments.filter((c) => c.id !== id),
                });
            } catch (e) {
              Alert.alert(
                "Couldn't delete that comment",
                e instanceof Error ? e.message : "Try again.",
              );
            }
          },
        },
      ],
    );

  return (
    <View style={{ gap: 12 }}>
      <Text style={[type.headline, { color: t.label }]}>
        Comments
        {items.length ? (
          <Text
            style={{ color: t.tertiary, fontWeight: "400" }}
          >{` · ${items.length}`}</Text>
        ) : null}
      </Text>
      {items.map((c) => (
        <Animated.View
          key={c.id}
          entering={FadeInDown.duration(220)}
          layout={LinearTransition}
          style={[
            styles.bubble,
            {
              alignSelf: c.mine ? "flex-end" : "flex-start",
              backgroundColor: c.mine ? `${t.accent}2E` : t.platter,
              opacity: c.sending ? 0.6 : 1,
            },
          ]}
        >
          <View style={styles.bubbleTop}>
            <Text style={[type.caption, { color: t.tertiary }]}>
              <Text style={{ color: t.secondary, fontWeight: "600" }}>
                {c.mine ? "You" : c.author}
              </Text>
              {` · ${c.sending ? "Sending…" : ago(c.createdAt)}`}
            </Text>
            {c.mine && !c.sending ? (
              <Pressable
                onPress={() => remove(c.id)}
                hitSlop={10}
                accessibilityLabel="Delete your comment"
              >
                <Icon name="trash" size={12} tintColor={t.tertiary} />
              </Pressable>
            ) : null}
          </View>
          <Linked text={c.body} color={t.label} />
        </Animated.View>
      ))}
      <View style={[styles.composer, { backgroundColor: t.fill }]}>
        <Icon name="text.bubble" size={16} tintColor={t.tertiary} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={
            items.length
              ? "Reply to your teacher…"
              : "Comment to your teacher on Canvas…"
          }
          placeholderTextColor={t.tertiary}
          multiline
          editable={!!data}
          style={[type.subhead, styles.input, { color: t.label }]}
        />
        {text.trim() ? (
          <Pressable
            onPress={send}
            accessibilityLabel="Send comment"
            hitSlop={8}
          >
            <Icon name="arrow.up.circle.fill" size={28} tintColor={t.accent} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function T2({ children }: { children: string }) {
  const t = useTheme();
  return <Text style={[type.headline, { color: t.label }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: radius.xl,
    borderCurve: "continuous",
    padding: 18,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  earlier: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
  },
  file: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textBox: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    maxHeight: 260,
    overflow: "hidden",
  },
  bubble: {
    maxWidth: "85%",
    borderRadius: 16,
    borderCurve: "continuous",
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 2,
  },
  bubbleTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    borderRadius: 14,
    borderCurve: "continuous",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    minHeight: 22,
    maxHeight: 140,
    paddingTop: 0,
    paddingBottom: 2,
  },
});
