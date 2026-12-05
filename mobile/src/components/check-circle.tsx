import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { inkOn, useTheme } from "../lib/theme";
import { playDone } from "../lib/sound";

const APath = Animated.createAnimatedComponent(Path);
const CHECK = "M7 13.5 L11 17.5 L19 8.5";
const CHECK_LEN = 19;
/** How long the row shows its finished state before it moves to Completed. */
export const SETTLE_MS = 420;

/**
 * Checking something off, the same everywhere: the circle springs and
 * fills, the checkmark draws in, the title is struck through, and only then
 * does the change save and the row move. Tapping again before it saves
 * undoes it. Never blocks the next tap; Reduce Motion skips the motion.
 */
export function useCheckOff(done: boolean, commit: (next: boolean) => void) {
  const [opt, setOpt] = useState<{ v: boolean; base: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shown = opt && opt.base === done ? opt.v : done;
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const toggle = () => {
    const next = !shown;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (next === done) {
      setOpt(null);
      return;
    }
    setOpt({ v: next, base: done });
    timer.current = setTimeout(() => commit(next), next ? SETTLE_MS : 0);
  };
  return { shown, toggle };
}

export function CheckCircle({ done, color, onToggle, label, size = 26 }: { done: boolean; color: string; onToggle: () => void; label: string; size?: number }) {
  const t = useTheme();
  const fill = useSharedValue(done ? 1 : 0);
  const draw = useSharedValue(done ? 1 : 0);
  const pop = useSharedValue(1);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const rm = ReduceMotion.System;
    if (done) {
      fill.value = withSpring(1, { damping: 14, stiffness: 420, reduceMotion: rm });
      draw.value = withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic), reduceMotion: rm }));
      pop.value = withSequence(withTiming(0.82, { duration: 70, reduceMotion: rm }), withSpring(1, { damping: 9, stiffness: 380, reduceMotion: rm }));
    } else {
      fill.value = withTiming(0, { duration: 140, reduceMotion: rm });
      draw.value = withTiming(0, { duration: 100, reduceMotion: rm });
    }
  }, [done, fill, draw, pop]);

  const circle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const disc = useAnimatedStyle(() => ({ opacity: fill.value, transform: [{ scale: 0.4 + 0.6 * fill.value }] }));
  const stroke = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LEN * (1 - draw.value) }));
  const ink = inkOn(color);

  return (
    <Pressable
      hitSlop={9}
      style={styles.target}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
      onPress={() => {
        Haptics.impactAsync(done ? Haptics.ImpactFeedbackStyle.Soft : Haptics.ImpactFeedbackStyle.Light);
        if (!done) playDone();
        onToggle();
      }}
    >
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: done ? color : t.tertiary }, circle]}>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: color, margin: -2 }, disc]} />
        <Svg width={size - 4} height={size - 4} viewBox="0 0 26 26" style={StyleSheet.absoluteFill}>
          <APath d={CHECK} stroke={ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={CHECK_LEN} animatedProps={stroke} />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

/** A title that a line strikes through, line by line, when it's done. */
export function StrikeText({ done, children, style, numberOfLines = 2, color }: { done: boolean; children: string; style?: StyleProp<TextStyle>; numberOfLines?: number; color: string }) {
  const t = useTheme();
  const line = useSharedValue(done ? 1 : 0);
  const first = useRef(true);
  const [lines, setLines] = useState<{ x: number; y: number; width: number; height: number }[]>([]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    line.value = withTiming(done ? 1 : 0, { duration: done ? 220 : 120, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [done, line]);
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: line.value }], opacity: line.value > 0 ? 1 : 0 }));
  return (
    <View style={styles.strikeWrap}>
      <Text numberOfLines={numberOfLines} onTextLayout={(e) => setLines(e.nativeEvent.lines.slice(0, numberOfLines).map(({ x, y, width, height }) => ({ x, y, width, height })))} style={[style, { color: done ? t.secondary : color }]}>
        {children}
      </Text>
      {lines.map((l, i) => (
        <Animated.View key={i} pointerEvents="none" style={[styles.strike, { left: l.x, width: l.width, top: l.y + l.height * 0.54, backgroundColor: t.secondary }, bar]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  target: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  strikeWrap: { flexShrink: 1, justifyContent: "center" },
  strike: { position: "absolute", height: 1.5, borderRadius: 1, transformOrigin: "left" },
});
