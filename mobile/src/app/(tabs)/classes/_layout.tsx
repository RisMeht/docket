import { Stack } from "expo-router";
import { largeTitleScreen } from "../../../components/header";

export default function Layout() {
  return (
    <Stack screenOptions={largeTitleScreen()}>
      <Stack.Screen name="index" options={{ title: "Classes" }} />
      <Stack.Screen name="[id]" options={{ title: "", headerLargeTitle: false }} />
    </Stack>
  );
}
