import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../lib/theme";

/** Docket's content glass for phones: a translucent card with a bright rim
 * and a soft shadow, over the wallpaper. Like the website on phones, it
 * skips live blur so scrolling stays smooth. */
export function GlassCard({ children, style, tint }: { children: ReactNode; style?: StyleProp<ViewStyle>; tint?: string }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: tint ?? t.card, borderColor: t.cardBorder, shadowColor: t.dark ? "#000" : "#1e2a44", shadowOpacity: t.dark ? 0.35 : 0.08 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, borderCurve: "continuous", borderWidth: StyleSheet.hairlineWidth, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
});
