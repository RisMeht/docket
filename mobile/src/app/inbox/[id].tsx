import { useEffect, useRef, useState } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { AttachmentTray, pickAttachment } from "../../components/attachments";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../components/wallpaper";
import { Icon } from "../../components/icon";
import { EmptyScreen, EmptyState, Glass, T } from "../../components/ui";
import { RichText, openLink } from "../../components/rich-text";
import { useInbox, type Message } from "../../lib/inbox";
import { api } from "../../lib/api";
import { useCanvas } from "../../lib/canvas";
import { useStore } from "../../lib/store";
import { uploadUserFile, type PickedFile } from "../../lib/submit";
import { shortStamp } from "../../lib/dates";
import { type, useTheme } from "../../lib/theme";

/** One Canvas conversation as a chat, with a reply box that can carry files. */
export default function ThreadScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { threads, markRead, reply, load, loading } = useInbox();
  const { me } = useStore();
  const th = threads.find((x) => x.id === id);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList<Message>>(null);
  const canvasId = (th as { canvasId?: string } | undefined)?.canvasId;
  const live = useCanvas<{ starred?: boolean }>(canvasId ? `/conversations/${canvasId}` : null, { auto_mark_as_read: "false" });
  const [star, setStar] = useState<boolean | null>(null);
  const starred = star ?? !!live.data?.starred;
  // Archive, delete and star go to Canvas too (the website's ThreadView).
  const act = async (action: "archive" | "delete" | "star" | "unstar") => {
    try {
      await api(`/api/inbox/${id}`, { method: "PATCH", json: { action } });
      Haptics.selectionAsync();
      if (action === "star" || action === "unstar") setStar(action === "star");
      else {
        load(true).catch(() => {});
        router.back();
      }
    } catch (e) {
      Alert.alert("Couldn't do that", e instanceof Error ? e.message : "Try again.");
    }
  };

  useEffect(() => {
    if (id) markRead(id);
  }, [id, markRead]);

  const missing = !th;
  useEffect(() => {
    if (missing) load(true).catch(() => {});
  }, [missing, load]);

  if (!th) return <Backdrop>{loading ? null : <EmptyScreen symbol="tray" title="Message not found" body="It may have been deleted in Canvas." />}</Backdrop>;

  const canSend = (!!draft.trim() || files.length > 0) && !sending;
  const send = async () => {
    if (!canSend) return;
    setSending(true);
    try {
      const ids: string[] = [];
      for (const f of files) ids.push(await uploadUserFile(f));
      await reply(th.id, draft.trim() || files.map((f) => f.name).join(", "), ids);
      setDraft("");
      setFiles([]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => list.current?.scrollToEnd({ animated: true }), 300);
    } catch (e) {
      Alert.alert("Not sent", e instanceof Error ? e.message : "Try again in a moment.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Backdrop>
      <Stack.Screen options={{ title: th.course?.name ?? "Message" }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon={starred ? "star.fill" : "star"} accessibilityLabel={starred ? "Remove star" : "Star"} onPress={() => act(starred ? "unstar" : "star")} />
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
          <Stack.Toolbar.MenuAction icon="archivebox" onPress={() => act("archive")}>
            Archive
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction
            icon="trash"
            destructive
            onPress={() =>
              Alert.alert("Delete this conversation?", "It's removed from Canvas too.", [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: () => act("delete") },
              ])
            }
          >
            Delete
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <FlatList
          ref={list}
          data={th.messages}
          keyExtractor={(m) => m.id}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.list}
          keyboardDismissMode="interactive"
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          ListHeaderComponent={
            <View style={styles.head}>
              <T v="title3" style={{ textAlign: "center" }} selectable>
                {th.subject || "(No subject)"}
              </T>
              <T v="footnote" c="secondary" style={{ textAlign: "center" }}>
                {th.participants.join(", ")}
              </T>
            </View>
          }
          renderItem={({ item: m, index }) => {
            const mine = !!me?.name && m.author === me.name;
            const prev = th.messages[index - 1];
            const grouped = prev && prev.author === m.author;
            return (
              <View style={[styles.msg, mine ? styles.mine : styles.theirs, { marginTop: grouped ? 4 : 14 }]}>
                {!mine && !grouped ? (
                  <T v="caption" c="secondary" style={{ marginLeft: 12, marginBottom: 3, fontWeight: "600" }}>
                    {m.author}
                  </T>
                ) : null}
                {mine ? (
                  <View style={[styles.bubble, { backgroundColor: t.accent }]}>
                    <Body m={m} color={t.onAccent} />
                  </View>
                ) : (
                  <Glass r={20} style={styles.bubble}>
                    <Body m={m} color={t.label} />
                  </Glass>
                )}
                <T v="caption2" c="tertiary" style={{ marginTop: 3, marginHorizontal: 12, alignSelf: mine ? "flex-end" : "flex-start" }}>
                  {shortStamp(m.createdAt)}
                </T>
              </View>
            );
          }}
        />
        <Glass r={0} kind="chrome" style={{ paddingTop: 8, paddingBottom: Math.max(insets.bottom, 10) }}>
          <AttachmentTray files={files} onRemove={(i) => setFiles((f) => f.filter((_, j) => j !== i))} />
          <View style={styles.composer}>
            <Pressable onPress={async () => setFiles([...files, ...(await pickAttachment())].slice(0, 10))} hitSlop={8} accessibilityLabel="Attach a file" style={styles.round}>
              <Icon name="paperclip" size={20} tintColor={t.secondary} />
            </Pressable>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Reply"
              placeholderTextColor={t.tertiary}
              multiline
              style={[type.body, styles.input, { backgroundColor: t.fill, color: t.label }]}
            />
            <Pressable onPress={send} disabled={!canSend} accessibilityLabel="Send" hitSlop={6} style={[styles.round, { opacity: canSend ? 1 : 0.35 }]}>
              <Icon name={sending ? "ellipsis.circle.fill" : "arrow.up.circle.fill"} size={34} tintColor={t.accent} />
            </Pressable>
          </View>
        </Glass>
      </KeyboardAvoidingView>
    </Backdrop>
  );
}

function Body({ m, color }: { m: Message; color: string }) {
  const html = /<[a-z][\s\S]*>/i.test(m.body) ? m.body : m.body.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>");
  return (
    <>
      <RichText html={html} color={color} linkColor={color} />
      {m.attachments.map((a) => (
        <Pressable key={a.url} onPress={() => openLink(a.url)} style={styles.attach} accessibilityRole="link" accessibilityLabel={`Open ${a.name}`}>
          <Icon name="doc.fill" size={14} tintColor={color} />
          <T v="subhead" numberOfLines={1} style={{ color, fontWeight: "600", flexShrink: 1, textDecorationLine: "underline" }}>
            {a.name}
          </T>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 12, paddingBottom: 16 },
  head: { alignItems: "center", gap: 4, paddingVertical: 12, paddingHorizontal: 24 },
  msg: { maxWidth: "84%" },
  mine: { alignSelf: "flex-end" },
  theirs: { alignSelf: "flex-start" },
  bubble: { borderRadius: 20, borderCurve: "continuous", paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  attach: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 28 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 6, paddingHorizontal: 10 },
  round: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, minHeight: 40, maxHeight: 140, borderRadius: 20, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 9 },
});
