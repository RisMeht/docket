import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { GlassView, isGlassEffectAPIAvailable } from "expo-glass-effect";
import { Icon, type IconName } from "./icon";
import { type, useTheme } from "../lib/theme";

const glass = Platform.OS === "ios" && isGlassEffectAPIAvailable();

/** A capsule button. On iOS 26 it is real interactive Liquid Glass (tinted
 * for the primary action); elsewhere a solid capsule. */
export function GlassButton({
  title,
  symbol,
  onPress,
  prominent,
  disabled,
  busy,
  style,
}: {
  title: string;
  symbol?: IconName;
  onPress: () => void;
  prominent?: boolean;
  disabled?: boolean;
  busy?: boolean;
  style?: ViewStyle;
}) {
  const t = useTheme();
  const fg = prominent ? t.onAccent : t.label;
  const inner = (
    <View style={styles.inner}>
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {symbol ? <Icon name={symbol} size={17} weight="semibold" tintColor={fg} /> : null}
          <Text style={[type.headline, { color: fg }]}>{title}</Text>
        </>
      )}
    </View>
  );

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || busy }}
      style={({ pressed }) => [styles.base, style, { opacity: disabled ? 0.45 : 1 }, !glass && pressed && { transform: [{ scale: 0.97 }] }]}
    >
      {glass ? (
        <GlassView isInteractive glassEffectStyle="regular" tintColor={prominent ? t.accent : undefined} style={styles.fill}>
          {inner}
        </GlassView>
      ) : (
        <View style={[styles.fill, { backgroundColor: prominent ? t.accent : t.fill }]}>{inner}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { height: 52, borderRadius: 26 },
  fill: { flex: 1, borderRadius: 26, overflow: "hidden", justifyContent: "center" },
  inner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 20 },
});
