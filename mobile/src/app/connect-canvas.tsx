import { useRef, useState, type ComponentType, type Ref } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { WebView as RNWebView, type WebViewMessageEvent } from "react-native-webview";
import type { IOSWebViewProps, ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { Stack, router } from "expo-router";
import * as Haptics from "expo-haptics";
import { GlassButton } from "../components/glass-button";
import { GlassCard } from "../components/glass-card";
import { Icon } from "../components/icon";
import { DOCKET_URL, api } from "../lib/api";
import { useStore } from "../lib/store";
import { type, useTheme } from "../lib/theme";

// The package's union of platform props collapses to never under React
// 19.3's types, so the iOS props (a superset of what is used) type it here.
type WebHandle = { injectJavaScript: (js: string) => void };
const WebView = RNWebView as unknown as ComponentType<IOSWebViewProps & { ref?: Ref<WebHandle> }>;

type Phase = { kind: "school" } | { kind: "signin"; host: string } | { kind: "working"; text: string } | { kind: "done" } | { kind: "error"; text: string };

function cleanHost(input: string): string | null {
  const raw = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!raw) return null;
  const host = raw.includes(".") ? raw : `${raw}.instructure.com`;
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) ? host : null;
}

// Runs inside the Canvas page after each load: tells the app whether the
// student is signed in to Canvas yet.
const CHECK = `fetch('/api/v1/users/self',{credentials:'same-origin',headers:{Accept:'application/json'}}).then(function(r){window.ReactNativeWebView.postMessage(r.ok?'in':'out')}).catch(function(){window.ReactNativeWebView.postMessage('out')});true;`;

/** Connect Canvas inside the app, the same way Docket's Mac and iPhone
 * wrapper does: the student signs in to their school's Canvas here, then
 * Docket's own connect script makes the key and hands it back. */
export default function ConnectCanvas() {
  const t = useTheme();
  const { refresh } = useStore();
  const [school, setSchool] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "school" });
  const web = useRef<WebHandle>(null);
  const started = useRef(false);

  const start = () => {
    const host = cleanHost(school);
    if (!host) return setPhase({ kind: "error", text: "That doesn't look like a Canvas address. Try something like school.instructure.com." });
    started.current = false;
    setPhase({ kind: "signin", host });
  };

  const onMessage = async (e: WebViewMessageEvent) => {
    if (e.nativeEvent.data !== "in" || started.current) return;
    started.current = true;
    try {
      const res = await fetch(`${DOCKET_URL}/connect-docket.js`);
      if (!res.ok) throw new Error();
      web.current?.injectJavaScript(`${await res.text()}\ntrue;`);
    } catch {
      started.current = false;
      setPhase({ kind: "error", text: "Couldn't reach Docket. Check your connection and try again." });
    }
  };

  const finish = async (fragment: string) => {
    const p = new URLSearchParams(fragment);
    const token = p.get("token");
    const host = p.get("host");
    if (p.get("error") || !token || !host) {
      return setPhase({ kind: "error", text: "Your school doesn't let Docket make a Canvas key automatically. Use the guided steps in Settings on docketplanner.me instead." });
    }
    setPhase({ kind: "working", text: "Bringing in your classes…" });
    try {
      await api("/api/canvas/connect", { method: "POST", json: { baseUrl: host, token, ...(p.get("expires") ? { expiresOn: p.get("expires") } : {}) } });
      await refresh();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPhase({ kind: "done" });
    } catch (err) {
      setPhase({ kind: "error", text: err instanceof Error ? err.message : "Couldn't connect to Canvas." });
    }
  };

  if (phase.kind === "signin") {
    return (
      <View style={{ flex: 1, backgroundColor: t.solid }}>
        <Stack.Screen options={{ title: phase.host, headerShown: true }} />
        <WebView
          ref={web}
          source={{ uri: `https://${phase.host}/login` }}
          sharedCookiesEnabled
          onLoadEnd={() => web.current?.injectJavaScript(CHECK)}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={(req: ShouldStartLoadRequest) => {
            if (req.url.startsWith(`${DOCKET_URL}/canvas-connect`)) {
              finish(req.url.split("#")[1] ?? "");
              return false;
            }
            return true;
          }}
          startInLoadingState
          renderLoading={() => <ActivityIndicator style={StyleSheet.absoluteFill} />}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={[styles.badge, { backgroundColor: phase.kind === "done" ? t.green : t.accent }]}>
          <Icon name={phase.kind === "done" ? "checkmark" : "link.badge.plus"} size={28} tintColor={phase.kind === "done" ? "#fff" : t.onAccent} weight="semibold" />
        </View>
        <Text style={[type.title2, styles.center, { color: t.label }]}>{phase.kind === "done" ? "Canvas is connected" : "Connect Canvas"}</Text>
        <Text style={[type.callout, styles.center, { color: t.secondary }]}>
          {phase.kind === "done"
            ? "Your classes and homework are in Docket now. Grades and comments finish arriving in a minute."
            : "Sign in to your school's Canvas once. Docket makes its own key, so your password never reaches us."}
        </Text>

        {phase.kind === "working" ? (
          <View style={styles.working}>
            <ActivityIndicator />
            <Text style={[type.subhead, { color: t.secondary }]}>{phase.text}</Text>
          </View>
        ) : phase.kind === "done" ? (
          <GlassButton prominent title="Done" onPress={() => router.back()} style={{ alignSelf: "stretch", marginTop: 8 }} />
        ) : (
          <>
            <GlassCard style={styles.field}>
              <Text style={[type.footnote, { color: t.secondary, fontWeight: "600" }]}>{"YOUR SCHOOL'S CANVAS ADDRESS"}</Text>
              <TextInput
                value={school}
                onChangeText={setSchool}
                placeholder="school.instructure.com"
                placeholderTextColor={t.tertiary}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                returnKeyType="go"
                onSubmitEditing={start}
                style={[type.body, { color: t.label, paddingVertical: 8 }]}
                accessibilityLabel="Your school's Canvas address"
              />
            </GlassCard>
            {phase.kind === "error" ? <Text style={[type.subhead, styles.center, { color: t.red }]}>{phase.text}</Text> : null}
            <GlassButton prominent title="Continue" onPress={start} disabled={!school.trim()} style={{ alignSelf: "stretch" }} />
            <Text style={[type.footnote, styles.center, { color: t.tertiary }]}>{"It's the address you see when you open Canvas in a browser."}</Text>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 24, paddingTop: 36, gap: 14, alignItems: "center" },
  badge: { width: 64, height: 64, borderRadius: 20, borderCurve: "continuous", alignItems: "center", justifyContent: "center", marginBottom: 4 },
  center: { textAlign: "center" },
  field: { alignSelf: "stretch", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, borderRadius: 18 },
  working: { flexDirection: "row", gap: 10, alignItems: "center", paddingVertical: 12 },
});
