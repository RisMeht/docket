import { Platform } from "react-native";
import type { ComponentProps } from "react";
import type { Stack } from "expo-router";

type Options = NonNullable<ComponentProps<typeof Stack>["screenOptions"]>;

/** Large titles that collapse into the glass bar as you scroll. */
export function largeTitleScreen(): Options {
  return {
    headerLargeTitle: true,
    headerTransparent: Platform.OS === "ios",
    headerShadowVisible: false,
    headerLargeTitleShadowVisible: false,
    headerBackButtonDisplayMode: "minimal",
  };
}
