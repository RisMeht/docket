import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Image } from "expo-image";
import { DateTime } from "luxon";
import * as Haptics from "expo-haptics";
import { Icon } from "./icon";
import { RichText, plainText } from "./rich-text";
import { Skeleton } from "./ui";
import { canvasWrite, useCanvas } from "../lib/canvas";
import { openTeacherLink } from "../lib/links";
import { mix, radius, type, useTheme } from "../lib/theme";

export type DiscussionContext = { kind: "courses" | "groups"; canvasId: string };
type Entry = { id: number; user_id?: number; message?: string | null; created_at: string; deleted?: boolean; rating_count?: number | null; replies?: Entry[] };
type View_ = { participants: { id: number; display_name: string; avatar_image_url?: string | null }[]; view: Entry[]; unread_entries?: number[]; entry_ratings?: Record<string, number> };

const toHtml = (text: string) =>
  text
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`)
    .join("");
const count = (list: Entry[]): number => list.reduce((n, e) => n + (e.deleted ? 0 : 1) + count(e.replies ?? []), 0);

function Composer({ placeholder, onSend, autoFocus, initial = "", action = "Post", onCancel }: { placeholder: string; onSend: (text: string) => Promise<boolean>; autoFocus?: boolean; initial?: string; action?: string; onCancel?: () => void }) {
  const t = useTheme();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    if (await onSend(text.trim())) setText("");
    setBusy(false);
  };
  const off = !text.trim() || busy || text.trim() === initial.trim();
  return (
    <View style={[styles.composer, { backgroundColor: t.fill }]}>
      <TextInput autoFocus={autoFocus} value={text} onChangeText={setText} placeholder={placeholder} placeholderTextColor={t.tertiary} multiline style={[type.subhead, styles.input, { color: t.label }]} />
      {onCancel ? (
        <Pressable onPress={onCancel} hitSlop={6} style={styles.cancel}>
          <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>Cancel</Text>
        </Pressable>
      ) : null}
      <Pressable onPress={send} disabled={off} style={[styles.send, { backgroundColor: t.accent, opacity: off ? 0.45 : 1 }]} accessibilityRole="button" accessibilityLabel={action}>
        {busy ? <ActivityIndicator size="small" color={t.onAccent} /> : <Icon name="paperplane.fill" size={13} tintColor={t.onAccent} />}
        <Text style={[type.footnote, { color: t.onAccent, fontWeight: "700" }]}>{action}</Text>
      </Pressable>
    </View>
  );
}

/**
 * A whole discussion, live from Canvas (the website's LiveThread): nested
 * replies, likes, replying to any entry, editing and deleting your own,
 * following the topic, and unread highlights.
 */
export function LiveThread({ context, topicId, isAnnouncement }: { context: DiscussionContext; topicId: string; isAnnouncement?: boolean }) {
  const t = useTheme();
  const base = `/${context.kind}/${context.canvasId}/discussion_topics/${topicId}`;
  const { data, status, error, loading, reload } = useCanvas<View_>(`${base}/view`);
  const { data: me } = useCanvas<{ id: number }>("/users/self/profile");
  const topic = useCanvas<{ subscribed?: boolean }>(base);
  const [following, setFollowing] = useState<boolean | null>(null);
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [edited, setEdited] = useState<Record<number, string>>({});
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const marked = useRef(false);
  const people = useMemo(() => new Map((data?.participants ?? []).map((p) => [p.id, p])), [data]);
  const unread = useMemo(() => new Set(data?.unread_entries ?? []), [data]);
  const total = data ? count(data.view) : 0;

  useEffect(() => {
    if (!data || marked.current || !data.unread_entries?.length) return;
    marked.current = true;
    const timer = setTimeout(() => void canvasWrite("PUT", `${base}/read_all`).catch(() => {}), 1500);
    return () => clearTimeout(timer);
  }, [data, base]);

  const post = async (text: string, parent?: number) => {
    try {
      await canvasWrite("POST", parent ? `${base}/entries/${parent}/replies` : `${base}/entries`, { message: toHtml(text) });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setReplyTo(null);
      reload();
      return true;
    } catch (e) {
      Alert.alert("Couldn't post that", e instanceof Error ? e.message : "Try again.");
      return false;
    }
  };
  const edit = async (e: Entry, text: string) => {
    try {
      const html = toHtml(text);
      await canvasWrite("PUT", `${base}/entries/${e.id}`, { message: html });
      setEdited((m) => ({ ...m, [e.id]: html }));
      setEditing(null);
      reload();
      return true;
    } catch (err) {
      Alert.alert("Couldn't save that", err instanceof Error ? err.message : "Try again.");
      return false;
    }
  };
  const isFollowing = following ?? !!topic.data?.subscribed;
  const follow = async () => {
    const now = !isFollowing;
    setFollowing(now);
    Haptics.selectionAsync();
    try {
      await canvasWrite(now ? "PUT" : "DELETE", `${base}/subscribed`);
    } catch (e) {
      setFollowing(!now);
      Alert.alert("Couldn't change that", e instanceof Error ? e.message : "Try again.");
    }
  };
  const like = async (e: Entry) => {
    const key = String(e.id);
    const now = !(key in liked ? liked[key] : !!data?.entry_ratings?.[key]);
    setLiked((l) => ({ ...l, [key]: now }));
    Haptics.selectionAsync();
    try {
      await canvasWrite("PUT", `${base}/entries/${e.id}/rating`, { rating: now ? 1 : 0 });
    } catch (err) {
      setLiked((l) => ({ ...l, [key]: !now }));
      Alert.alert("Couldn't like that", err instanceof Error ? err.message : "Try again.");
    }
  };
  const remove = (e: Entry) =>
    Alert.alert("Delete your post?", "Replies to it stay.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setRemoved((r) => new Set(r).add(e.id));
          try {
            await canvasWrite("DELETE", `${base}/entries/${e.id}`);
          } catch (err) {
            setRemoved((r) => {
              const n = new Set(r);
              n.delete(e.id);
              return n;
            });
            Alert.alert("Couldn't delete that", err instanceof Error ? err.message : "Try again.");
          }
        },
      },
    ]);

  const mustPostFirst = status === 403;

  const node = (e: Entry, depth: number): ReactNode => {
    const nested = depth > 0 ? [styles.nested, { borderLeftColor: t.separator }] : undefined;
    if (e.deleted || removed.has(e.id)) {
      const kids = (e.replies ?? []).filter((r) => !r.deleted);
      if (!kids.length) return null;
      return (
        <View key={e.id} style={nested}>
          <Text style={[type.caption, { color: t.tertiary, fontStyle: "italic", paddingBottom: 4 }]}>Deleted post</Text>
          <View style={{ gap: 8, paddingLeft: 8 }}>{kids.map((r) => node(r, depth + 1))}</View>
        </View>
      );
    }
    const who = e.user_id ? people.get(e.user_id) : undefined;
    const mine = me?.id != null && e.user_id === me.id;
    const key = String(e.id);
    const isLiked = key in liked ? liked[key] : !!data?.entry_ratings?.[key];
    const likes = (e.rating_count ?? 0) + (key in liked ? (liked[key] ? 1 : 0) - (data?.entry_ratings?.[key] ? 1 : 0) : 0);
    const name = mine ? "You" : (who?.display_name ?? "Someone");
    return (
      <Animated.View key={e.id} entering={FadeInDown.duration(200)} style={nested}>
        <View style={[styles.entry, { backgroundColor: t.card, borderColor: unread.has(e.id) ? mix(t.accent, "transparent", 0.5) : t.separator }]}>
          <View style={styles.entryTop}>
            {who?.avatar_image_url ? (
              <Image source={{ uri: who.avatar_image_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: mix(t.accent, "transparent", 0.18), alignItems: "center", justifyContent: "center" }]}>
                <Text style={{ color: t.accent, fontSize: 11, fontWeight: "700" }}>{(who?.display_name ?? "?").slice(0, 1)}</Text>
              </View>
            )}
            <Text numberOfLines={1} style={[type.footnote, { color: t.label, fontWeight: "600", flexShrink: 1 }]}>
              {name}
            </Text>
            {unread.has(e.id) ? <Text style={[styles.newPill, { color: t.accent, backgroundColor: mix(t.accent, "transparent", 0.16) }]}>New</Text> : null}
            <Text style={[type.caption, { color: t.tertiary, marginLeft: "auto" }]}>{DateTime.fromISO(e.created_at).toFormat("LLL d, h:mm a")}</Text>
          </View>
          {editing === e.id ? (
            <Composer autoFocus initial={plainText(edited[e.id] ?? e.message ?? "")} action="Save" placeholder="Your post" onSend={(x) => edit(e, x)} onCancel={() => setEditing(null)} />
          ) : (
            <RichText html={edited[e.id] ?? e.message ?? ""} size={15} onLink={openTeacherLink} />
          )}
          <View style={styles.actions}>
            <Pressable onPress={() => like(e)} hitSlop={6} style={styles.action} accessibilityRole="button" accessibilityState={{ selected: isLiked }}>
              <Icon name={isLiked ? "heart.fill" : "heart"} size={13} tintColor={isLiked ? t.red : t.secondary} />
              <Text style={[type.footnote, { color: isLiked ? t.red : t.secondary, fontWeight: "600" }]}>{likes > 0 ? String(likes) : "Like"}</Text>
            </Pressable>
            {depth < 4 ? (
              <Pressable onPress={() => setReplyTo(replyTo === e.id ? null : e.id)} hitSlop={6} style={styles.action} accessibilityRole="button">
                <Icon name="arrowshape.turn.up.left" size={13} tintColor={t.secondary} />
                <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>{replyTo === e.id ? "Cancel" : "Reply"}</Text>
              </Pressable>
            ) : null}
            {mine && editing !== e.id ? (
              <Pressable onPress={() => setEditing(e.id)} hitSlop={6} style={[styles.action, { marginLeft: "auto" }]} accessibilityRole="button">
                <Icon name="pencil" size={13} tintColor={t.tertiary} />
                <Text style={[type.footnote, { color: t.tertiary, fontWeight: "600" }]}>Edit</Text>
              </Pressable>
            ) : null}
            {mine ? (
              <Pressable onPress={() => remove(e)} hitSlop={6} style={styles.action} accessibilityRole="button">
                <Icon name="trash" size={13} tintColor={t.tertiary} />
                <Text style={[type.footnote, { color: t.tertiary, fontWeight: "600" }]}>Delete</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        {replyTo === e.id ? (
          <View style={{ marginTop: 8 }}>
            <Composer autoFocus placeholder={`Reply to ${mine ? "yourself" : (who?.display_name ?? "this post")}…`} onSend={(x) => post(x, e.id)} />
          </View>
        ) : null}
        {e.replies?.length ? <View style={{ marginTop: 8, gap: 8, paddingLeft: 8 }}>{e.replies.map((r) => node(r, depth + 1))}</View> : null}
      </Animated.View>
    );
  };

  return (
    <View style={[styles.wrap, { borderTopColor: t.separator }]}>
      <View style={styles.head}>
        <Text style={[type.headline, { color: t.label }]}>
          {isAnnouncement ? "Comments" : "Replies"}
          {total > 0 ? <Text style={{ color: t.tertiary, fontWeight: "400" }}>{`  ${total}`}</Text> : null}
        </Text>
        {topic.data ? (
          <Pressable onPress={follow} style={[styles.follow, isFollowing && { backgroundColor: mix(t.accent, "transparent", 0.16) }]} accessibilityRole="button" accessibilityState={{ selected: isFollowing }}>
            <Icon name={isFollowing ? "bell.fill" : "bell"} size={12} tintColor={isFollowing ? t.accent : t.secondary} />
            <Text style={[type.caption, { color: isFollowing ? t.accent : t.secondary, fontWeight: "700" }]}>{isFollowing ? "Following" : "Follow"}</Text>
          </Pressable>
        ) : null}
      </View>
      {loading ? (
        <View style={{ gap: 8 }}>
          <Skeleton width="70%" height={12} />
          <Skeleton width="50%" height={12} />
        </View>
      ) : error && !mustPostFirst ? (
        <Text style={[type.footnote, { color: t.tertiary }]}>{`Couldn't load the replies. ${error.message.includes("token") ? "Connect Canvas with a token in Settings." : "Try again in a moment."}`}</Text>
      ) : (
        <View style={{ gap: 12 }}>
          {mustPostFirst ? <Text style={[type.footnote, styles.notice, { color: t.accent, backgroundColor: mix(t.accent, "transparent", 0.14) }]}>{"Your teacher asks you to post first. Everyone else's replies show up after you do."}</Text> : null}
          {!mustPostFirst && total === 0 ? <Text style={[type.footnote, { color: t.tertiary }]}>No replies yet. Start it off.</Text> : null}
          {(data?.view ?? []).map((e) => node(e, 0))}
          <Composer placeholder={isAnnouncement ? "Write a comment…" : "Write a reply…"} onSend={(x) => post(x)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 18, marginTop: 20 },
  head: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  follow: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, height: 28, borderRadius: 14 },
  entry: { borderRadius: radius.lg, borderCurve: "continuous", borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 8 },
  entryTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  avatar: { width: 24, height: 24, borderRadius: 12 },
  newPill: { fontSize: 11, fontWeight: "700", borderRadius: 999, overflow: "hidden", paddingHorizontal: 6, paddingVertical: 1 },
  actions: { flexDirection: "row", alignItems: "center", gap: 14 },
  action: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 2 },
  nested: { borderLeftWidth: 2, paddingLeft: 10 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, borderRadius: radius.lg, borderCurve: "continuous", padding: 8 },
  input: { flex: 1, minHeight: 36, maxHeight: 180, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 8 },
  cancel: { height: 34, justifyContent: "center", paddingHorizontal: 6 },
  send: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, borderRadius: 17, paddingHorizontal: 14 },
  notice: { borderRadius: radius.md, overflow: "hidden", paddingHorizontal: 12, paddingVertical: 10 },
});
