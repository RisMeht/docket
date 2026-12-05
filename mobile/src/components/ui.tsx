import { Children, Fragment, memo, useState, type ReactNode } from "react";
import { Animated, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { GlassView, isGlassEffectAPIAvailable } from "expo-glass-effect";
import { Icon, type IconName } from "./icon";
import { radius, type, useTheme } from "../lib/theme";

/*
 * Docket's phone components. Content sits on Card (the website's regular
 * glass); a region inside a card is a Platter (never glass on glass).
 * System chrome (bars, tabs, sheets) is native and draws real Liquid Glass
 * on iOS 26; GlassPill is the one custom control that uses it.
 */

export const liquidGlass = Platform.OS === "ios" && isGlassEffectAPIAvailable();

/** Scales to 0.97 while pressed: instant feedback, like the website's .glass-control. */
export function PressScale({ onPress, onLongPress, children, style, disabled, accessibilityLabel, accessibilityHint, accessibilityRole = "button" }: {
  onPress?: () => void;
  onLongPress?: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: "button" | "link" | "tab";
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 0 }).start();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || !onPress}
      onPressIn={() => to(0.97)}
      onPressOut={() => to(1)}
      accessibilityRole={onPress ? accessibilityRole : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Content glass: frosted, a lit rim, a small soft shadow. */
export function Card({ children, style, padded = true, tint }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean; tint?: string }) {
  const t = useTheme();
  return (
    <View style={[styles.cardShadow, { shadowColor: t.shadow }, style]}>
      <View style={[styles.card, { backgroundColor: tint ?? t.card, borderColor: t.cardBorder }, padded && styles.cardPad]}>{children}</View>
    </View>
  );
}

/** A grouped list inside one card, with inset separators. */
export function ListCard({ children, style, inset = 16 }: { children: ReactNode; style?: StyleProp<ViewStyle>; inset?: number }) {
  const t = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  if (items.length === 0) return null;
  return (
    <Card padded={false} style={style}>
      {items.map((child, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={[styles.sep, { backgroundColor: t.separator, marginLeft: inset }]} /> : null}
          {child}
        </Fragment>
      ))}
    </Card>
  );
}

export function Platter({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[styles.platter, { backgroundColor: t.platter }, style]}>{children}</View>;
}

/** A section heading over cards: title, an optional count and action. */
export function SectionHeader({ title, count, action, onAction, color }: { title: string; count?: number; action?: string; onAction?: () => void; color?: string }) {
  const t = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[type.title3, { color: color ?? t.label, fontWeight: "700", flexShrink: 1 }]} accessibilityRole="header" numberOfLines={1}>
        {title}
        {count != null ? <Text style={{ color: t.tertiary, fontWeight: "600" }}>{`  ${count}`}</Text> : null}
      </Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button" style={styles.sectionAction}>
          <Text style={[type.subhead, { color: t.accent, fontWeight: "600" }]}>{action}</Text>
          <Icon name="chevron.right" size={11} weight="bold" tintColor={t.accent} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A small status chip: Missing, Late, Turned in, 18/20. */
