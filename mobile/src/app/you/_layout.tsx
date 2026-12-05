import { Stack } from "expo-router";
import { useLargeTitle } from "../../components/header";

// You: your account, rewards, shop, look, connections and settings.
export default function Layout() {
  const opts = useLargeTitle();
  return (
    <Stack screenOptions={opts}>
      <Stack.Screen name="index" options={{ title: "You" }} />
    </Stack>
  );
}
