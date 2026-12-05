import { Stack } from "expo-router";
import { WallpaperStack } from "../../../components/wallpaper";
import { useLargeTitle } from "../../../components/header";

export default function Layout() {
  return (
    <WallpaperStack>
      <Stack screenOptions={useLargeTitle()}>
        <Stack.Screen name="index" options={{ title: "Classes" }} />
        <Stack.Screen name="[id]" options={{ title: "", headerLargeTitle: false, headerTintColor: "#fff", statusBarStyle: "light" }} />
        <Stack.Screen name="page" options={{ title: "", headerLargeTitle: false }} />
      </Stack>
    </WallpaperStack>
  );
}
