import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import { Icon } from "../../../components/icon";
import { Card, GlassButton, ListCard, Row, SectionHeader } from "../../../components/ui";
import { Backdrop } from "../../../components/wallpaper";
import { useStore } from "../../../lib/store";
import { api } from "../../../lib/api";
import { openWeb } from "../../../lib/web";
import { type, useTheme } from "../../../lib/theme";

type School = { name: string; domain: string; verified: boolean };

function ago(iso: string | null): string {
  if (!iso) return "never";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString();
}

/*
 * The Canvas connection: whether it's working, when it last synced, a Sync
 * now button, and connecting (or reconnecting) with your school and a
 * Canvas access token, the same steps as the website's manual setup. The
 * one-tap "Continue to Canvas" sign-in needs your school's approval of
 * Docket and runs on the website for now.
 */
export default function CanvasScreen() {
  const t = useTheme();
  const { canvas, syncCanvas, connectCanvas } = useStore();
  const [syncing, setSyncing] = useState(false);
  const [editing, setEditing] = useState(!canvas);
  const [query, setQuery] = useState("");
  const [schools, setSchools] = useState<School[]>([]);
  const [school, setSchool] = useState<School | null>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [oauth, setOauth] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api<{ baseUrl: string | null }>("/api/canvas/oauth-config")
      .then((r) => setOauth(r.baseUrl ?? null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const q = query.trim();
    if (q.length < 2 || school) return;
    timer.current = setTimeout(() => {
      api<{ results: School[] }>(`/api/canvas/schools?q=${encodeURIComponent(q)}`)
        .then((r) => setSchools(r.results ?? []))
        .catch(() => setSchools([]));
    }, 300);
  }, [query, school]);

  const sync = async () => {
    setSyncing(true);
    try {
      await syncCanvas();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Alert.alert("Sync didn't finish", e instanceof Error ? e.message : "Try again in a moment.");
    } finally {
      setSyncing(false);
    }
  };

  const connect = async () => {
    const base = school ? `https://${school.domain}` : query.trim();
    if (!base || token.trim().length < 10) return;
    setBusy(true);
    try {
      const name = await connectCanvas(base, token.trim());
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setToken("");
      setEditing(false);
      Alert.alert("Canvas connected", `Signed in as ${name}. Your classes and assignments are coming over now.`);
    } catch (e) {
      Alert.alert("Couldn't connect", e instanceof Error ? e.message : "Check the school and token and try again.");
    } finally {
      setBusy(false);
    }
  };

  const host = school?.domain ?? (canvas ? canvas.baseUrl.replace(/^https?:\/\//, "") : null);
  const oauthHere = oauth && host && oauth.includes(host);

  return (
    <Backdrop>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {canvas ? (
            <Card>
              <View style={styles.status}>
                <View style={[styles.statusIcon, { backgroundColor: canvas.lastSyncError ? t.redSoft : t.greenSoft }]}>
                  <Icon name={canvas.lastSyncError ? "exclamationmark.triangle.fill" : "checkmark.circle.fill"} size={22} tintColor={canvas.lastSyncError ? t.red : t.green} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[type.headline, { color: t.label }]}>{canvas.lastSyncError ? "Canvas needs attention" : "Connected to Canvas"}</Text>
                  <Text style={[type.footnote, { color: t.secondary }]} numberOfLines={2}>
                    {[canvas.canvasName, canvas.baseUrl.replace(/^https?:\/\//, "")].filter(Boolean).join("  ·  ")}
                  </Text>
                </View>
              </View>
              {canvas.lastSyncError ? <Text style={[type.footnote, { color: t.red, marginTop: 12 }]}>{canvas.lastSyncError}</Text> : null}
              <Text style={[type.footnote, { color: t.secondary, marginTop: 12 }]}>{`Last synced ${ago(canvas.lastSyncedAt)}. Docket also syncs on its own through the day.`}</Text>
              {canvas.tokenExpiresAt ? <Text style={[type.footnote, { color: t.secondary, marginTop: 4 }]}>{`Your access token expires ${new Date(canvas.tokenExpiresAt).toLocaleDateString()}.`}</Text> : null}
              <View style={styles.actions}>
                <GlassButton prominent symbol="arrow.triangle.2.circlepath" title={syncing ? "Syncing" : "Sync now"} onPress={sync} disabled={syncing} style={{ flex: 1 }} />
                <GlassButton symbol="key.fill" title="Reconnect" onPress={() => setEditing((e) => !e)} style={{ flex: 1 }} />
              </View>
            </Card>
          ) : (
            <Card>
              <Text style={[type.title3, { color: t.label }]}>Bring in your classes</Text>
              <Text style={[type.callout, { color: t.secondary, marginTop: 6 }]}>
                Connect Canvas and Docket fills itself with your classes, assignments, due dates and grades, and keeps them up to date.
              </Text>
            </Card>
          )}

          {editing ? (
            <View style={styles.section}>
              <SectionHeader title={canvas ? "Reconnect" : "Connect"} />
              <Card>
                <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>1. Your school</Text>
                <TextInput
                  value={school ? school.name : query}
                  onChangeText={(v) => {
                    setSchool(null);
                    setQuery(v);
                  }}
                  placeholder="School name or Canvas address"
                  placeholderTextColor={t.tertiary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[type.body, styles.input, { backgroundColor: t.fill, color: t.label }]}
                />
                {schools.length && !school && query.trim().length >= 2 ? (
                  <View style={[styles.results, { borderColor: t.separator }]}>
                    {schools.map((s) => (
                      <Pressable key={s.domain} onPress={() => setSchool(s)} style={({ pressed }) => [styles.result, pressed && { backgroundColor: t.platter }]}>
                        <Text style={[type.subhead, { color: t.label, fontWeight: "600" }]}>{s.name}</Text>
                        <Text style={[type.footnote, { color: t.secondary }]}>{s.domain}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                {school ? <Text style={[type.footnote, { color: t.green, marginTop: 6 }]}>{school.domain}</Text> : null}

                {oauthHere ? (
                  <View style={{ marginTop: 16, gap: 10 }}>
                    <Text style={[type.callout, { color: t.secondary }]}>Your school lets you sign in to Canvas directly. That step opens on docketplanner.me.</Text>
                    <GlassButton prominent symbol="arrow.up.right" title="Continue to Canvas" onPress={() => openWeb("/settings?tab=connections")} />
                  </View>
                ) : (
                  <>
                    <Text style={[type.footnote, { color: t.secondary, fontWeight: "600", marginTop: 18 }]}>2. A Canvas access token</Text>
                    <Text style={[type.footnote, { color: t.secondary, marginTop: 4 }]}>In Canvas, open Account, then Settings, then New access token. Copy it and paste it here.</Text>
                    <TextInput
                      value={token}
                      onChangeText={setToken}
                      placeholder="Paste your token"
                      placeholderTextColor={t.tertiary}
                      autoCapitalize="none"
                      autoCorrect={false}
                      secureTextEntry
                      textContentType="password"
                      style={[type.body, styles.input, { backgroundColor: t.fill, color: t.label }]}
                    />
                    <View style={styles.actions}>
                      {host ? <GlassButton symbol="safari.fill" title="Open Canvas" onPress={() => WebBrowser.openBrowserAsync(`https://${host}/profile/settings`)} style={{ flex: 1 }} /> : null}
                      <GlassButton prominent symbol="link" title={busy ? "Connecting" : "Connect"} onPress={connect} disabled={busy || token.trim().length < 10 || (!school && query.trim().length < 4)} style={{ flex: 1 }} />
                    </View>
                    {busy ? <ActivityIndicator style={{ marginTop: 12 }} /> : null}
                  </>
                )}
              </Card>
            </View>
          ) : null}

          <View style={styles.section}>
            <ListCard inset={58}>
              <Row symbol="questionmark.folder" tile="#8E8E93" title="Help connecting Canvas" accessory="external" onPress={() => openWeb("/guide")} />
            </ListCard>
            <Text style={[type.footnote, { color: t.secondary, marginTop: 8, marginHorizontal: 6 }]}>Your token is sent once to Docket over a secure connection and stored encrypted. The app never keeps it.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  status: { flexDirection: "row", alignItems: "center", gap: 14 },
  statusIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", gap: 10, marginTop: 16 },
  section: { marginTop: 24 },
  input: { marginTop: 8, borderRadius: 14, borderCurve: "continuous", paddingHorizontal: 14, paddingVertical: 12 },
  results: { marginTop: 8, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  result: { paddingHorizontal: 14, paddingVertical: 10, gap: 1 },
});
