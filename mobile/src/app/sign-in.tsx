import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Animated, Easing, Image, ImageBackground, Platform, Pressable, StyleSheet, Text, View, useColorScheme } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassView, isGlassEffectAPIAvailable } from "expo-glass-effect";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import { Icon } from "../components/icon";
import { useStore } from "../lib/store";
import { DOCKET_URL } from "../lib/api";
import { type } from "../lib/theme";

const glass = Platform.OS === "ios" && isGlassEffectAPIAvailable();

// A glimpse of what Docket does, drawn the way the app draws it.
const PREVIEW = [
  { title: "Lab report: Enzyme activity", sub: "AP Biology · 11:59 PM", color: "#34C759" },
  { title: "Reading response, Chapter 7", sub: "English 10 · 3:00 PM", color: "#FF9500" },
  { title: "Problem set 4.2", sub: "Precalculus · Tomorrow", color: "#5856D6" },
];

/** The welcome screen: Docket's horizon wallpaper, a live preview, and
 * Google first. Email sign-in and sign-up open in a sheet. */
export default function Welcome() {
  const dark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { signInGoogle } = useStore();
  const [busy, setBusy] = useState(false);
  const [rise] = useState(() => PREVIEW.map(() => new Animated.Value(0)));
  const [check] = useState(() => new Animated.Value(0));
  const [intro] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(intro, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.stagger(
          90,
          rise.map((v) => Animated.spring(v, { toValue: 1, useNativeDriver: true, damping: 16, stiffness: 140, mass: 0.9 })),
        ),
      ]),
      Animated.delay(450),
      Animated.spring(check, { toValue: 1, useNativeDriver: true, damping: 11, stiffness: 220 }),
    ]).start();
  }, [rise, check, intro]);

  const google = async () => {
    setBusy(true);
    try {
      if (await signInGoogle()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else setBusy(false);
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Couldn't sign in with Google", e instanceof Error ? e.message : "Try again in a moment.");
      setBusy(false);
    }
  };

  const ink = dark ? "#fff" : "#0b1b2b";
  const inkSoft = dark ? "rgba(255,255,255,0.72)" : "rgba(11,27,43,0.62)";
  const card = dark ? "rgba(28,32,44,0.55)" : "rgba(255,255,255,0.62)";
  const web = (path: string) => WebBrowser.openBrowserAsync(`${DOCKET_URL}${path}`, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });

  const emailLabel = (
    <>
      <Icon name="envelope.fill" size={17} tintColor={ink} />
      <Text style={[type.headline, { color: ink }]}>Continue with email</Text>
    </>
  );

  return (
    <ImageBackground source={dark ? require("../../assets/welcome-dark.jpg") : require("../../assets/welcome-light.jpg")} style={styles.fill} resizeMode="cover">
      <View style={[styles.fill, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 12 }]}>
        <Animated.View style={[styles.brand, { opacity: intro, transform: [{ translateY: intro.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
          <Image source={require("../../assets/splash-icon.png")} style={styles.logo} accessibilityIgnoresInvertColors />
          <Text style={[styles.wordmark, { color: ink }]}>Docket</Text>
          <Text style={[type.title3, styles.tagline, { color: inkSoft }]}>All your Canvas work.{"\n"}One calm place.</Text>
        </Animated.View>

        <View style={styles.preview} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {PREVIEW.map((p, i) => {
            const v = rise[i];
            const body = (
              <View style={styles.previewRow}>
                <View style={[styles.circle, { borderColor: i === 0 ? p.color : dark ? "rgba(255,255,255,0.35)" : "rgba(11,27,43,0.25)" }]}>
                  {i === 0 ? (
                    <Animated.View style={[styles.circleFill, { backgroundColor: p.color, opacity: check, transform: [{ scale: check }] }]}>
                      <Icon name="checkmark" size={12} weight="bold" tintColor="#fff" />
                    </Animated.View>
                  ) : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[type.headline, { color: ink }]}>
                    {p.title}
                  </Text>
                  <View style={styles.previewSub}>
                    <View style={[styles.dot, { backgroundColor: p.color }]} />
                    <Text style={[type.subhead, { color: inkSoft }]}>{p.sub}</Text>
                  </View>
                </View>
              </View>
            );
            return (
              <Animated.View
                key={p.title}
                style={{
                  transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [40 + i * 14, 0] }) }, { scale: 1 - i * 0.035 }],
                  opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, 1 - i * 0.18] }),
                  marginTop: i === 0 ? 0 : -6,
                  zIndex: 3 - i,
                }}
              >
                {glass ? (
                  <GlassView glassEffectStyle="regular" style={styles.previewCard}>
                    {body}
                  </GlassView>
                ) : (
                  <View style={[styles.previewCard, { backgroundColor: card }]}>{body}</View>
                )}
              </Animated.View>
            );
          })}
        </View>

        <View style={{ flex: 1 }} />

        <View style={styles.actions}>
          <Pressable
            onPress={google}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
            style={({ pressed }) => [styles.google, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}
          >
            {busy ? <ActivityIndicator color="#1f1f1f" /> : <Image source={require("../../assets/google-g.png")} style={styles.gLogo} />}
            <Text style={[type.headline, { color: "#1f1f1f" }]}>Continue with Google</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/email")}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Continue with email"
            style={({ pressed }) => [styles.secondary, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}
          >
            {glass ? (
              <GlassView isInteractive glassEffectStyle="regular" style={styles.secondaryFill}>
                {emailLabel}
              </GlassView>
            ) : (
              <View style={[styles.secondaryFill, { backgroundColor: card }]}>{emailLabel}</View>
            )}
          </Pressable>

          <Text style={[type.footnote, styles.legal, { color: inkSoft }]}>
            {"By continuing you agree to Docket's "}
            <Text onPress={() => web("/terms")} style={styles.link}>
              Terms
            </Text>
            {" and "}
            <Text onPress={() => web("/privacy")} style={styles.link}>
              Privacy Policy
            </Text>
            .
          </Text>
        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  brand: { alignItems: "center", paddingHorizontal: 32 },
  logo: { width: 72, height: 72, borderRadius: 16 },
  wordmark: { fontSize: 44, fontWeight: "800", letterSpacing: -1.2, marginTop: 16 },
  tagline: { textAlign: "center", marginTop: 6, fontWeight: "500", lineHeight: 26 },
  preview: { marginTop: 40, marginHorizontal: 28 },
  previewCard: { borderRadius: 24, borderCurve: "continuous", overflow: "hidden" },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  previewSub: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  circle: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.75, alignItems: "center", justifyContent: "center" },
  circleFill: { position: "absolute", top: -1.75, left: -1.75, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  actions: { paddingHorizontal: 24, gap: 12 },
  google: {
    height: 56,
    borderRadius: 28,
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: "#0b1b2b",
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  gLogo: { width: 20, height: 20 },
  secondary: { height: 56, borderRadius: 28 },
  secondaryFill: { flex: 1, borderRadius: 28, overflow: "hidden", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  legal: { textAlign: "center", marginTop: 6, paddingHorizontal: 12, lineHeight: 18 },
  link: { fontWeight: "600", textDecorationLine: "underline" },
});
