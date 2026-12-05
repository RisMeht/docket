import { useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Stack, router } from "expo-router";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { EmptyState, ListCard, PressScale, SectionHeader, T } from "../../../components/ui";
import { TaskRow } from "../../../components/rows";
import { useStore } from "../../../lib/store";
import { useTheme } from "../../../lib/theme";

const COLORS = ["#007aff", "#34c759", "#ff9500", "#ff2d55", "#af52de", "#5856d6"];

/** Your task lists (the website's Lists): each with its open tasks. Tap a
 * list to see them, + to make another. */
export default function Lists() {
  const t = useTheme();
  const { lists, tasks, addList } = useStore();
  const [open, setOpen] = useState<string | null>(lists[0]?.id ?? null);

  const make = () => {
    const go = (name?: string) => {
      if (!name?.trim()) return;
      addList(name.trim(), COLORS[lists.length % COLORS.length]).catch((e) => Alert.alert("Couldn't add the list", e instanceof Error ? e.message : "Try again."));
    };
    if (Platform.OS === "ios") Alert.prompt("New list", undefined, go);
    else go(`List ${lists.length + 1}`);
  };

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Lists" }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="New list" onPress={make} />
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        {lists.length === 0 ? (
          <EmptyState symbol="list.bullet.rectangle" title="No lists yet" body="Group tasks into lists like Chores, College apps or Club." action="New list" onAction={make} />
        ) : (
          lists.map((l) => {
            const items = tasks.filter((k) => k.listId === l.id && !k.completed);
            const on = open === l.id;
            return (
              <View key={l.id} style={{ marginBottom: 14 }}>
                <PressScale onPress={() => setOpen(on ? null : l.id)} accessibilityRole="button" accessibilityState={{ expanded: on }}>
                  <SectionHeader title={l.name} count={items.length} action={on ? "Hide" : "Show"} onAction={() => setOpen(on ? null : l.id)} />
                </PressScale>
                {on ? (
                  <ListCard inset={60}>
                    {items.map((k) => <TaskRow key={k.id} task={k} />)}
                    <PressScale haptic={false} onPress={() => router.push({ pathname: "/new-task", params: { listId: l.id } })} accessibilityRole="button" accessibilityLabel={`Add a task to ${l.name}`}>
                      <View style={styles.add}>
                        <Icon name="plus.circle.fill" size={22} tintColor={l.color || t.accent} />
                        <T v="body" c="accent">Add a task</T>
                      </View>
                    </PressScale>
                  </ListCard>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  add: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, minHeight: 50 },
});
