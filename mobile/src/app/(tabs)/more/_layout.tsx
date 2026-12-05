import { Stack } from "expo-router";
import { WallpaperStack } from "../../../components/wallpaper";
import { useLargeTitle } from "../../../components/header";

export const unstable_settings = { initialRouteName: "index" };

// More (the website's phone More tab): every other page, one tap away.
export default function Layout() {
  const opts = useLargeTitle();
  return (
    <WallpaperStack>
      <Stack screenOptions={opts}>
        <Stack.Screen name="index" options={{ title: "More" }} />
        <Stack.Screen name="settings" options={{ title: "Settings" }} />
        <Stack.Screen name="account" options={{ title: "Account" }} />
        <Stack.Screen name="appearance" options={{ title: "Customize Docket" }} />
        <Stack.Screen name="calendars" options={{ title: "Calendars" }} />
        <Stack.Screen name="canvas" options={{ title: "Canvas" }} />
        <Stack.Screen name="files" options={{ title: "My files" }} />
        <Stack.Screen name="flashcards" options={{ title: "Flashcards" }} />
        <Stack.Screen name="focus" options={{ title: "Focus" }} />
        <Stack.Screen name="friends" options={{ title: "Friends" }} />
        <Stack.Screen name="help" options={{ title: "Help" }} />
        <Stack.Screen name="hidden" options={{ title: "Hidden" }} />
        <Stack.Screen name="insights" options={{ title: "Insights" }} />
        <Stack.Screen name="invite" options={{ title: "Invite friends" }} />
        <Stack.Screen name="league" options={{ title: "League" }} />
        <Stack.Screen name="lists" options={{ title: "Lists" }} />
        <Stack.Screen name="note" options={{ title: "Note" }} />
        <Stack.Screen name="notes" options={{ title: "Notes" }} />
        <Stack.Screen name="notifications" options={{ title: "Notifications" }} />
        <Stack.Screen name="rewards" options={{ title: "Rewards" }} />
        <Stack.Screen name="shop" options={{ title: "Shop" }} />
        <Stack.Screen name="style" options={{ title: "Style" }} />
        <Stack.Screen name="workspaces" options={{ title: "Groups" }} />
      </Stack>
    </WallpaperStack>
  );
}
