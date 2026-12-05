import { Children, Fragment, isValidElement, useEffect, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { ScrollView } from "react-native";
import { GlassContainer, GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Svg, { Circle } from "react-native-svg";
import { Icon, type IconName } from "./icon";
import { inkOn, radius, soft, type, useTheme, type Theme } from "../lib/theme";

/*
 * Docket's material system for phones.
 *
 * iOS 26 and later: Apple's real Liquid Glass (UIGlassEffect through
 * expo-glass-effect), lightly tinted so text stays crisp over any wallpaper.
 * Older iOS: the system's thick material blur (UIVisualEffectView).
 * Android: a solid tonal surface with Material elevation, no fake glass.
 *
 * Glass goes on surfaces, not on every element: one panel holds a whole
 * group of rows, and nothing inside a panel is glass again.
 */

export const LIQUID = Platform.OS === "ios" && isLiquidGlassAvailable();

type GlassProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Corner radius; glass needs it on the view itself. */
  r?: number;
  /** "panel" for content you read, "chrome" for floating controls. */
  kind?: "panel" | "chrome";
  /** Responds to touch with the glass shimmer (buttons). */
  interactive?: boolean;
  /** Colour the glass (a prominent button, a selected chip). */
  tint?: string;
  pointerEvents?: "box-none" | "none" | "auto";
};

export function Glass({ children, style, r = radius.xl, kind = "panel", interactive, tint, pointerEvents }: GlassProps) {
  const t = useTheme();
  if (LIQUID && !interactive) {
    // Glass as a background layer, not a container: a GlassView that holds
    // its children keeps its first height when they change under Fabric.
    const shape = { borderRadius: r, borderCurve: "continuous" as const };
    return (
      <View pointerEvents={pointerEvents} style={[shape, style]}>
        <GlassView
          glassEffectStyle={kind === "chrome" && !tint ? "clear" : "regular"}
          colorScheme={t.mode}
          tintColor={tint ?? (kind === "panel" ? t.glassTint : undefined)}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, shape]}
        />
        {children}
      </View>
    );
  }
  if (LIQUID) {
    return (
      <GlassView
        glassEffectStyle={kind === "chrome" && !tint ? "clear" : "regular"}
        colorScheme={t.mode}
        tintColor={tint ?? (kind === "panel" ? t.glassTint : undefined)}
        isInteractive={interactive}
        pointerEvents={pointerEvents}
        style={[{ borderRadius: r, borderCurve: "continuous" }, style]}
      >
        {children}
      </GlassView>
    );
  }
  if (Platform.OS === "ios") {
    return (
      <View pointerEvents={pointerEvents} style={[{ borderRadius: r, borderCurve: "continuous", overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, borderColor: t.cardBorder }, style]}>
        <BlurView intensity={kind === "chrome" ? 60 : 80} tint={t.dark ? "systemThickMaterialDark" : "systemThickMaterialLight"} style={StyleSheet.absoluteFill} />
        {tint ? <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} /> : null}
        {children}
      </View>
    );
  }
  return (
    <View
      pointerEvents={pointerEvents}
      style={[
        { borderRadius: r, backgroundColor: tint ?? (kind === "chrome" ? t.elevated : t.card), elevation: kind === "chrome" ? 4 : 1, borderWidth: StyleSheet.hairlineWidth, borderColor: t.cardBorder },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Glass shapes near each other melt together (iOS 26); a row elsewhere. */
export function GlassGroup({ children, spacing = 8, style }: { children: ReactNode; spacing?: number; style?: StyleProp<ViewStyle> }) {
  if (LIQUID) return <GlassContainer spacing={spacing} style={[styles.groupRow, { gap: spacing }, style]}>{children}</GlassContainer>;
  return <View style={[styles.groupRow, { gap: spacing }, style]}>{children}</View>;
}

/** Text that always takes a theme colour, never the system's black. */
export function T({ v = "body", c, style, ...rest }: TextProps & { v?: keyof typeof type; c?: keyof Theme | (string & {}) }) {
  const t = useTheme();
  const color = c ? ((t as Record<string, unknown>)[c] as string) ?? c : t.label;
  return <Text {...rest} style={[type[v] as TextStyle, { color }, style]} />;
}

/** A spring press: scales down while held, with a light tap. */
export function PressScale({ children, style, onPress, haptic = true, scaleTo = 0.97, disabled, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; haptic?: boolean; scaleTo?: number; children: ReactNode }) {
  const [s] = useState(() => new Animated.Value(1));
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 40, bounciness: v === 1 ? 6 : 0 }).start();
  // Layout keys sit on the Pressable so flex and width behave as written.
  const flat = StyleSheet.flatten(style) ?? {};
  const outer: ViewStyle = {};
  const inner: ViewStyle = {};
  for (const [k, v] of Object.entries(flat)) ((/^(flex|width|minWidth|maxWidth|alignSelf|margin|position|top|left|right|bottom|zIndex)/.test(k) ? outer : inner) as Record<string, unknown>)[k] = v;
  return (
    <Pressable
      {...rest}
      style={outer}
      disabled={disabled}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onPress={(e) => {
        if (haptic) Haptics.selectionAsync();
        onPress?.(e);
      }}
    >
      <Animated.View style={[inner, outer.flex != null || outer.flexGrow != null || outer.width != null ? { flexGrow: 1 } : null, { transform: [{ scale: s }] }, disabled && { opacity: 0.45 }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** A content panel. */
export function Card({ children, style, pad = 16, onPress, r = radius.xl, tint }: { children: ReactNode; style?: StyleProp<ViewStyle>; pad?: number; onPress?: () => void; r?: number; tint?: string }) {
  const body = (
    <Glass r={r} tint={tint} style={[{ padding: pad }, !onPress && style]}>
      {children}
    </Glass>
  );
  return onPress ? (
    <PressScale onPress={onPress} style={style} scaleTo={0.985}>
      {body}
    </PressScale>
  ) : (
    body
  );
}

/** One panel holding a group of rows, with inset separators. */
export function ListCard({ children, inset = 16, style }: { children: ReactNode; inset?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const items = Children.toArray(children).filter((c) => isValidElement(c));
  return (
    <Glass style={[{ overflow: "hidden" }, style]}>
      {items.map((c, i) => (
        <Fragment key={(isValidElement(c) && c.key) || i}>
          {i > 0 ? <View style={{ height: StyleSheet.hairlineWidth, marginLeft: inset, backgroundColor: t.separator }} /> : null}
          {c}
        </Fragment>
      ))}
    </Glass>
  );
}

/** A heading above a group, with an optional action on the right. */
export function SectionHeader({ title, action, onAction, style, count }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle>; count?: number }) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, flex: 1 }}>
        <T v="title2" accessibilityRole="header">
          {title}
        </T>
        {count != null ? <T v="subhead" c="secondary" style={type.num}>{count}</T> : null}
      </View>
      {action && onAction ? (
        <Pressable hitSlop={12} onPress={onAction} accessibilityRole="button">
          <T v="subhead" c="accent" style={{ fontWeight: "600" }}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A small status chip. */
export function Pill({ label, color, symbol, solid }: { label: string; color: string; symbol?: IconName; solid?: boolean }) {
  return (
    <View style={[styles.pill, { backgroundColor: solid ? color : soft(color, 0.15) }]}>
      {symbol ? <Icon name={symbol} size={10} weight="bold" tintColor={solid ? inkOn(color) : color} /> : null}
      <Text style={[type.caption2, { color: solid ? inkOn(color) : color, fontWeight: "700" }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** A rounded-square symbol tile, Settings-style. */
export function IconTile({ symbol, color, size = 30 }: { symbol: IconName; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.28, borderCurve: "continuous", backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
      <Icon name={symbol} size={size * 0.55} tintColor={inkOn(color)} weight="semibold" />
    </View>
  );
}

/** A settings-style row: tile, title and subtitle, value, accessory. */
export function Row({
  symbol,
  tile,
  title,
  subtitle,
  value,
  accessory = "chevron",
  onPress,
  destructive,
  right,
}: {
  symbol?: IconName;
  tile?: string;
  title: string;
  subtitle?: string | null;
  value?: string | null;
  accessory?: "chevron" | "external" | "none" | "check";
  onPress?: () => void;
  destructive?: boolean;
  right?: ReactNode;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.platter }]}
    >
      {symbol ? <IconTile symbol={symbol} color={tile ?? t.accent} /> : null}
      <View style={{ flex: 1, gap: 1 }}>
        <T v="body" c={destructive ? "red" : "label"} numberOfLines={1}>
          {title}
        </T>
        {subtitle ? (
          <T v="footnote" c="secondary" numberOfLines={2}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {value ? (
        <T v="body" c="secondary" numberOfLines={1} style={{ maxWidth: "45%" }}>
          {value}
        </T>
      ) : null}
      {right}
      {accessory === "chevron" && onPress ? <Icon name="chevron.right" size={13} weight="semibold" tintColor={t.tertiary} /> : null}
      {accessory === "external" ? <Icon name="arrow.up.right" size={13} weight="semibold" tintColor={t.tertiary} /> : null}
      {accessory === "check" ? <Icon name="checkmark" size={15} weight="bold" tintColor={t.accent} /> : null}
    </Pressable>
  );
}

/** A progress ring. */
export function Ring({ value, size = 56, stroke = 6, color, track, children }: { value: number; size?: number; stroke?: number; color: string; track?: string; children?: ReactNode }) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? t.fill} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - v)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

/** A horizontal progress bar that eases to its value. */
export function Bar({ value, color, height = 8, track }: { value: number; color: string; height?: number; track?: string }) {
  const t = useTheme();
  const [w] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(w, { toValue: Math.max(0, Math.min(1, value)), duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value, w]);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track ?? t.fill, overflow: "hidden" }}>
      <Animated.View style={{ height, borderRadius: height / 2, backgroundColor: color, width: w.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
    </View>
  );
}

/** Glass button: a capsule on the material, prominent ones tinted with the accent. */
export function GlassButton({
  title,
  symbol,
  onPress,
  prominent,
  destructive,
  disabled,
  busy,
  style,
  small,
  color,
}: {
  title: string;
  symbol?: IconName;
  onPress: () => void;
  prominent?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  color?: string;
}) {
  const t = useTheme();
  const fill = color ?? (destructive ? t.red : t.accent);
  const fg = prominent ? inkOn(fill) : destructive ? t.red : color ?? t.label;
  const h = small ? 36 : 48;
  return (
    <PressScale onPress={onPress} disabled={disabled || busy} style={style} accessibilityRole="button" accessibilityLabel={title}>
      <Glass kind="chrome" interactive r={h / 2} tint={prominent ? fill : undefined} style={[styles.button, { height: h, paddingHorizontal: small ? 14 : 20 }, !LIQUID && prominent && { backgroundColor: fill }]}>
        {busy ? <ActivityIndicator color={fg} /> : symbol ? <Icon name={symbol} size={small ? 14 : 16} weight="semibold" tintColor={fg} /> : null}
        <Text style={[small ? type.subhead : type.headline, { color: fg, fontWeight: "600" }]} numberOfLines={1}>
          {title}
        </Text>
      </Glass>
    </PressScale>
  );
}

/** A round glass icon button, 44pt so it's easy to hit. */
export function IconButton({ symbol, onPress, label, tint, color, size = 44 }: { symbol: IconName; onPress: () => void; label: string; tint?: string; color?: string; size?: number }) {
  const t = useTheme();
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <Glass kind="chrome" interactive r={size / 2} tint={tint} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Icon name={symbol} size={size * 0.42} weight="semibold" tintColor={color ?? (tint ? inkOn(tint) : t.label)} />
      </Glass>
    </PressScale>
  );
}

/** A choice chip; selected chips fill with the accent. */
export function Chip({ label, on, onPress, symbol, color }: { label: string; on?: boolean; onPress: () => void; symbol?: IconName; color?: string }) {
  const t = useTheme();
  const c = color ?? t.accent;
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      style={({ pressed }) => [styles.chip, { backgroundColor: on ? c : t.fill, opacity: pressed ? 0.75 : 1 }]}
    >
      {symbol ? <Icon name={symbol} size={13} weight="semibold" tintColor={on ? inkOn(c) : color ?? t.label} /> : null}
      <Text style={[type.subhead, { color: on ? inkOn(c) : t.label, fontWeight: on ? "600" : "500" }]}>{label}</Text>
    </Pressable>
  );
}

/** A soft pulsing placeholder while something loads. */
export function Skeleton({ width = "100%", height = 14, r = 7, style }: { width?: number | `${number}%`; height?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const [o] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [o]);
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: t.fillStrong, opacity: o }, style]} />;
}

