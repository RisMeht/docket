import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, type StyleProp, type TextStyle } from "react-native";
import Animated, { Easing, interpolate, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { inkOn, useTheme } from "../lib/theme";
import { playDone } from "../lib/sound";

/*
 * Docket's check-off, one component everywhere (assignments, tasks,
 * subtasks, plans). Under 0.6 s and never in the way of the next tap:
 *   1. the circle springs and fills (0 to 220 ms),
 *   2. the checkmark draws in (120 to 340 ms),
 *   3. a ring ripples out once, with a light haptic and the done chime.
 * Unchecking eases back with a light tap. Reduce Motion swaps every
 * movement for a quick fade.
 */

const APath = Animated.createAnimatedComponent(Path);
// The checkmark path in a 24-unit box, and its length for the draw-in.
const TICK = "M6.5 12.5l3.6 3.6L17.5 8.6";
const TICK_LEN = 17;

export const CHECK_MS = { fill: 220, draw: 220, total: 560 } as const;

export function CheckCircle({ done, color, onToggle, label, size = 26 }: { done: boolean; color: string; onToggle: () => void; label: string; size?: number }) {
  const t = useTheme();
  const reduce = useReducedMotion();
  const fill = useSharedValue(done ? 1 : 0);
  const draw = useSharedValue(done ? 1 : 0);
  const pop = useSharedValue(1);
  const ring = useSharedValue(0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduce) {
      fill.value = withTiming(done ? 1 : 0, { duration: 120 });
      draw.value = withTiming(done ? 1 : 0, { duration: 120 });
      return;
    }
    if (done) {
      fill.value = withTiming(1, { duration: CHECK_MS.fill, easing: Easing.out(Easing.cubic) });
      pop.value = withSequence(withTiming(0.82, { duration: 70 }), withSpring(1, { damping: 9, stiffness: 320, mass: 0.6 }));
      draw.value = withDelay(120, withTiming(1, { duration: CHECK_MS.draw, easing: Easing.out(Easing.quad) }));
      ring.value = 0;
      ring.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.quad) });
    } else {
      draw.value = withTiming(0, { duration: 120 });
      fill.value = withTiming(0, { duration: 180 });
      pop.value = withSequence(withTiming(0.9, { duration: 60 }), withSpring(1, { damping: 12, stiffness: 300 }));
    }
  }, [done, reduce, fill, draw, pop, ring]);

  const circle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }],
    borderColor: fill.value > 0.5 ? color : t.tertiary,
  }));
  const inner = useAnimatedStyle(() => ({ opacity: fill.value, transform: [{ scale: interpolate(fill.value, [0, 1], [0.4, 1]) }] }));
  const ripple = useAnimatedStyle(() => ({ opacity: interpolate(ring.value, [0, 0.15, 1], [0, 0.45, 0]), transform: [{ scale: interpolate(ring.value, [0, 1], [0.9, 1.75]) }] }));
  const tick = useAnimatedProps(() => ({ strokeDashoffset: TICK_LEN * (1 - draw.value) }));

  return (
    <Pressable
      hitSlop={9}
      style={styles.target}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
      onPress={() => {
        if (!done) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          playDone();
        } else Haptics.selectionAsync();
        onToggle();
      }}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, ripple]}>
        <Animated.View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color }} />
      </Animated.View>
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, overflow: "hidden" }, styles.center, circle]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, borderRadius: size / 2 }, inner]} />
        <Svg width={size * 0.78} height={size * 0.78} viewBox="0 0 24 24">
          <APath d={TICK} stroke={inkOn(color)} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={TICK_LEN} animatedProps={tick} />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

/** A title that a line strikes through when it's done (left to right,
 * just after the checkmark lands), and that fades to secondary. */
export function StrikeText({ done, children, style, numberOfLines }: { done: boolean; children: string; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const t = useTheme();
  const reduce = useReducedMotion();
  const line = useSharedValue(done ? 1 : 0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    line.value = reduce ? (done ? 1 : 0) : done ? withDelay(200, withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) })) : withTiming(0, { duration: 140 });
  }, [done, reduce, line]);

  // The animated line is drawn when the title fits on one line; a title
  // that wraps uses the system strikethrough so every line is struck.
  const [multi, setMulti] = useState(false);
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: line.value }], opacity: line.value > 0 ? 1 : 0 }));
  return (
    <Animated.View style={styles.strikeWrap}>
      <Text
        numberOfLines={numberOfLines}
        onTextLayout={(e) => setMulti(e.nativeEvent.lines.length > 1)}
        style={[style, done && { color: t.secondary }, done && multi && { textDecorationLine: "line-through" }]}
      >
        {children}
      </Text>
      {!multi ? <Animated.View pointerEvents="none" style={[styles.bar, { backgroundColor: t.secondary }, bar]} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  target: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  center: { alignItems: "center", justifyContent: "center" },
  strikeWrap: { flexShrink: 1 },
  bar: { position: "absolute", left: 0, right: 0, top: "52%", height: 1.5, borderRadius: 1, transformOrigin: "left" },
});
