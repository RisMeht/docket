import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { GlassButton } from "./glass-button";
import { useStore } from "../lib/store";
import { dayDiff, dayLabel } from "../lib/dates";
import { type, useTheme } from "../lib/theme";
import type { Task } from "../lib/types";

type When = "today" | "tomorrow" | "weekend" | "none" | "keep";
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

function dueFor(when: When, keep: string | null): string | null {
  if (when === "keep") return keep;
  if (when === "none") return null;
  const d = new Date();
  if (when === "tomorrow") d.setDate(d.getDate() + 1);
  if (when === "weekend") d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  d.setHours(23, 59, 0, 0);
  return d.toISOString();
}

function whenOf(iso: string | null): When {
  if (!iso) return "none";
  const n = dayDiff(iso);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  return "keep";
}

/** New task and Edit task share this form. */
export function TaskForm({ task, date }: { task?: Task; date?: string }) {
  const t = useTheme();
  const { addTask, updateTask, deleteTask, courses } = useStore();
  const [title, setTitle] = useState(task?.title ?? "");
  const [notes, setNotes] = useState(task?.description ?? "");
  // From the calendar: the day you were looking at, due at 11:59 PM.
  const picked = !task && date ? (() => { const d = new Date(date); d.setHours(23, 59, 0, 0); return Number.isNaN(d.getTime()) ? null : d.toISOString(); })() : null;
  const keepAt = task?.dueAt ?? picked;
  const [when, setWhen] = useState<When>(task ? whenOf(task.dueAt) : picked ? whenOf(picked) : "today");
  const [priority, setPriority] = useState<Task["priority"]>(task?.priority ?? null);
  const [courseId, setCourseId] = useState<string | null>(task?.courseId ?? null);
  const [busy, setBusy] = useState(false);
  const active = courses.filter((c) => c.isActive && !c.archived);
  const whenItems = keepAt && whenOf(keepAt) === "keep" ? [{ id: "keep" as When, label: dayLabel(keepAt) }, ...WHEN] : WHEN;

  const save = async () => {
    if (!title.trim()) return;
    setBusy(true);
    const fields = { title: title.trim(), dueAt: dueFor(when, keepAt), courseId, priority };
    try {
      if (task) await updateTask(task.id, { ...fields, description: notes.trim() || null });
      else await addTask({ ...fields, description: notes.trim() || null });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Alert.alert(task ? "Couldn't save the task" : "Couldn't add the task", e instanceof Error ? e.message : "Try again.");
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert("Delete this task?", task?.title, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteTask(task!.id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            router.back();
          } catch (e) {
            Alert.alert("Couldn't delete the task", e instanceof Error ? e.message : "Try again.");
          }
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" scrollEnabled={false} automaticallyAdjustKeyboardInsets>
      <Text style={[type.title2, { color: t.label }]}>{task ? "Edit task" : "New task"}</Text>
      <TextInput
        autoFocus={!task}
        value={title}
        onChangeText={setTitle}
        placeholder="What do you need to do?"
        placeholderTextColor={t.tertiary}
        returnKeyType="done"
        onSubmitEditing={save}
        style={[type.body, styles.input, { backgroundColor: t.fill, color: t.label }]}
      />
      <TextInput
        value={notes}
        onChangeText={setNotes}
        placeholder="Notes"
        placeholderTextColor={t.tertiary}
        multiline
        style={[type.body, styles.input, styles.notes, { backgroundColor: t.fill, color: t.label }]}
      />

      <Label text="When" />
      <Chips items={whenItems} value={when} onChange={setWhen} />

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

      <GlassButton
        prominent
        title={task ? "Save" : "Add task"}
        symbol={task ? "checkmark" : "plus"}
        onPress={save}
        disabled={!title.trim()}
        busy={busy}
        style={{ marginTop: 24 }}
      />
      {task ? (
        <Pressable onPress={remove} style={styles.delete} accessibilityRole="button" hitSlop={8}>
          <Text style={[type.headline, { color: t.red }]}>Delete task</Text>
        </Pressable>
      ) : null}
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
      {color ? <View style={[styles.dot, { backgroundColor: selected ? t.onAccent : color }]} /> : null}
      <Text numberOfLines={1} style={[type.subhead, { color: selected ? t.onAccent : t.label, fontWeight: "600", maxWidth: 180 }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 28 },
  notes: { marginTop: 10, minHeight: 72, textAlignVertical: "top" },
  delete: { alignSelf: "center", marginTop: 18 },
  input: { marginTop: 16, borderRadius: 18, borderCurve: "continuous", paddingHorizontal: 16, paddingVertical: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
