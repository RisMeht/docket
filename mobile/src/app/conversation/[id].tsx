import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { DateTime } from "luxon";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../components/wallpaper";
import { Icon } from "../../components/icon";
import { Skeleton } from "../../components/ui";
import { openLink } from "../../components/rich-text";
import { canvasWrite, useCanvas } from "../../lib/canvas";
import { radius, type, useTheme } from "../../lib/theme";

type Msg = { id: number; created_at: string; body: string; author_id: number; attachments?: { display_name: string; url: string }[] };
type Detail = { id: number; subject: string | null; starred?: boolean; workflow_state?: string; participants?: { id: number; name: string }[]; messages?: Msg[] };

/** A Canvas Inbox conversation from Starred, Sent or Archived, live (the
 * website's LiveConversationView): read it, reply, star, archive, delete. */
export default function Conversation() {
  const t = useTheme();
  const { id, subject, people } = useLocalSearchParams<{ id: string; subject?: string; people?: string }>();
  const { data, loading, reload } = useCanvas<Detail>(`/conversations/${id}`, { auto_mark_as_read: "false" });
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [star, setStar] = useState<boolean | null>(null);
  const starred = star ?? !!data?.starred;
  const archived = data?.workflow_state === "archived";
  const names = new Map((data?.participants ?? []).map((p) => [p.id, p.name]));

  const send = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      await canvasWrite("POST", `/conversations/${id}/add_message`, { body: draft.trim() });
      setDraft("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      reload();
    } catch (e) {
      Alert.alert("Couldn't send", e instanceof Error ? e.message : "Try again.");
    } finally {
      setSending(false);
    }
  };
  const patch = async (body: { workflow_state?: string; starred?: boolean }, leave = false) => {
    try {
      await canvasWrite("PUT", `/conversations/${id}`, { conversation: body });
      Haptics.selectionAsync();
      if (body.starred !== undefined) setStar(body.starred);
      if (leave) router.back();
    } catch (e) {
      Alert.alert("Couldn't do that", e instanceof Error ? e.message : "Try again.");
    }
  };
  const remove = () =>
    Alert.alert("Delete this conversation?", "It's removed from Canvas too.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await canvasWrite("DELETE", `/conversations/${id}`);
            router.back();
          } catch (e) {
            Alert.alert("Couldn't delete", e instanceof Error ? e.message : "Try again.");
          }
        },
      },
    ]);

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "" }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon={starred ? "star.fill" : "star"} accessibilityLabel="Star" onPress={() => patch({ starred: !starred })} />
        <Stack.Toolbar.Button icon={archived ? "tray.and.arrow.up" : "archivebox"} accessibilityLabel={archived ? "Move to inbox" : "Archive"} onPress={() => patch({ workflow_state: archived ? "read" : "archived" }, true)} />
        <Stack.Toolbar.Button icon="trash" accessibilityLabel="Delete" onPress={remove} />
      </Stack.Toolbar>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} keyboardDismissMode="interactive">
          <Text style={[type.title3, { color: t.label, fontWeight: "700" }]} selectable>
            {data?.subject || subject || "(No subject)"}
          </Text>
          <Text style={[type.footnote, { color: t.secondary, marginTop: 4, marginBottom: 14 }]}>{(data?.participants ?? []).map((p) => p.name).join(", ") || people}</Text>
          {loading && !data ? (
            <View style={{ gap: 10 }}>
              <Skeleton width="80%" />
              <Skeleton width="60%" />
            </View>
          ) : null}
          <View style={{ gap: 12 }}>
            {(data?.messages ?? []).map((m) => (
              <View key={m.id} style={[styles.msg, { backgroundColor: t.card, borderColor: t.separator }]}>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginBottom: 6 }}>
                  <Text style={[type.footnote, { color: t.label, fontWeight: "600", flex: 1 }]}>{names.get(m.author_id) ?? "Someone"}</Text>
                  <Text style={[type.caption, { color: t.tertiary }]}>{DateTime.fromISO(m.created_at).toFormat("LLL d, h:mm a")}</Text>
                </View>
                <Text selectable style={[type.subhead, { color: t.label, lineHeight: 21 }]}>
                  {m.body}
                </Text>
                {m.attachments?.length ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                    {m.attachments.map((a) => (
                      <Pressable key={a.url} onPress={() => openLink(a.url)} style={[styles.attach, { backgroundColor: t.fill }]}>
                        <Icon name="paperclip" size={12} tintColor={t.label} />
                        <Text numberOfLines={1} style={[type.footnote, { color: t.label, fontWeight: "500", maxWidth: 220 }]}>
                          {a.display_name}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        </ScrollView>
        <View style={[styles.composer, { borderTopColor: t.separator }]}>
          <TextInput value={draft} onChangeText={setDraft} placeholder="Write a reply…" placeholderTextColor={t.tertiary} multiline style={[type.body, styles.input, { color: t.label, backgroundColor: t.fill }]} />
          <Pressable onPress={send} disabled={!draft.trim() || sending} accessibilityLabel="Send" hitSlop={6} style={{ opacity: !draft.trim() || sending ? 0.35 : 1 }}>
            <Icon name="arrow.up.circle.fill" size={34} tintColor={t.accent} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 },
  msg: { borderRadius: radius.lg, borderCurve: "continuous", borderWidth: StyleSheet.hairlineWidth, padding: 14 },
  attach: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 30, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 40, maxHeight: 140, borderRadius: 20, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 9 },
});
