import { useEffect, useRef, useState } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import { Icon } from "../../components/icon";
import { Empty } from "../../components/empty";
import { useInbox, htmlToPlain, type Message } from "../../lib/inbox";
import { useStore } from "../../lib/store";
import { shortStamp } from "../../lib/dates";
import { type, useTheme } from "../../lib/theme";
import { Backdrop } from "../../components/wallpaper";

export default function ThreadScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { threads, markRead, reply, load, loading } = useInbox();
  const { me } = useStore();
  const th = threads.find((x) => x.id === id);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList<Message>>(null);

  useEffect(() => {
    if (id) markRead(id);
  }, [id, markRead]);

  // Opened straight from a link before the inbox loaded.
  const missing = !th;
  useEffect(() => {
    if (missing) load().catch(() => {});
  }, [missing, load]);

  if (!th) return loading ? null : <Empty symbol="tray" title="Message not found" />;

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    try {
      await reply(th.id, body);
      setDraft("");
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
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={0}>
        <Stack.Screen options={{ title: th.subject || "Message" }} />
        <FlatList
          ref={list}
          data={th.messages}
          keyExtractor={(m) => m.id}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.list}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          ListHeaderComponent={
            <View style={styles.head}>
              {th.course ? (
                <View style={styles.classLine}>
                  <View style={[styles.dot, { backgroundColor: th.course.color }]} />
                  <Text style={[type.subhead, { color: t.secondary, fontWeight: "600" }]}>{th.course.name}</Text>
                </View>
              ) : null}
              <Text style={[type.title3, { color: t.label, textAlign: "center" }]}>{th.subject || "(No subject)"}</Text>
              <Text style={[type.footnote, { color: t.secondary, textAlign: "center" }]}>{th.participants.join(", ")}</Text>
            </View>
          }
          renderItem={({ item: m }) => {
            const mine = !!me?.name && m.author === me.name;
            return (
              <View style={[styles.msg, mine ? styles.mine : styles.theirs]}>
                {!mine ? <Text style={[type.footnote, { color: t.secondary, marginLeft: 12, marginBottom: 3 }]}>{m.author}</Text> : null}
                <View style={[styles.bubble, { backgroundColor: mine ? t.accent : t.card }]}>
                  <Text selectable style={[type.body, { color: mine ? t.onAccent : t.label }]}>
                    {htmlToPlain(m.body)}
                  </Text>
                  {m.attachments.map((a) => (
                    <Pressable key={a.url} onPress={() => WebBrowser.openBrowserAsync(a.url)} style={styles.attach} accessibilityRole="link">
                      <Icon name="paperclip" size={14} tintColor={mine ? t.onAccent : t.accent} />
                      <Text numberOfLines={1} style={[type.subhead, { color: mine ? t.onAccent : t.accent, fontWeight: "600", flexShrink: 1 }]}>
                        {a.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={[type.caption, { color: t.tertiary, marginTop: 3, marginHorizontal: 12, alignSelf: mine ? "flex-end" : "flex-start" }]}>
                  {shortStamp(m.createdAt)}
                </Text>
              </View>
            );
          }}
        />
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10), borderTopColor: t.separator, backgroundColor: t.card }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Reply"
            placeholderTextColor={t.tertiary}
            multiline
            style={[type.body, styles.input, { backgroundColor: t.card, color: t.label }]}
          />
          <Pressable onPress={send} disabled={!draft.trim() || sending} accessibilityLabel="Send" hitSlop={6} style={{ opacity: !draft.trim() || sending ? 0.35 : 1 }}>
            <Icon name="arrow.up.circle.fill" size={34} tintColor={t.accent} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 12, paddingBottom: 16 },
  head: { alignItems: "center", gap: 4, paddingVertical: 16, paddingHorizontal: 24 },
  classLine: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  msg: { marginTop: 10, maxWidth: "84%" },
  mine: { alignSelf: "flex-end" },
  theirs: { alignSelf: "flex-start" },
  bubble: { borderRadius: 20, borderCurve: "continuous", paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  attach: { flexDirection: "row", alignItems: "center", gap: 6 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 38, maxHeight: 140, borderRadius: 19, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 8 },
});
