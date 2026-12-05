import { useRef, useState, type ComponentRef } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import { GlassButton } from "../components/glass-button";
import { useStore } from "../lib/store";
import { DOCKET_URL } from "../lib/api";
import { type, useTheme } from "../lib/theme";

export default function SignIn() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { signIn } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const go = async () => {
    if (!email.trim() || !password) return;
    setBusy(true);
    try {
      await signIn(email, password);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Couldn't sign in", e instanceof Error ? e.message : "Check your email and password.");
      setBusy(false);
    }
  };

  const web = (path: string) => WebBrowser.openBrowserAsync(`${DOCKET_URL}${path}`, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: t.background }}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Image source={require("../../assets/splash-icon.png")} style={styles.logo} accessibilityIgnoresInvertColors />
        <Text style={[type.largeTitle, { color: t.label, textAlign: "center", marginTop: 20 }]}>Docket</Text>
        <Text style={[type.callout, { color: t.secondary, textAlign: "center", marginTop: 6 }]}>Your Canvas work, calm and in one place.</Text>

        <View style={[styles.card, { backgroundColor: t.card }]}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={t.tertiary}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            style={[type.body, styles.field, { color: t.label }]}
          />
          <View style={[styles.sep, { backgroundColor: t.separator }]} />
          <TextInput
            ref={passwordRef}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={t.tertiary}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={go}
            style={[type.body, styles.field, { color: t.label }]}
          />
        </View>

        <GlassButton prominent title="Sign in" onPress={go} disabled={!email.trim() || !password} busy={busy} style={{ marginTop: 20 }} />

        <Pressable onPress={() => web("/forgot-password")} style={styles.link} hitSlop={8}>
          <Text style={[type.subhead, { color: t.accent, fontWeight: "600" }]}>Forgot password?</Text>
        </Pressable>

        <View style={{ flex: 1 }} />
        <Text style={[type.footnote, { color: t.secondary, textAlign: "center", marginTop: 32 }]}>
          Signed up with Google? Set a password with Forgot password, then sign in here. Google sign-in is coming to the app.
        </Text>
        <Pressable onPress={() => web("/signup")} style={styles.link} hitSlop={8}>
          <Text style={[type.subhead, { color: t.secondary }]}>
            New to Docket? <Text style={{ color: t.accent, fontWeight: "600" }}>Create an account</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24 },
  logo: { width: 88, height: 88, alignSelf: "center" },
  card: { marginTop: 36, borderRadius: 22, borderCurve: "continuous", overflow: "hidden" },
  field: { paddingHorizontal: 16, height: 52 },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  link: { alignSelf: "center", marginTop: 16 },
});
