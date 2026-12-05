import { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet } from "react-native";
import { Stack } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { Card, EmptyState, ListCard, Row, SectionHeader, Skeleton, T } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useStore } from "../../../lib/store";

type W = { id: string; label: string; canvasConnected: boolean; isCurrent: boolean };
type Data = { workspaces: W[]; shared: { id: string; label: string; isCurrent?: boolean }[]; sharingEnabled: boolean };

/** Workspaces (the website's account switcher): your own spaces and any
 * shared with you. Tap one to switch; everything reloads for it. */
export default function Groups() {
  const { refresh } = useStore();
  const [data, setData] = useState<Data | null | undefined>(undefined);
  const load = useCallback(() => {
    api<Data>("/api/workspaces").then(setData).catch(() => setData(null));
  }, []);
  useEffect(load, [load]);

  const go = async (id: string) => {
    try {
      await api("/api/workspaces/switch", { method: "POST", json: { userId: id } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refresh();
      load();
    } catch (e) {
      Alert.alert("Couldn't switch", e instanceof Error ? e.message : "Try again.");
    }
  };

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Workspaces" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        {data === undefined ? (
          <Card style={{ gap: 10 }}><Skeleton width="50%" /><Skeleton width="40%" /></Card>
        ) : data === null ? (
          <EmptyState symbol="person.3" title="Couldn't load workspaces" />
        ) : (
          <>
            <SectionHeader title="Yours" />
            <ListCard inset={58}>
              {data.workspaces.map((w) => (
                <Row key={w.id} symbol="square.stack.3d.up.fill" tile="#5856D6" title={w.label} subtitle={w.canvasConnected ? "Canvas connected" : "No Canvas"} accessory={w.isCurrent ? "check" : "none"} onPress={w.isCurrent ? undefined : () => go(w.id)} />
              ))}
            </ListCard>
            {data.shared.length ? (
              <>
                <SectionHeader title="Shared with you" style={{ marginTop: 22 }} />
                <ListCard inset={58}>
                  {data.shared.map((w) => (
                    <Row key={w.id} symbol="person.2.fill" tile="#007AFF" title={w.label} accessory={w.isCurrent ? "check" : "none"} onPress={w.isCurrent ? undefined : () => go(w.id)} />
                  ))}
                </ListCard>
              </>
            ) : null}
            <T v="footnote" c="secondary" style={{ marginTop: 14, marginHorizontal: 4 }}>Workspaces keep separate classes and tasks, like one per school or for a younger sibling.</T>
          </>
        )}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({ content: { paddingHorizontal: 16, paddingBottom: 60 } });
