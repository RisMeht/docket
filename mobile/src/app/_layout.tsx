import { useEffect } from "react";
import { Platform } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { StoreProvider, useStore } from "../lib/store";
import { InboxProvider } from "../lib/inbox";
import { useAppearanceSync, useMode, useTheme } from "../lib/theme";
import { liquidGlass } from "../components/ui";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const { signedIn } = useStore();
  const t = useTheme();
  const mode = useMode();
  // System sheets, menus and bars follow Docket's light or dark, not just the phone's.
  useAppearanceSync();

  useEffect(() => {
    if (signedIn !== null) SplashScreen.hideAsync().catch(() => {});
  }, [signedIn]);

  if (signedIn === null) return null;

  // Small sheets (forms) are clear so iOS 26 draws them in Liquid Glass.
  // Reading sheets, and every sheet before iOS 26, get Docket's thick
  // material: a clear sheet there shows nothing behind it, which is how
  // assignments used to open on black.
  const glassSheet = liquidGlass ? "transparent" : t.thick;
  const formSheet = (detents: number[] | "fitToContents", glass = false) =>
    ({
      presentation: "formSheet",
      sheetAllowedDetents: detents,
      sheetGrabberVisible: true,
      sheetCornerRadius: liquidGlass ? undefined : 28,
      contentStyle: { backgroundColor: glass ? glassSheet : t.thick },
    }) as const;

  return (
    <>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.background } }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="assignment/[id]"
            options={{
              headerShown: true,
              title: "",
              headerTransparent: Platform.OS === "ios",
              headerBackButtonDisplayMode: "minimal",
              headerTintColor: t.accent,
              headerShadowVisible: false,
            }}
          />
          <Stack.Screen name="turn-in/[id]" options={{ ...formSheet([1]), sheetExpandsWhenScrolledToEdge: true }} />
          <Stack.Screen name="task/[id]" options={formSheet("fitToContents", true)} />
          <Stack.Screen name="new-task" options={formSheet("fitToContents", true)} />
          <Stack.Screen
            name="inbox/[id]"
            options={{ headerShown: true, title: "", headerBackButtonDisplayMode: "minimal", headerTransparent: Platform.OS === "ios", headerTintColor: t.accent }}
          />
          <Stack.Screen name="update/[id]" options={{ ...formSheet([0.6, 1]), sheetExpandsWhenScrolledToEdge: true }} />
          <Stack.Screen name="you" options={{ presentation: "modal", contentStyle: { backgroundColor: t.background } }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ animation: "fade" }} />
          <Stack.Screen name="email" options={formSheet("fitToContents", true)} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <StoreProvider>
      <InboxProvider>
        <Root />
      </InboxProvider>
    </StoreProvider>
  );
}
