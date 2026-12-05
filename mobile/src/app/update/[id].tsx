import { useCallback, useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../components/wallpaper";
import { Icon } from "../../components/icon";
import { Card, EmptyScreen, EmptyState, Glass, GlassButton, Skeleton, T } from "../../components/ui";
import { RichText, openLink } from "../../components/rich-text";
import { api } from "../../lib/api";
import { useInbox } from "../../lib/inbox";
import { shortStamp } from "../../lib/dates";
import { inkOn, type, useTheme } from "../../lib/theme";

type Entry = { id: string; author: string; avatar: string | null; message: string; createdAt: string; mine: boolean; replies: Entry[] };
type View_ = { entries: Entry[]; canReply: boolean; mustPostFirst: boolean; needsToken?: boolean };
const stamp = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/**
 * A class announcement or discussion, as the website shows it: the post in
 * full (links tappable, files listed), then the replies, threaded, with a
 * box to add your own or answer someone.
 */
export default function UpdateScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { topics, load } = useInbox();
  const topic = topics.find((x) => x.id === id);
  const [view, setView] = useState<View_ | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<Entry | null>(null);
  const [sending, setSending] = useState(false);

  const fetchView = useCallback(() => {
    api<View_>(`/api/discussions/${id}`)
      .then((v) => {
        setView(v);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [id]);

  useEffect(() => {
    if (!topic) load(true).catch(() => {});
  }, [topic, load]);
  useEffect(fetchView, [fetchView]);

  if (!topic) return <Backdrop><EmptyScreen symbol="megaphone" title="Update not found" body="It may have been removed in Canvas." /></Backdrop>;

  const send = async () => {
    const message = draft.trim();
    if (!message) return;
    setSending(true);
    try {
      await api(`/api/discussions/${id}`, { method: "POST", json: { message: message.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>"), ...(replyTo ? { parentId: replyTo.id } : {}) } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDraft("");
      setReplyTo(null);
      fetchView();
    } catch (e) {
      Alert.alert("Not posted", e instanceof Error ? e.message : "Try again in a moment.");
    } finally {
      setSending(false);
    }
  };

  const color = topic.course?.color ?? t.accent;
  const count = (es: Entry[]): number => es.reduce((n, e) => n + 1 + count(e.replies), 0);

  return (
    <Backdrop>
      <Stack.Screen options={{ title: topic.isAnnouncement ? "Announcement" : "Discussion" }} />
      {topic.htmlUrl ? (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button icon="safari" accessibilityLabel="Open in Canvas" onPress={() => openLink(topic.htmlUrl!)} />
        </Stack.Toolbar>
      ) : null}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} keyboardDismissMode="interactive">
          <View style={styles.classLine}>
            <View style={[styles.badge, { backgroundColor: color }]}>
              <Icon name={topic.isAnnouncement ? "megaphone.fill" : "bubble.left.and.bubble.right.fill"} size={13} tintColor={inkOn(color)} />
            </View>
            <T v="subhead" c="secondary" style={{ fontWeight: "600", flex: 1 }} numberOfLines={1}>
              {topic.course?.name}
            </T>
          </View>
          <T v="title2" style={{ marginTop: 10 }} selectable>
            {topic.title}
          </T>
          <T v="footnote" c="secondary" style={{ marginTop: 4 }}>
            {[topic.authorName, topic.postedAt ? stamp.format(new Date(topic.postedAt)) : null].filter(Boolean).join("  ·  ")}
          </T>
          <Card style={{ marginTop: 16 }}>
            {topic.message ? <RichText html={topic.message} base={topic.htmlUrl} /> : <T v="body" c="secondary">No message.</T>}
          </Card>

          <T v="headline" style={{ marginTop: 26, marginBottom: 10, marginHorizontal: 4 }}>
            {view && view.entries.length ? `Replies (${count(view.entries)})` : "Replies"}
          </T>
          {failed ? (
            <Card>
              <T v="subhead" c="secondary">Couldn’t load replies.</T>
              <GlassButton small title="Try again" onPress={fetchView} style={{ marginTop: 10, alignSelf: "flex-start" }} />
            </Card>
          ) : !view ? (
            <Card style={{ gap: 10 }}>
              <Skeleton width="40%" />
              <Skeleton width="90%" height={12} />
              <Skeleton width="70%" height={12} />
            </Card>
          ) : view.needsToken ? (
            <Card>
              <T v="subhead" c="secondary">Replies need a Canvas token connection. Add one in You, then Canvas.</T>
            </Card>
          ) : view.mustPostFirst ? (
            <Card>
              <T v="subhead" c="secondary">Your teacher asks you to post before you can see what others wrote.</T>
            </Card>
          ) : view.entries.length === 0 ? (
            <T v="subhead" c="tertiary" style={{ marginHorizontal: 4 }}>
              {view.canReply ? "No replies yet. Start the conversation." : "No replies."}
            </T>
          ) : (
            <View style={{ gap: 10 }}>
              {view.entries.map((e) => (
                <EntryCard key={e.id} e={e} depth={0} onReply={view.canReply ? setReplyTo : undefined} />
              ))}
            </View>
          )}
        </ScrollView>
        {view?.canReply ? (
          <Glass r={0} kind="chrome" style={{ paddingTop: 8, paddingBottom: Math.max(insets.bottom, 10) }}>
            {replyTo ? (
              <View style={styles.replying}>
                <T v="caption" c="secondary" numberOfLines={1} style={{ flex: 1 }}>{`Replying to ${replyTo.author}`}</T>
                <Pressable onPress={() => setReplyTo(null)} hitSlop={10} accessibilityLabel="Cancel reply">
                  <Icon name="xmark.circle.fill" size={16} tintColor={t.tertiary} />
                </Pressable>
              </View>
            ) : null}
            <View style={styles.composer}>
              <TextInput value={draft} onChangeText={setDraft} placeholder={view.mustPostFirst ? "Write your post" : "Add a reply"} placeholderTextColor={t.tertiary} multiline style={[type.body, styles.input, { backgroundColor: t.fill, color: t.label }]} />
              <Pressable onPress={send} disabled={!draft.trim() || sending} accessibilityLabel="Post" hitSlop={6} style={{ opacity: !draft.trim() || sending ? 0.35 : 1 }}>
                <Icon name="arrow.up.circle.fill" size={34} tintColor={t.accent} />
              </Pressable>
            </View>
          </Glass>
        ) : null}
      </KeyboardAvoidingView>
    </Backdrop>
  );
}

function EntryCard({ e, depth, onReply }: { e: Entry; depth: number; onReply?: (e: Entry) => void }) {
  const t = useTheme();
  return (
    <View style={depth ? { marginLeft: 14, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: t.separator, marginTop: 10 } : undefined}>
      <Card pad={14} tint={e.mine ? t.accentSoft : undefined}>
        <View style={styles.entryHead}>
          <View style={[styles.avatar, { backgroundColor: e.mine ? t.accent : t.fillStrong }]}>
            <T v="caption" style={{ color: e.mine ? t.onAccent : t.label, fontWeight: "700" }}>
              {e.author.slice(0, 1).toUpperCase()}
            </T>
          </View>
          <T v="subhead" style={{ fontWeight: "700", flex: 1 }} numberOfLines={1}>
            {e.mine ? `${e.author} (you)` : e.author}
          </T>
          <T v="caption" c="tertiary">
            {shortStamp(e.createdAt)}
          </T>
        </View>
        {e.message ? (
          <View style={{ marginTop: 8 }}>
            <RichText html={e.message} size={15} />
          </View>
        ) : null}
        {onReply ? (
          <Pressable onPress={() => onReply(e)} hitSlop={8} style={styles.replyBtn} accessibilityRole="button" accessibilityLabel={`Reply to ${e.author}`}>
            <Icon name="arrowshape.turn.up.left" size={13} tintColor={t.accent} />
            <T v="footnote" c="accent" style={{ fontWeight: "600" }}>
              Reply
            </T>
          </Pressable>
        ) : null}
      </Card>
      {e.replies.map((r) => (
        <EntryCard key={r.id} e={r} depth={depth + 1} onReply={onReply} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40 },
  classLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  badge: { width: 24, height: 24, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  entryHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  avatar: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  replyBtn: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 10, alignSelf: "flex-start", minHeight: 28 },
  replying: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingBottom: 6 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12 },
  input: { flex: 1, minHeight: 40, maxHeight: 140, borderRadius: 20, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 9 },
});
