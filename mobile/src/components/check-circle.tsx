import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { Icon } from "./icon";
import { inkOn, useTheme } from "../lib/theme";
import { playDone } from "../lib/sound";

/** Reminders-style completion circle: a 44pt target, a spring fill, a
 * ripple ring and a tap (plus Docket's chime when sounds are on). */
export function CheckCircle({ done, color, onToggle, label, size = 26 }: { done: boolean; color: string; onToggle: () => void; label: string; size?: number }) {
  const t = useTheme();
  const [scale] = useState(() => new Animated.Value(1));
  const [ring] = useState(() => new Animated.Value(0));
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scale.setValue(0.7);
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 14 }).start();
    if (done) {
      ring.setValue(0);
      Animated.timing(ring, { toValue: 1, duration: 420, useNativeDriver: true }).start();
    }
  }, [done, scale, ring]);

  return (
    <Pressable
      hitSlop={9}
      style={styles.target}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
      onPress={() => {
        if (!done) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          playDone();
        } else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onToggle();
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.center,
          { opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.7] }) }] },
        ]}
      >
        <Animated.View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color }} />
      </Animated.View>
      <Animated.View
        style={[
          { width: size, height: size, borderRadius: size / 2, borderWidth: 2, alignItems: "center", justifyContent: "center" },
          { borderColor: done ? color : t.tertiary, backgroundColor: done ? color : "transparent", transform: [{ scale }] },
        ]}
      >
        {done ? <Icon name="checkmark" size={size * 0.5} weight="bold" tintColor={inkOn(color)} /> : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  center: { alignItems: "center", justifyContent: "center" },
});
