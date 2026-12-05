import { useEffect } from "react";
import { Appearance, Platform } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { StoreProvider, useStore } from "../lib/store";
import { InboxProvider } from "../lib/inbox";
import { useTheme } from "../lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const { signedIn, me } = useStore();
  const t = useTheme();
  const look = me?.look;
  const forced = look && !look.auto && look.theme ? look.theme : "auto";

  // Native UI (sheets, glass, menus, keyboards) must use the same light or
  // dark as Docket's colours. When the phone was dark and the student's
  // Docket theme light, sheets drew dark glass under dark text: the "black
  // assignment screen".
  useEffect(() => {
    Appearance.setColorScheme?.(forced);
  }, [forced]);

  useEffect(() => {
    if (signedIn !== null) SplashScreen.hideAsync().catch(() => {});
  }, [signedIn]);

  if (signedIn === null) return null;

  // iOS 26 draws sheets in Liquid Glass when their background is clear;
  // Android gets a solid card colour.
  const sheetBg = Platform.OS === "ios" ? "transparent" : t.solid;

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.background } }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="assignment/[id]"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [0.6, 1],
              sheetGrabberVisible: true,
              sheetExpandsWhenScrolledToEdge: true,
              contentStyle: { backgroundColor: sheetBg },
            }}
          />
          <Stack.Screen
            name="turn-in/[id]"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [1],
              sheetGrabberVisible: true,
              contentStyle: { backgroundColor: sheetBg },
            }}
          />
          <Stack.Screen
            name="task/[id]"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: "fitToContents",
              sheetGrabberVisible: true,
              contentStyle: { backgroundColor: sheetBg },
            }}
          />
          <Stack.Screen
            name="inbox/[id]"
            options={{ presentation: "card", headerShown: true, title: "", headerBackButtonDisplayMode: "minimal", headerTransparent: Platform.OS === "ios" }}
          />
          <Stack.Screen
            name="update/[id]"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [0.6, 1],
              sheetGrabberVisible: true,
              sheetExpandsWhenScrolledToEdge: true,
              contentStyle: { backgroundColor: sheetBg },
            }}
          />
          <Stack.Screen
            name="you"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [1],
              sheetGrabberVisible: true,
              contentStyle: { backgroundColor: sheetBg },
            }}
          />
          <Stack.Screen
            name="connect-canvas"
            options={{ presentation: "modal", headerTransparent: Platform.OS === "ios", headerBackButtonDisplayMode: "minimal", contentStyle: { backgroundColor: sheetBg } }}
          />
          <Stack.Screen
            name="new-task"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: "fitToContents",
              sheetGrabberVisible: true,
              contentStyle: { backgroundColor: sheetBg },
            }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ animation: "fade" }} />
          <Stack.Screen
            name="email"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: "fitToContents",
              sheetGrabberVisible: true,
              contentStyle: { backgroundColor: sheetBg },
            }}
          />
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
