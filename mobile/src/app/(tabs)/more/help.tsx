import { useState } from "react";
import { Alert, LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Stack } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { Card, Chip, GlassButton, ListCard, SectionHeader, T } from "../../../components/ui";
import { api } from "../../../lib/api";
import { type, useTheme } from "../../../lib/theme";

const FAQ = [
  { q: "How does Docket get my work?", a: "It reads your classes, assignments, grades and messages from Canvas with the connection you set up in You, then Canvas. It syncs on its own every so often, or pull down on any screen." },
  { q: "Does marking done here turn it in?", a: "No. Done is just for you. To hand something in, open it and tap Turn in; that sends it to Canvas." },
  { q: "What's What's Next?", a: "The one thing worth doing right now, picked from what's due, how long it takes and what you've already started. Shuffle it if it isn't right." },
  { q: "How do I earn gems?", a: "Finish assignments and tasks, keep a streak, and complete the daily quests. Spend gems in the Shop on looks for your profile and Docket." },
  { q: "Why is something missing?", a: "Check Hidden in You, and the filter in Assignments. If a class is missing, sync Canvas from You, then Canvas." },
  { q: "Can my parents see my work?", a: "Only if you share a workspace with them. Nothing is shared unless you choose to." },
];
const KINDS = [
  { id: "bug", label: "Something's broken" },
  { id: "idea", label: "An idea" },
  { id: "other", label: "Something else" },
] as const;

/** Help: quick answers, and a way to tell the Docket team something. */
export default function Help() {
  const t = useTheme();
  const [open, setOpen] = useState<number | null>(null);
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("bug");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    try {
      await api("/api/bug-reports", { method: "POST", json: { message: message.trim(), kind, pageUrl: `app-${Platform.OS}` } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMessage("");
      Alert.alert("Thanks", "The Docket team reads every one.");
    } catch (e) {
      Alert.alert("Not sent", e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Help" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionHeader title="Questions" />
        <ListCard inset={16}>
          {FAQ.map((f, i) => (
            <Pressable key={i} onPress={() => { LayoutAnimation.easeInEaseOut(); setOpen(open === i ? null : i); }} style={styles.q} accessibilityRole="button" accessibilityState={{ expanded: open === i }}>
              <View style={styles.qHead}>
                <T v="body" style={{ flex: 1, fontWeight: "600" }}>{f.q}</T>
                <Icon name={open === i ? "chevron.up" : "chevron.down"} size={12} tintColor={t.tertiary} weight="semibold" />
              </View>
              {open === i ? <T v="callout" c="secondary" style={{ marginTop: 6 }}>{f.a}</T> : null}
            </Pressable>
          ))}
        </ListCard>

        <SectionHeader title="Tell us something" style={{ marginTop: 22 }} />
        <Card style={{ gap: 12 }}>
          <View style={styles.chips}>
            {KINDS.map((k) => <Chip key={k.id} label={k.label} on={kind === k.id} onPress={() => setKind(k.id)} />)}
          </View>
          <TextInput value={message} onChangeText={setMessage} placeholder={kind === "bug" ? "What happened, and what did you expect?" : "Tell us"} placeholderTextColor={t.tertiary} multiline maxLength={2000} style={[type.body, styles.input, { color: t.label, backgroundColor: t.fill }]} />
          <GlassButton prominent title="Send" symbol="paperplane.fill" busy={busy} disabled={!message.trim()} onPress={send} />
        </Card>
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  q: { paddingHorizontal: 16, paddingVertical: 14 },
  qHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  input: { minHeight: 110, borderRadius: 12, padding: 12, textAlignVertical: "top" },
});
