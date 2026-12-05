import { useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { Chip, GlassButton, Skeleton, T } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useStore } from "../../../lib/store";
import { className } from "../../../lib/work";
import { type, useTheme } from "../../../lib/theme";
import type { Note } from "./notes";

/** One note: title, class, pin and the text, saved as you type. From
 * here it can become a flashcard deck. */
export default function NoteScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { courses } = useStore();
  const [note, setNote] = useState<Note | null>(null);
  const [saved, setSaved] = useState(true);
  const [making, setMaking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api<{ notes: Note[] }>("/api/notes").then((r) => setNote(r.notes.find((n) => n.id === id) ?? null)).catch(() => setNote(null));
  }, [id]);

  const save = (patch: Partial<Note>, now = false) => {
    setNote((n) => (n ? { ...n, ...patch } : n));
    setSaved(false);
    if (timer.current) clearTimeout(timer.current);
    const go = () =>
      api(`/api/notes/${id}`, { method: "PATCH", json: patch })
        .then(() => setSaved(true))
        .catch(() => setSaved(true));
    if (now) go();
    else timer.current = setTimeout(go, 700);
  };

  const remove = () =>
    Alert.alert("Delete this note?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => api(`/api/notes/${id}`, { method: "DELETE" }).then(() => router.back()).catch(() => {}) },
    ]);

  const toCards = async () => {
    if (!note || (note.body ?? "").trim().length < 20) return Alert.alert("Add a little more", "Write at least a couple of sentences first.");
    setMaking(true);
    try {
      await api("/api/flashcards/generate", { method: "POST", json: { title: note.title, text: note.body } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push("/more/flashcards");
    } catch (e) {
      Alert.alert("Couldn't make cards", e instanceof Error ? e.message : "Try again.");
    } finally {
      setMaking(false);
    }
  };

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "", headerLargeTitle: false }} />
      {note ? (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button icon={note.pinned ? "pin.fill" : "pin"} accessibilityLabel={note.pinned ? "Unpin" : "Pin"} onPress={() => save({ pinned: !note.pinned }, true)} />
          <Stack.Toolbar.Button icon="trash" accessibilityLabel="Delete note" onPress={remove} />
        </Stack.Toolbar>
      ) : null}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} keyboardDismissMode="interactive">
          {!note ? (
            <View style={{ gap: 12 }}>
              <Skeleton width="60%" height={26} />
              <Skeleton width="90%" />
              <Skeleton width="80%" />
            </View>
          ) : (
            <>
              <TextInput value={note.title} onChangeText={(v) => save({ title: v || "Untitled note" })} placeholder="Title" placeholderTextColor={t.tertiary} style={[styles.title, { color: t.label }]} maxLength={200} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                <Chip label="No class" on={!note.courseId} onPress={() => save({ courseId: null }, true)} />
                {courses.filter((c) => c.isActive && !c.archived).map((c) => (
                  <Chip key={c.id} label={className(c)} color={c.color} on={note.courseId === c.id} onPress={() => save({ courseId: c.id }, true)} />
                ))}
              </ScrollView>
              <TextInput value={note.body ?? ""} onChangeText={(v) => save({ body: v })} placeholder="Start writing" placeholderTextColor={t.tertiary} multiline style={[type.body, styles.body, { color: t.label }]} />
              <T v="caption" c="tertiary" style={{ marginTop: 8 }}>{saved ? "Saved" : "Saving…"}</T>
              <GlassButton symbol="rectangle.stack.fill" title={making ? "Making cards…" : "Make flashcards from this"} busy={making} onPress={toCards} style={{ marginTop: 20 }} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingBottom: 60, gap: 12 },
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  body: { minHeight: 280, textAlignVertical: "top", lineHeight: 24 },
});
