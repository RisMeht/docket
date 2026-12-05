import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Stack, router, useFocusEffect } from "expo-router";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { EmptyState, Glass, PressScale, Skeleton, T } from "../../../components/ui";
import { plainText } from "../../../components/rich-text";
import { api } from "../../../lib/api";
import { useStore } from "../../../lib/store";
import { shortStamp } from "../../../lib/dates";
import { radius, useTheme } from "../../../lib/theme";

export type Note = { id: string; title: string; body: string | null; courseId: string | null; pinned: boolean; updatedAt: string };

/** Notes, same as the website's: pinned first, then newest, with each
 * one's class. Tap to edit; + for a new one. */
export default function Notes() {
  const t = useTheme();
  const { courses } = useStore();
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [query, setQuery] = useState("");
  const load = useCallback(() => {
    api<{ notes: Note[] }>("/api/notes").then((r) => setNotes(r.notes)).catch(() => setNotes((n) => n ?? []));
  }, []);
  useFocusEffect(load);
  useEffect(load, [load]);

  const create = async () => {
    try {
      const r = await api<{ note: Note }>("/api/notes", { method: "POST", json: { title: "Untitled note", body: "" } });
      router.push({ pathname: "/more/note", params: { id: r.note.id } });
    } catch (e) {
      Alert.alert("Couldn't make a note", e instanceof Error ? e.message : "Try again.");
    }
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (notes ?? []).filter((n) => !q || n.title.toLowerCase().includes(q) || (n.body ?? "").toLowerCase().includes(q)).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [notes, query]);

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Notes", headerSearchBarOptions: { placeholder: "Search notes", onChangeText: (e) => setQuery(e.nativeEvent.text), hideWhenScrolling: true, textColor: t.label, tintColor: t.accent } }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="square.and.pencil" accessibilityLabel="New note" onPress={create} />
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        {notes === null ? (
          [0, 1, 2].map((i) => (
            <Glass key={i} r={radius.lg} style={{ padding: 16, gap: 8, marginBottom: 10 }}>
              <Skeleton width="50%" />
              <Skeleton width="85%" height={12} />
            </Glass>
          ))
        ) : shown.length === 0 ? (
          <EmptyState symbol="note.text" title={query ? "No matches" : "No notes yet"} body={query ? undefined : "Jot down class notes, then turn them into flashcards."} action={query ? undefined : "New note"} onAction={create} />
        ) : (
          <View style={styles.grid}>
            {shown.map((n) => {
              const c = courses.find((x) => x.id === n.courseId);
              return (
                <PressScale key={n.id} onPress={() => router.push({ pathname: "/more/note", params: { id: n.id } })} style={styles.cell} accessibilityRole="button" accessibilityLabel={n.title}>
                  <Glass r={radius.lg} interactive style={styles.card}>
                    <View style={styles.top}>
                      {c ? <View style={[styles.dot, { backgroundColor: c.color }]} /> : null}
                      <T v="caption" c="secondary" numberOfLines={1} style={{ flex: 1 }}>{c?.name ?? "No class"}</T>
                      {n.pinned ? <Icon name="pin.fill" size={11} tintColor={t.orange} /> : null}
                    </View>
                    <T v="headline" numberOfLines={2}>{n.title}</T>
                    <T v="footnote" c="secondary" numberOfLines={4} style={{ flex: 1 }}>{plainText(n.body ?? "") || "Empty"}</T>
                    <T v="caption2" c="tertiary">{shortStamp(n.updatedAt)}</T>
                  </Glass>
                </PressScale>
              );
            })}
          </View>
        )}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cell: { width: "48%", flexGrow: 1 },
  card: { padding: 14, gap: 6, minHeight: 170 },
  top: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
