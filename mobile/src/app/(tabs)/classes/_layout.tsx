import { Stack } from "expo-router";
import { largeTitleScreen } from "../../../components/header";
import { useTheme } from "../../../lib/theme";

export default function Layout() {
  const t = useTheme();
  return (
    <Stack screenOptions={largeTitleScreen(t.accent)}>
      <Stack.Screen name="index" options={{ title: "Classes" }} />
      <Stack.Screen name="[id]" options={{ title: "", headerLargeTitle: false }} />
    </Stack>
  );
}
