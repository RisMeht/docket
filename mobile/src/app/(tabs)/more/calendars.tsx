import { useCallback, useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Card, GlassButton, ListCard, Row, SectionHeader } from "../../../components/ui";
import { Backdrop } from "../../../components/wallpaper";
import { useStore } from "../../../lib/store";
import { useEvents } from "../../../lib/calendar";
import { api } from "../../../lib/api";
import { openWeb } from "../../../lib/web";
import { type, useTheme } from "../../../lib/theme";

type Link = { id: string; provider: string; label: string; lastSyncError: string | null };

/*
 * Calendars, both ways. Out: subscribe to your Docket calendar in Apple
 * Calendar, so due dates sit next to everything else on the phone. In:
 * Google Calendar and any calendar link (.ics) show inside Docket's
 * Calendar.
 */
export default function Calendars() {
  const t = useTheme();
  const { google } = useStore();
  const { reload } = useEvents();
  const [links, setLinks] = useState<Link[] | null>(null);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ connections: Link[] }>("/api/ics-calendars")
      .then((r) => setLinks(r.connections ?? []))
      .catch(() => setLinks([]));
  }, []);
  useEffect(load, [load]);

  const subscribe = async () => {
    try {
      let { url: feed } = await api<{ url: string | null }>("/api/user/calendar-feed");
      if (!feed) feed = (await api<{ url: string | null }>("/api/user/calendar-feed", { method: "POST", json: {} })).url;
      if (!feed) throw new Error("Docket couldn't make your calendar link. Try again in a moment.");
      // webcal:// hands the feed to the Calendar app, which asks to subscribe.
      await Linking.openURL(feed.replace(/^https?:/, "webcal:"));
    } catch (e) {
      Alert.alert("Couldn't open Calendar", e instanceof Error ? e.message : "Try again in a moment.");
    }
  };

  const add = async () => {
    if (!label.trim() || url.trim().length < 10) return;
    setBusy(true);
    try {
      await api("/api/ics-calendars", { method: "POST", json: { provider: "other", label: label.trim(), icsUrl: url.trim() } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setLabel("");
      setUrl("");
      load();
      reload();
    } catch (e) {
      Alert.alert("Couldn't add that calendar", e instanceof Error ? e.message : "Check the link and try again.");
    } finally {
      setBusy(false);
    }
  };

  const remove = (l: Link) =>
    Alert.alert(`Remove ${l.label}?`, "Its events leave Docket's calendar. The calendar itself isn't changed.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          api(`/api/ics-calendars/${l.id}`, { method: "DELETE" })
            .then(() => {
              load();
              reload();
            })
            .catch((e: Error) => Alert.alert("Couldn't remove it", e.message)),
      },
    ]);

  return (
    <Backdrop>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card>
            <Text style={[type.title3, { color: t.label }]}>Docket in Apple Calendar</Text>
            <Text style={[type.callout, { color: t.secondary, marginTop: 6 }]}>
              Subscribe once and your assignments and tasks appear in the Calendar app and its widgets, and stay up to date.
            </Text>
            <GlassButton prominent symbol="calendar.badge.plus" title="Subscribe in Calendar" onPress={subscribe} style={{ marginTop: 16 }} />
          </Card>

          <View style={styles.section}>
            <SectionHeader title="Shown in Docket" />
            <ListCard inset={58}>
              <Row
                symbol="calendar"
                tile="#4285F4"
                title="Google Calendar"
                subtitle={google ? (google.googleEmail ?? "Connected") : "Connect on docketplanner.me"}
                accessory="external"
                onPress={() => openWeb("/settings?tab=connections")}
              />
              {(links ?? []).map((l) => (
                <Row key={l.id} symbol="link" tile="#0EA5E9" title={l.label} subtitle={l.lastSyncError ?? "Calendar link"} accessory="none" onPress={() => remove(l)} right={<Text style={[type.subhead, { color: t.red }]}>Remove</Text>} />
              ))}
            </ListCard>
          </View>

          <View style={styles.section}>
            <SectionHeader title="Add a calendar link" />
            <Card>
              <Text style={[type.footnote, { color: t.secondary }]}>Paste an .ics or webcal link from a school, team or club calendar.</Text>
              <TextInput value={label} onChangeText={setLabel} placeholder="Name, like Cross country" placeholderTextColor={t.tertiary} style={[type.body, styles.input, { backgroundColor: t.fill, color: t.label }]} />
              <TextInput
                value={url}
                onChangeText={setUrl}
                placeholder="https:// or webcal:// link"
                placeholderTextColor={t.tertiary}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={[type.body, styles.input, { backgroundColor: t.fill, color: t.label }]}
              />
              <GlassButton symbol="plus" title={busy ? "Adding" : "Add calendar"} onPress={add} disabled={busy || !label.trim() || url.trim().length < 10} style={{ marginTop: 14 }} />
            </Card>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  section: { marginTop: 24 },
  input: { marginTop: 10, borderRadius: 14, borderCurve: "continuous", paddingHorizontal: 14, paddingVertical: 12 },
});
