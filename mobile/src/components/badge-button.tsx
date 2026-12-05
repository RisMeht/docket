import { StyleSheet, Text, View } from "react-native";
import { Glass, PressScale } from "./ui";
import { Icon, type IconName } from "./icon";
import { useTheme } from "../lib/theme";

/** A round glass top-bar button (44pt) with an unread count badge. */
export function BadgeButton({ symbol, count, label, onPress }: { symbol: IconName; count: number; label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityLabel={count ? `${label}, ${count} unread` : label}>
      <Glass kind="chrome" interactive={false} r={22} style={styles.round}>
        <Icon name={symbol} size={18} tintColor={t.label} />
      </Glass>
      {count ? (
        <View style={[styles.badge, { backgroundColor: t.red, borderColor: t.solid }]} pointerEvents="none">
          <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>
            {count > 9 ? "9+" : count}
          </Text>
        </View>
      ) : null}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  round: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: -4, right: -4, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, alignItems: "center", justifyContent: "center", borderWidth: 2 },
  badgeText: { color: "#fff", fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
