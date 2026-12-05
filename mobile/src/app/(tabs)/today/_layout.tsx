import { Stack } from "expo-router";
import { WallpaperStack } from "../../../components/wallpaper";

// Today draws its own greeting bar instead of a navigation bar.
export default function Layout() {
  return (
    <WallpaperStack>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "transparent" },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Today" }} />
      </Stack>
    </WallpaperStack>
  );
}
