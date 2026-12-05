import { Stack } from "expo-router";
import { useLargeTitle } from "../../../components/header";

export default function Layout() {
  return (
    <Stack screenOptions={useLargeTitle()}>
      <Stack.Screen name="index" options={{ title: "Classes" }} />
      <Stack.Screen name="[id]" options={{ title: "", headerLargeTitle: false }} />
      <Stack.Screen name="page" options={{ title: "", headerLargeTitle: false }} />
    </Stack>
  );
}
