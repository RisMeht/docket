import { useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import { GlassButton } from "../components/glass-button";
import { Segmented } from "../components/segmented";
import { useStore } from "../lib/store";
import { DOCKET_URL } from "../lib/api";
import { type, useTheme } from "../lib/theme";

type Mode = "signin" | "signup";

/** Email sign-in and create account, in one sheet. */
export default function EmailSheet() {
  const t = useTheme();
  const { signIn, signUp } = useStore();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const signup = mode === "signup";
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const ready = emailOk && (signup ? name.trim().length > 0 && password.length >= 8 : password.length > 0);

  const go = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (signup) await signUp(name, email, password);
      else await signIn(email, password);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  const field = [type.body, styles.field, { color: t.label }];

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" scrollEnabled={false} automaticallyAdjustKeyboardInsets>
      <Text style={[type.title2, { color: t.label }]}>{signup ? "Create your account" : "Welcome back"}</Text>
      <Text style={[type.subhead, { color: t.secondary, marginTop: 4 }]}>
        {signup ? "Free for students. Connect Canvas next." : "Sign in with the email you use for Docket."}
      </Text>

      <Segmented
        style={styles.segment}
        values={["Sign in", "Create account"]}
        selectedIndex={signup ? 1 : 0}
        onChange={(e) => {
          setMode(e.nativeEvent.selectedSegmentIndex === 1 ? "signup" : "signin");
          setError(null);
        }}
        enabled={!busy}
      />

      <View style={[styles.card, { backgroundColor: t.card }]}>
        {signup ? (
          <>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={t.tertiary}
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              style={field}
            />
            <View style={[styles.sep, { backgroundColor: t.separator }]} />
          </>
        ) : null}
        <TextInput
          ref={emailRef}
          value={email}
          onChangeText={setEmail}
          autoFocus
          placeholder="Email"
          placeholderTextColor={t.tertiary}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType={signup ? "emailAddress" : "username"}
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          style={field}
        />
        <View style={[styles.sep, { backgroundColor: t.separator }]} />
        <TextInput
          ref={passwordRef}
          value={password}
          onChangeText={setPassword}
          placeholder={signup ? "Password (8 or more characters)" : "Password"}
          placeholderTextColor={t.tertiary}
          secureTextEntry
          autoComplete={signup ? "new-password" : "current-password"}
          textContentType={signup ? "newPassword" : "password"}
          passwordRules={signup ? "minlength: 8;" : undefined}
          returnKeyType="go"
          onSubmitEditing={go}
          style={field}
        />
      </View>

      {error ? <Text style={[type.subhead, styles.error, { color: t.red }]}>{error}</Text> : null}

      <GlassButton prominent title={signup ? "Create account" : "Sign in"} onPress={go} disabled={!ready} busy={busy} style={{ marginTop: 20 }} />

      {!signup ? (
        <Pressable
          onPress={() => WebBrowser.openBrowserAsync(`${DOCKET_URL}/forgot-password`, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET })}
          style={styles.link}
          hitSlop={8}
        >
          <Text style={[type.subhead, { color: t.accent, fontWeight: "600" }]}>Forgot password?</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 28 },
  segment: { marginTop: 20, height: 34 },
  card: { marginTop: 16, borderRadius: 22, borderCurve: "continuous", overflow: "hidden" },
  field: { paddingHorizontal: 16, height: 52 },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  error: { marginTop: 12, paddingHorizontal: 4 },
  link: { alignSelf: "center", marginTop: 16 },
});
