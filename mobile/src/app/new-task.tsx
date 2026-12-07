import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { GlassButton } from "../components/glass-button";
import { useStore } from "../lib/store";
import { type, useTheme } from "../lib/theme";
import type { Task } from "../lib/types";

type When = "today" | "tomorrow" | "weekend" | "none";
const WHEN: { id: When; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "weekend", label: "This weekend" },
  { id: "none", label: "No date" },
];
const PRIORITY: { id: Task["priority"]; label: string }[] = [
  { id: null, label: "None" },
  { id: "low", label: "!" },
  { id: "medium", label: "!!" },
  { id: "high", label: "!!!" },
];

function dueFor(when: When): string | null {
  if (when === "none") return null;
  const d = new Date();
  if (when === "tomorrow") d.setDate(d.getDate() + 1);
  if (when === "weekend") d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  d.setHours(23, 59, 0, 0);
  return d.toISOString();
}

export default function NewTask() {
  const t = useTheme();
  const { addTask, courses } = useStore();
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<When>("today");
  const [priority, setPriority] = useState<Task["priority"]>(null);
  const [courseId, setCourseId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const active = courses.filter((c) => c.isActive && !c.archived);

  const save = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      await addTask({ title: title.trim(), dueAt: dueFor(when), courseId, priority });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Alert.alert("Couldn't add the task", e instanceof Error ? e.message : "Try again.");
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" scrollEnabled={false}>
      <Text style={[type.title2, { color: t.label }]}>New task</Text>
      <TextInput
        autoFocus
        value={title}
        onChangeText={setTitle}
        placeholder="What do you need to do?"
        placeholderTextColor={t.tertiary}
        returnKeyType="done"
        onSubmitEditing={save}
        style={[type.body, styles.input, { backgroundColor: t.card, color: t.label }]}
      />

      <Label text="When" />
      <Chips items={WHEN} value={when} onChange={setWhen} />

      <Label text="Priority" />
      <Chips items={PRIORITY} value={priority} onChange={setPriority} />

      {active.length > 0 ? (
        <>
          <Label text="Class" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
            <Chip label="Personal" selected={courseId === null} onPress={() => setCourseId(null)} />
            {active.map((c) => (
              <Chip key={c.id} label={c.name} color={c.color} selected={courseId === c.id} onPress={() => setCourseId(c.id)} />
            ))}
          </ScrollView>
        </>
      ) : null}

      <GlassButton prominent title="Add task" symbol="plus" onPress={save} disabled={!title.trim()} busy={busy} style={{ marginTop: 24 }} />
    </ScrollView>
  );
}

function Label({ text }: { text: string }) {
  const t = useTheme();
  return <Text style={[type.footnote, { color: t.secondary, fontWeight: "600", marginTop: 20, marginBottom: 8, marginLeft: 4 }]}>{text.toUpperCase()}</Text>;
}

function Chips<T extends string | null>({ items, value, onChange }: { items: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.chips}>
      {items.map((i) => (
        <Chip key={String(i.id)} label={i.label} selected={value === i.id} onPress={() => onChange(i.id)} />
      ))}
    </View>
  );
}

function Chip({ label, selected, onPress, color }: { label: string; selected: boolean; onPress: () => void; color?: string }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, { backgroundColor: selected ? t.accent : t.fill }]}
    >
      {color ? <View style={[styles.dot, { backgroundColor: selected ? "#fff" : color }]} /> : null}
      <Text numberOfLines={1} style={[type.subhead, { color: selected ? "#fff" : t.label, fontWeight: "600", maxWidth: 180 }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 28 },
  input: { marginTop: 16, borderRadius: 18, borderCurve: "continuous", paddingHorizontal: 16, paddingVertical: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
