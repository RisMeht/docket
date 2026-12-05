import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useStore } from "../lib/store";
import { useMode } from "../lib/theme";
import { wallpaperUrl } from "../lib/look";

const FALLBACK = { light: require("../../assets/welcome-light.jpg"), dark: require("../../assets/welcome-dark.jpg") };

/** The student's Docket wallpaper, behind a screen. Cached on disk, so it
 * draws instantly after the first launch; Horizon shows until it loads. */
export function Wallpaper() {
  const mode = useMode();
  const scene = useStore().me?.look?.scene;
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

/** A full screen with the wallpaper behind it. */
export function Backdrop({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      <Wallpaper />
      {children}
    </View>
  );
}
