import { Stack } from "expo-router";
import { WallpaperStack } from "../../../components/wallpaper";
import { useLargeTitle } from "../../../components/header";

export default function Layout() {
  return (
    <WallpaperStack>
      <Stack screenOptions={useLargeTitle()}>
        <Stack.Screen name="index" options={{ title: "Calendar" }} />
      </Stack>
    </WallpaperStack>
  );
}
