import { Platform } from "react-native";
import type { ComponentProps } from "react";
import { Stack, router } from "expo-router";

type Options = NonNullable<ComponentProps<typeof Stack>["screenOptions"]>;

/** Large titles that collapse into the system bar as you scroll (Liquid
 * Glass on iOS 26), with Docket's accent on back buttons and actions. */
export function largeTitleScreen(tint?: string): Options {
  return {
    headerLargeTitle: true,
    headerTransparent: Platform.OS === "ios",
    headerShadowVisible: false,
    headerLargeTitleShadowVisible: false,
    headerBackButtonDisplayMode: "minimal",
    headerTintColor: tint,
    contentStyle: { backgroundColor: "transparent" },
  };
}

/**
 * The buttons at the top right of each tab: an optional +, and your profile,
 * which opens You (rewards, themes, connections, settings) the way the App
 * Store and Music open your account.
 */
export function TabToolbar({ onAdd, addLabel = "New task" }: { onAdd?: () => void; addLabel?: string }) {
  return (
    <Stack.Toolbar placement="right">
      {onAdd ? <Stack.Toolbar.Button icon="plus" accessibilityLabel={addLabel} onPress={onAdd} /> : null}
      <Stack.Toolbar.Button icon="person.crop.circle" accessibilityLabel="You" onPress={() => router.push("/you")} />
    </Stack.Toolbar>
  );
}

/** Closes the You sheet. */
export function CloseButton() {
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button icon="xmark" accessibilityLabel="Close" onPress={() => router.back()} />
    </Stack.Toolbar>
  );
}
