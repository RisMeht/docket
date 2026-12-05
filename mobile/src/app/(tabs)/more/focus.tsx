import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import { Backdrop } from "../../../components/wallpaper";
import { Card, Chip, GlassButton, Ring, SectionHeader, T } from "../../../components/ui";
import { useStore } from "../../../lib/store";
import { playSound } from "../../../lib/sound";
import { type, useTheme } from "../../../lib/theme";

const LENGTHS = [15, 25, 45, 60];

function Awake() {
  useKeepAwake();
  return null;
}

/** Focus timer (the website's): pick a length and, if you like, a task.
 * Minutes you finish are added to that task's focus time and count
 * toward Rewards. Keeps the screen on while it runs. */
export default function Focus() {
  const t = useTheme();
  const params = useLocalSearchParams<{ taskId?: string }>();
  const { tasks, updateTask } = useStore();
  const open = useMemo(() => tasks.filter((k) => !k.completed).slice(0, 12), [tasks]);
  const [taskId, setTaskId] = useState<string | null>(params.taskId ?? null);
  const [length, setLength] = useState(25);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [paused, setPaused] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const logged = useRef(false);

  const total = length * 60_000;
  const left = paused ?? (endsAt ? Math.max(0, endsAt - now) : total);
  const running = !!endsAt && paused === null;

  const finish = useCallback(
    (mins: number) => {
      if (logged.current) return;
      logged.current = true;
      if (taskId && mins > 0) updateTask(taskId, { addFocusMinutes: Math.min(600, mins) }).catch(() => {});
    },
    [taskId, updateTask],
  );

  useEffect(() => {
    if (!running || !endsAt) return;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      if (at >= endsAt) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        playSound("sound-harp");
        finish(length);
        setEndsAt(null);
      }
    };
    const id = setInterval(tick, 250);
    const sub = AppState.addEventListener("change", tick);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [running, endsAt, finish, length]);

  const start = () => {
    logged.current = false;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setNow(Date.now());
    setEndsAt(Date.now() + total);
    setPaused(null);
  };
  const stop = () => {
    const done = Math.floor((total - left) / 60_000);
    finish(done);
    setEndsAt(null);
    setPaused(null);
  };
  const mm = Math.floor(left / 60_000);
  const ss = Math.floor((left % 60_000) / 1000);
  const task = tasks.find((k) => k.id === taskId);

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Focus" }} />
      {running ? <Awake /> : null}
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.center}>
            <Ring value={endsAt ? 1 - left / total : 0} size={240} stroke={14} color={t.accent}>
              <Text style={[styles.time, type.num, { color: t.label }]} accessibilityLabel={`${mm} minutes ${ss} seconds left`}>{`${mm}:${String(ss).padStart(2, "0")}`}</Text>
              <T v="subhead" c="secondary">{running ? "Focusing" : paused !== null ? "Paused" : `${length} minutes`}</T>
            </Ring>
            {task ? <T v="callout" c="secondary" numberOfLines={1} style={{ marginTop: 16 }}>{task.title}</T> : null}
          </View>
          <View style={styles.buttons}>
            {!endsAt ? (
              <GlassButton prominent symbol="play.fill" title="Start" onPress={start} style={{ flex: 1 }} />
            ) : (
              <>
                <GlassButton symbol={paused !== null ? "play.fill" : "pause.fill"} title={paused !== null ? "Resume" : "Pause"} onPress={() => (paused !== null ? (setEndsAt(Date.now() + paused), setPaused(null)) : setPaused(left))} style={{ flex: 1 }} />
                <GlassButton destructive symbol="stop.fill" title="End" onPress={stop} style={{ flex: 1 }} />
              </>
            )}
          </View>
        </Card>

        {!endsAt ? (
          <>
            <SectionHeader title="Length" style={{ marginTop: 22 }} />
            <View style={styles.chips}>
              {LENGTHS.map((m) => <Chip key={m} label={`${m} min`} on={length === m} onPress={() => setLength(m)} />)}
            </View>
            <SectionHeader title="Working on" style={{ marginTop: 22 }} />
            <View style={styles.chips}>
              <Chip label="Nothing in particular" on={!taskId} onPress={() => setTaskId(null)} />
              {open.map((k) => <Chip key={k.id} label={k.title.length > 28 ? `${k.title.slice(0, 27)}…` : k.title} on={taskId === k.id} onPress={() => setTaskId(k.id)} />)}
            </View>
          </>
        ) : null}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  center: { alignItems: "center", paddingVertical: 12 },
  time: { fontSize: 56, fontWeight: "200", letterSpacing: -1 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 20 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
