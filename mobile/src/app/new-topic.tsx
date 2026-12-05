import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { GlassButton } from "../components/ui";
import { canvasWrite } from "../lib/canvas";
import { radius, type, useTheme } from "../lib/theme";

const toHtml = (text: string) =>
  text
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`)
    .join("");

/** Start a discussion in a class or group (the website's NewTopicDialog),
 * or message everyone in a group (its MessageGroup), with `group`. */
export default function NewTopic() {
  const t = useTheme();
  const { kind, cid, group, name } = useLocalSearchParams<{ kind: "courses" | "groups"; cid: string; group?: string; name?: string }>();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const start = async () => {
    if ((group ? !message.trim() : !title.trim()) || busy) return;
    setBusy(true);
    try {
      if (group) await canvasWrite("POST", "/conversations", { recipients: [`group_${group}`], subject: title.trim() || name, body: message.trim(), group_conversation: true, context_code: `group_${group}` });
      else await canvasWrite("POST", `/${kind}/${cid}/discussion_topics`, { title: title.trim(), message: toHtml(message.trim()), discussion_type: "threaded" });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Alert.alert(group ? "Couldn't send that" : "Couldn't start it", e instanceof Error ? e.message : "Your teacher may not allow students to start discussions here.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={[type.body, { color: t.secondary }]}>Cancel</Text>
        </Pressable>
        <Text numberOfLines={1} style={[type.headline, { color: t.label, flexShrink: 1 }]}>{group ? `Message ${name ?? "group"}` : "Start a discussion"}</Text>
        <View style={{ width: 52 }} />
      </View>
      <TextInput autoFocus value={title} onChangeText={setTitle} placeholder={group ? "Subject" : "Title"} maxLength={group ? 255 : 200} placeholderTextColor={t.tertiary} style={[type.body, styles.field, { color: t.label, backgroundColor: t.fill }]} />
      <TextInput value={message} onChangeText={setMessage} placeholder={group ? "Everyone in the group gets this in their Canvas Inbox." : "What do you want to talk about?"} placeholderTextColor={t.tertiary} multiline style={[type.body, styles.field, styles.area, { color: t.label, backgroundColor: t.fill }]} />
      <GlassButton prominent title={group ? "Send" : "Start discussion"} busy={busy} disabled={group ? !message.trim() : !title.trim()} onPress={start} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, paddingTop: 24, gap: 12 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  field: { borderRadius: radius.md, borderCurve: "continuous", paddingHorizontal: 14, paddingVertical: 12 },
  area: { minHeight: 140, textAlignVertical: "top" },
});
