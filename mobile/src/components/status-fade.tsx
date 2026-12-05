import { StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../lib/theme";

/**
 * The strip behind the clock on screens with their own header: content
 * scrolls under a soft blur that fades out, so nothing ever collides with
 * the status bar.
 */
export function StatusFade() {
  const t = useTheme();
  const top = useSafeAreaInsets().top;
  return (
    <View pointerEvents="none" style={[styles.wrap, { height: top + 18 }]}>
      <BlurView intensity={40} tint={t.dark ? "systemChromeMaterialDark" : "systemChromeMaterialLight"} style={{ height: top }} />
      <Svg width="100%" height={18}>
        <Defs>
          <LinearGradient id="sf" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.background} stopOpacity={0.55} />
            <Stop offset="1" stopColor={t.background} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={18} fill="url(#sf)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", top: 0, left: 0, right: 0 },
});
