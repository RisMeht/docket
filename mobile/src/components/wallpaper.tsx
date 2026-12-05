import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { Image } from "expo-image";
import { useMode, useScene } from "../lib/theme";
import { wallpaperUrl } from "../lib/look";

const FALLBACK = { light: require("../../assets/welcome-light.jpg"), dark: require("../../assets/welcome-dark.jpg") };

/** The student's Docket wallpaper, behind a screen. Cached on disk, so it
 * draws instantly after the first launch; Horizon shows until it loads. */
export function Wallpaper() {
  const mode = useMode();
  const scene = useScene();
  const url = wallpaperUrl(scene, mode);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image
        source={url ? { uri: url } : FALLBACK[mode]}
        placeholder={FALLBACK[mode]}
        placeholderContentFit="cover"
        contentFit="cover"
        cachePolicy="disk"
        transition={250}
        style={StyleSheet.absoluteFill}
        accessible={false}
      />
    </View>
  );
}

/** A tab's stack with the wallpaper drawn once behind it, so a tab's
 * first screen can be its bare scroll view (see Backdrop `bare`). */
export function WallpaperStack({ children }: { children: React.ReactNode }) {
  const dark = useMode() === "dark";
  const base = dark ? DarkTheme : DefaultTheme;
  // The stack's own container takes the navigation theme's background, so
  // it is made clear here to let the wallpaper show through.
  const theme = useMemo(() => ({ ...base, colors: { ...base.colors, background: "transparent" } }), [base]);
  return (
    <View style={{ flex: 1 }}>
      <Wallpaper />
      <ThemeProvider value={theme}>{children}</ThemeProvider>
    </View>
  );
}

/** A full screen with the wallpaper behind it. A tab's first screen passes
 * `bare`: its tab draws the wallpaper (WallpaperStack), so the scroll view
 * is the screen's very first view, which iOS needs to collapse the large
 * title as you scroll instead of leaving it over the content. Pushed
 * screens draw their own, so they stay opaque while sliding in. */
export function Backdrop({ children, bare }: { children: React.ReactNode; bare?: boolean }) {
  if (bare) return <>{children}</>;
  return (
    <View style={{ flex: 1 }}>
      <Wallpaper />
      {children}
    </View>
  );
}
