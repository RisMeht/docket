import { Stack } from "expo-router";
import { useLargeTitle } from "../../../components/header";

export const unstable_settings = { initialRouteName: "index" };

// More (the website's phone More tab): every other page, one tap away.
export default function Layout() {
  const opts = useLargeTitle();
  return (
    <Stack screenOptions={opts}>
      <Stack.Screen name="index" options={{ title: "More" }} />
      <Stack.Screen name="settings" options={{ title: "Settings" }} />
    </Stack>
  );
}
