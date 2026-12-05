import { Stack } from "expo-router";
import { WallpaperStack } from "../../../components/wallpaper";
import { useLargeTitle } from "../../../components/header";

export const unstable_settings = { initialRouteName: "index" };

export default function Layout() {
  const opts = useLargeTitle();
  return (
    <WallpaperStack>
      <Stack screenOptions={opts}>
        <Stack.Screen name="index" options={{ title: "Rewards" }} />
        <Stack.Screen name="progress" options={{ title: "Your progress" }} />
      </Stack>
    </WallpaperStack>
  );
}
