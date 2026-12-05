import { ScrollView, StyleSheet, View } from "react-native";
import { Stack } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { EmptyState, GlassButton, ListCard, T } from "../../../components/ui";
import { useStore } from "../../../lib/store";
import { dayLabel } from "../../../lib/dates";
import { useTheme } from "../../../lib/theme";

/** Assignments you've hidden, with a way to bring each one back. */
export default function Hidden() {
  const t = useTheme();
  const { assignments, updateAssignment } = useStore();
  const hidden = assignments.filter((a) => a.hidden);
  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Hidden" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        {hidden.length === 0 ? (
          <EmptyState symbol="eye.slash" title="Nothing hidden" body="Hide an assignment you don't need to see (long-press it in Assignments). It shows up here." />
        ) : (
          <ListCard inset={16}>
            {hidden.map((a) => (
              <View key={a.id} style={styles.row}>
                <View style={[styles.bar, { backgroundColor: a.course?.color ?? t.accent }]} />
                <View style={{ flex: 1 }}>
                  <T v="subhead" numberOfLines={2} style={{ fontWeight: "600" }}>{a.name}</T>
                  <T v="caption" c="secondary" numberOfLines={1}>{[a.course?.name, a.dueAt ? dayLabel(a.dueAt) : null].filter(Boolean).join("  ·  ")}</T>
                </View>
                <GlassButton small title="Show" onPress={() => { Haptics.selectionAsync(); updateAssignment(a.id, { hidden: false }).catch(() => {}); }} />
              </View>
            ))}
          </ListCard>
        )}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 60 },
  bar: { width: 4, alignSelf: "stretch", borderRadius: 2 },
});
