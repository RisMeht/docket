import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, type IconName } from "./icon";
import { type, useTheme } from "../lib/theme";

/** A Settings-style row: coloured icon tile, label, detail, chevron. */
export function ListRow({
  symbol,
  tile,
  label,
  detail,
  onPress,
  destructive,
  accessory = "chevron",
  children,
}: {
  symbol?: IconName;
  tile?: string;
  label: string;
  detail?: string;
  onPress?: () => void;
  destructive?: boolean;
  accessory?: "chevron" | "external" | "none";
  children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.cardPressed }]}
    >
      {symbol ? (
        <View style={[styles.tile, { backgroundColor: tile ?? t.accent }]}>
          <Icon name={symbol} size={17} tintColor="#fff" weight="medium" />
        </View>
      ) : null}
      <Text numberOfLines={1} style={[type.body, { flex: 1, color: destructive ? t.red : t.label }]}>
        {label}
      </Text>
      {children}
      {detail ? (
        <Text numberOfLines={1} style={[type.body, { color: t.secondary, maxWidth: "50%" }]}>
          {detail}
        </Text>
      ) : null}
      {onPress && accessory !== "none" ? (
        <Icon
          name={accessory === "external" ? "arrow.up.right" : "chevron.right"}
          size={13}
          weight="semibold"
          tintColor={t.tertiary}
         
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, minHeight: 52 },
  tile: { width: 30, height: 30, borderRadius: 8, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
});
