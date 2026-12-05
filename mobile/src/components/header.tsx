import { Platform } from "react-native";
import type { ComponentProps } from "react";
import type { Stack } from "expo-router";
import { useTheme } from "../lib/theme";
import { LIQUID } from "./ui";

type Options = NonNullable<ComponentProps<typeof Stack>["screenOptions"]>;

/** Large titles that collapse into the bar as you scroll: Liquid Glass on
 * iOS 26+, the system material before that, and a tonal bar on Android.
 * Titles and buttons take Docket's own colours, never the system default. */
export function useLargeTitle(): Options {
  const t = useTheme();
  return {
    headerLargeTitle: true,
    headerTransparent: Platform.OS === "ios",
    headerBlurEffect: Platform.OS === "ios" && !LIQUID ? (t.dark ? "systemChromeMaterialDark" : "systemChromeMaterialLight") : undefined,
    headerShadowVisible: false,
    headerLargeTitleShadowVisible: false,
    headerBackButtonDisplayMode: "minimal",
    headerTintColor: t.accent,
    headerTitleStyle: { color: t.label },
    headerLargeTitleStyle: { color: t.label },
    headerStyle: Platform.OS === "android" ? { backgroundColor: t.solid } : undefined,
    contentStyle: { backgroundColor: "transparent" },
    // A firm edge under the bar, so collapsed titles and toolbar buttons
    // always read clearly over scrolling content (iOS 26).
    scrollEdgeEffects: { top: "hard" },
  };
}

/** @deprecated use useLargeTitle */
export const largeTitleScreen = () => ({ headerLargeTitle: true, headerTransparent: Platform.OS === "ios", headerShadowVisible: false, headerBackButtonDisplayMode: "minimal" as const });
