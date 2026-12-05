import { Stack } from "expo-router";
import { largeTitleScreen } from "../../components/header";
import { useTheme } from "../../lib/theme";

/** You opens as a sheet over the tabs, with its own pages inside. */
export default function Layout() {
  const t = useTheme();
  return (
    <Stack screenOptions={largeTitleScreen(t.accent)}>
      <Stack.Screen name="index" options={{ title: "You" }} />
      <Stack.Screen name="rewards" options={{ title: "Rewards" }} />
      <Stack.Screen name="appearance" options={{ title: "Themes" }} />
      <Stack.Screen name="canvas" options={{ title: "Canvas" }} />
      <Stack.Screen name="calendars" options={{ title: "Calendars" }} />
    </Stack>
  );
}