/** An empty or error state inside a panel. */
export function EmptyState({ symbol, title, body, action, onAction }: { symbol: IconName; title: string; body?: string; action?: string; onAction?: () => void }) {
  const t = useTheme();
  return (
    <Card style={{ alignItems: "center" }} pad={28}>
      <View style={{ alignItems: "center", gap: 10 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.accentSoft, alignItems: "center", justifyContent: "center" }}>
          <Icon name={symbol} size={26} tintColor={t.accent} weight="semibold" />
        </View>
        <T v="headline" style={{ textAlign: "center" }}>
          {title}
        </T>
        {body ? (
          <T v="subhead" c="secondary" style={{ textAlign: "center", maxWidth: 280 }}>
            {body}
          </T>
        ) : null}
        {action && onAction ? <GlassButton small title={action} onPress={onAction} style={{ marginTop: 6 }} /> : null}
      </View>
    </Card>
  );
}

/** A big number with a caption, for stat strips. */
export function Stat({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <T v="title2" c={color ?? "label"} style={[type.rounded, { fontWeight: "700" }]}>
        {value}
      </T>
      <T v="caption" c="secondary" numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  groupRow: { flexDirection: "row", alignItems: "center" },
  sectionHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 4, paddingTop: 24, paddingBottom: 12 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: "flex-start" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, minHeight: 52, paddingVertical: 10 },
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 16, borderRadius: 22 },
});

/** A whole screen that is only an empty or error state, placed under the
 * navigation bar like any scrolling screen. */
export function EmptyScreen(props: Parameters<typeof EmptyState>[0]) {
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16 }}>
      <EmptyState {...props} />
    </ScrollView>
  );
}