export function Pill({ label, color, symbol, filled }: { label: string; color: string; symbol?: IconName; filled?: boolean }) {
  return (
    <View style={[styles.pill, { backgroundColor: filled ? color : withAlpha(color, 0.14) }]}>
      {symbol ? <Icon name={symbol} size={10} weight="bold" tintColor={filled ? "#fff" : color} /> : null}
      <Text style={[styles.pillText, { color: filled ? "#fff" : color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** A progress ring (Activity-style), for the day, a level, a grade. */
export const Ring = memo(function Ring({ size, stroke = 6, progress, color, track, children }: { size: number; stroke?: number; progress: number; color: string; track?: string; children?: ReactNode }) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? t.fill} strokeWidth={stroke} fill="none" />
        {p > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - p)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
});

/** A thin progress bar. */
export function Bar({ progress, color, height = 6 }: { progress: number; color: string; height?: number }) {
  const t = useTheme();
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: t.fill, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

/** A coloured symbol tile, like Settings. */
export function IconTile({ symbol, color, size = 30 }: { symbol: IconName; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.27, borderCurve: "continuous", backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
      <Icon name={symbol} size={size * 0.56} tintColor="#fff" weight="medium" />
    </View>
  );
}

/** A tappable row inside a ListCard. */
export function Row({ symbol, tile, title, subtitle, detail, onPress, destructive, accessory = "chevron", trailing }: {
  symbol?: IconName;
  tile?: string;
  title: string;
  subtitle?: string;
  detail?: string;
  onPress?: () => void;
  destructive?: boolean;
  accessory?: "chevron" | "external" | "none";
  trailing?: ReactNode;
}) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? "button" : undefined} style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.platter }]}>
      {symbol ? <IconTile symbol={symbol} color={tile ?? t.accent} /> : null}
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={1} style={[type.body, { color: destructive ? t.red : t.label }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={2} style={[type.footnote, { color: t.secondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {detail ? (
        <Text numberOfLines={1} style={[type.body, type.num, { color: t.secondary, maxWidth: "45%" }]}>
          {detail}
        </Text>
      ) : null}
      {onPress && accessory !== "none" ? <Icon name={accessory === "external" ? "arrow.up.right" : "chevron.right"} size={13} weight="semibold" tintColor={t.tertiary} /> : null}
    </Pressable>
  );
}

/**
 * A capsule button. On iOS 26 it is real interactive Liquid Glass (tinted
 * for the one primary action); elsewhere a solid capsule.
 */
export function GlassPill({ title, symbol, onPress, prominent, small, disabled, style, color }: {
  title?: string;
  symbol?: IconName;
  onPress: () => void;
  prominent?: boolean;
  small?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  color?: string;
}) {
  const t = useTheme();
  const tint = color ?? t.accent;
  const fg = prominent ? (color ? "#fff" : t.onAccent) : t.label;
  const h = small ? 36 : 48;
  const inner = (
    <View style={[styles.pillInner, { paddingHorizontal: title ? (small ? 14 : 18) : 0, width: title ? undefined : h }]}>
      {symbol ? <Icon name={symbol} size={small ? 14 : 16} weight="semibold" tintColor={fg} /> : null}
      {title ? <Text style={[small ? type.subhead : type.headline, { color: fg, fontWeight: "600" }]}>{title}</Text> : null}
    </View>
  );
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [{ height: h, borderRadius: h / 2, opacity: disabled ? 0.45 : 1 }, style, !liquidGlass && pressed && { transform: [{ scale: 0.97 }] }]}
    >
      {liquidGlass ? (
        <GlassView isInteractive glassEffectStyle="regular" tintColor={prominent ? tint : undefined} style={[styles.pillFill, { borderRadius: h / 2 }]}>
          {inner}
        </GlassView>
      ) : (
        <View style={[styles.pillFill, { borderRadius: h / 2, backgroundColor: prominent ? tint : t.fill }]}>{inner}</View>
      )}
    </Pressable>
  );
}

/** A big number with a short label. */
export function Stat({ value, label, color, symbol }: { value: string; label: string; color?: string; symbol?: IconName }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, gap: 2 }} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        {symbol ? <Icon name={symbol} size={15} tintColor={color ?? t.label} weight="semibold" /> : null}
        <Text style={[styles.statValue, type.rounded, { color: color ?? t.label }]}>{value}</Text>
      </View>
      <Text numberOfLines={1} style={[type.footnote, { color: t.secondary, fontWeight: "500" }]}>
        {label}
      </Text>
    </View>
  );
}

export function withAlpha(hex: string, a: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

const styles = StyleSheet.create({
  cardShadow: { borderRadius: radius.xl, shadowOpacity: 1, shadowRadius: 14, shadowOffset: { width: 0, height: 4 } },
  card: { borderRadius: radius.xl, borderCurve: "continuous", borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  cardPad: { padding: 16 },
  platter: { borderRadius: radius.md, borderCurve: "continuous", padding: 12 },
  sep: { height: StyleSheet.hairlineWidth },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4, marginBottom: 10, gap: 12 },
  sectionAction: { flexDirection: "row", alignItems: "center", gap: 3 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, height: 22, borderRadius: 11, alignSelf: "flex-start" },
  pillText: { fontSize: 12, fontWeight: "600", letterSpacing: -0.1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, minHeight: 52, paddingVertical: 10 },
  pillFill: { flex: 1, overflow: "hidden", justifyContent: "center" },
  pillInner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, height: "100%" },
  statValue: { fontSize: 24, fontWeight: "700", letterSpacing: -0.3 },
});
