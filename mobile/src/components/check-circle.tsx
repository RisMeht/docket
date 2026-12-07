import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet } from "react-native";
import { Icon } from "./icon";
import * as Haptics from "expo-haptics";
import { useTheme } from "../lib/theme";

/** Reminders-style completion circle: fills with a spring and a light tap. */
export function CheckCircle({ done, color, onToggle, label }: { done: boolean; color: string; onToggle: () => void; label: string }) {
  const t = useTheme();
  const [scale] = useState(() => new Animated.Value(1));
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scale.setValue(0.82);
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 12 }).start();
  }, [done, scale]);

  return (
    <Pressable
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
      onPress={() => {
        Haptics.impactAsync(done ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
        onToggle();
      }}
    >
      <Animated.View
        style={[
          styles.circle,
          { borderColor: done ? color : t.tertiary, backgroundColor: done ? color : "transparent", transform: [{ scale }] },
        ]}
      >
        {done ? <Icon name="checkmark" size={13} weight="bold" tintColor="#fff" /> : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.75, alignItems: "center", justifyContent: "center" },
});
