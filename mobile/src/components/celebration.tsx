import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { Easing, FadeOut, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, ZoomIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { useStore, isDone } from "../lib/store";
import { useTheme } from "../lib/theme";

let lastCheck = 0;
const now = () => Date.now();
/** Call after checking something off: if that cleared everything due
 * today, the next store update throws a small celebration. */
export function celebrateIfDayDone() {
  lastCheck = Date.now();
}

const COLORS = ["#ff5c5c", "#ffcf3d", "#3fa8f5", "#2fbf71", "#b38cf5", "#ff8ad8"];

function Piece({ i, w, h }: { i: number; w: number; h: number }) {
  const p = useSharedValue(0);
  const angle = (i / 18) * Math.PI * 2;
  const dist = 90 + (i % 5) * 26;
  useEffect(() => {
    p.value = withDelay((i % 4) * 18, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
  }, [p, i]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - p.value * p.value,
    transform: [{ translateX: Math.cos(angle) * dist * p.value }, { translateY: Math.sin(angle) * dist * p.value + 60 * p.value * p.value }, { rotate: `${p.value * 540 * (i % 2 ? 1 : -1)}deg` }],
  }));
  return <Animated.View style={[styles.piece, { left: w / 2 - 4, top: h * 0.42, backgroundColor: COLORS[i % COLORS.length], borderRadius: i % 3 ? 2 : 5 }, style]} />;
}

/** A small burst and a message when the last thing due today is done. */
export function Celebration() {
  const t = useTheme();
  const { assignments, tasks } = useStore();
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  const today = new Date().toDateString();
  const open = useMemo(
    () => assignments.filter((a) => a.dueAt && new Date(a.dueAt).toDateString() === today && !a.hidden && !isDone(a)).length + tasks.filter((k) => k.dueAt && new Date(k.dueAt).toDateString() === today && !k.completed).length,
    [assignments, tasks, today],
  );
  const hadToday = useMemo(() => assignments.some((a) => a.dueAt && new Date(a.dueAt).toDateString() === today) || tasks.some((k) => k.dueAt && new Date(k.dueAt).toDateString() === today), [assignments, tasks, today]);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open === 0 && prevOpen > 0 && hadToday && now() - lastCheck < 4000) setShown(lastCheck);
  }
  useEffect(() => {
    if (!shown) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const id = setTimeout(() => setShown(0), 1800);
    return () => clearTimeout(id);
  }, [shown]);
  if (!shown) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {reduce ? null : Array.from({ length: 18 }, (_, i) => <Piece key={`${shown}-${i}`} i={i} w={width} h={height} />)}
      <Animated.View entering={ZoomIn.springify().damping(14).reduceMotion(ReduceMotion.System)} exiting={FadeOut.duration(200)} style={[styles.toast, { top: height * 0.42 - 28, backgroundColor: t.elevated }]}>
        <Text style={[styles.toastText, { color: t.label }]}>All done for today</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: "absolute", width: 8, height: 12 },
  toast: { position: "absolute", alignSelf: "center", paddingHorizontal: 20, height: 52, borderRadius: 26, justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  toastText: { fontSize: 17, fontWeight: "600" },
});
