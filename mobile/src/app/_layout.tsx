import { useEffect } from "react";
import { Platform } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { StatusBar } from "expo-status-bar";
import { StoreProvider, useStore } from "../lib/store";
import { InboxProvider } from "../lib/inbox";
import { useAppearanceSync, useTheme } from "../lib/theme";
import { LIQUID } from "../components/ui";
import { Celebration } from "../components/celebration";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const { signedIn } = useStore();
  const t = useTheme();
  // Sheets, menus, pickers and keyboards follow Docket's light or dark.
  useAppearanceSync();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(t.background).catch(() => {});
  }, [t.background]);

  useEffect(() => {
    if (signedIn !== null) SplashScreen.hideAsync().catch(() => {});
  }, [signedIn]);

  if (signedIn === null) return null;

  // iOS 26+: a clear sheet is drawn in real Liquid Glass. Before iOS 26 a
  // clear sheet is simply empty (the old "black screen"), so older iOS and
  // Android get Docket's solid sheet colour.
  const sheetBg = LIQUID ? "transparent" : t.solid;
  const sheet = (detents: number[] | "fitToContents") => ({
    presentation: "formSheet" as const,
    sheetAllowedDetents: detents,
    sheetGrabberVisible: true,
    sheetCornerRadius: LIQUID ? undefined : 28,
    sheetExpandsWhenScrolledToEdge: true,
    contentStyle: { backgroundColor: sheetBg },
  });
  // Pushed pages sit over the wallpaper with a glass bar.
  const page = {
    presentation: "card" as const,
    headerShown: true,
    title: "",
    headerTransparent: Platform.OS === "ios",
    headerBackButtonDisplayMode: "minimal" as const,
    headerShadowVisible: false,
    headerTintColor: t.accent,
    headerTitleStyle: { color: t.label },
    headerStyle: Platform.OS === "android" ? { backgroundColor: t.solid } : undefined,
    headerBlurEffect: Platform.OS === "ios" && !LIQUID ? (t.dark ? ("systemChromeMaterialDark" as const) : ("systemChromeMaterialLight" as const)) : undefined,
    contentStyle: { backgroundColor: t.background },
  };

  return (
    <>
      <StatusBar style={t.dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.background }, animation: "default" }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
          <Stack.Screen name="assignment/[id]" options={page} />
          <Stack.Screen name="inbox/index" options={{ ...page, title: "Inbox", headerLargeTitle: true }} />
          <Stack.Screen name="inbox/[id]" options={page} />
          <Stack.Screen name="grades" options={{ ...page, title: "Grades", headerLargeTitle: true }} />
          <Stack.Screen name="turn-in/[id]" options={sheet([1])} />
          <Stack.Screen name="task/[id]" options={sheet([0.75, 1])} />
          <Stack.Screen name="new-task" options={sheet([0.75, 1])} />
          <Stack.Screen name="update/[id]" options={sheet([0.6, 1])} />
          <Stack.Screen name="event/[id]" options={sheet("fitToContents")} />
          <Stack.Screen name="new-message" options={sheet([1])} />
          <Stack.Screen name="lists" options={page} />
          <Stack.Screen name="catch-up" options={sheet([0.62, 1])} />
          <Stack.Screen name="plan" options={sheet([1])} />
          <Stack.Screen name="discussion" options={page} />
          <Stack.Screen name="group/[id]" options={page} />
          <Stack.Screen name="conversation/[id]" options={page} />
          <Stack.Screen name="new-topic" options={sheet([0.7, 1])} />
          <Stack.Screen name="notifications" options={sheet([0.75, 1])} />
          <Stack.Screen name="connect-canvas" options={{ ...page, presentation: "modal" }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ animation: "fade" }} />
          <Stack.Screen name="email" options={sheet("fitToContents")} />
        </Stack.Protected>
      </Stack>
      {signedIn ? <Celebration /> : null}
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
