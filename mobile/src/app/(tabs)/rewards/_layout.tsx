import { Stack } from "expo-router";
import { useLargeTitle } from "../../../components/header";

export const unstable_settings = { initialRouteName: "index" };

// Rewards tab: progress, the Shop, the Locker and the League.
export default function Layout() {
  return (
    <Stack screenOptions={useLargeTitle()}>
      <Stack.Screen name="index" options={{ title: "Rewards" }} />
      <Stack.Screen name="shop" options={{ title: "Shop" }} />
      <Stack.Screen name="style" options={{ title: "Locker" }} />
      <Stack.Screen name="league" options={{ title: "League" }} />
    </Stack>
  );
}
