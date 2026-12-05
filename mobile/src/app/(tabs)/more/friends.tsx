import { useCallback, useEffect, useState } from "react";
import { Alert, Platform, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Stack, router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { Icon } from "../../../components/icon";
import { Card, EmptyState, GlassButton, ListCard, SectionHeader, Skeleton, T } from "../../../components/ui";
import { api } from "../../../lib/api";
import { playSound } from "../../../lib/sound";
import { inkOn, useTheme } from "../../../lib/theme";

type Friend = { userId: string; name: string; level: number; streak: number; weekXp: number; doneToday: boolean; cheered: boolean; cheeredYou: boolean; buddy: { streak: number } };
type Overview = { friends: Friend[]; incoming: { userId: string; name: string }[]; outgoing: { userId: string; name: string }[]; me: { weekXp: number; streak: number }; limit: number };
const PALETTE = ["#007aff", "#34c759", "#ff9500", "#af52de", "#ff2d55", "#5856d6", "#00c7be"];
const colorOf = (id: string) => PALETTE[[...id].reduce((h, c) => h + c.charCodeAt(0), 0) % PALETTE.length];

/** Friends (the website's): who's on a streak, this week's XP race, and
 * cheers. Add someone with their 6-character code. */
export default function Friends() {
  const t = useTheme();
  const [data, setData] = useState<Overview | null | undefined>(undefined);
  const load = useCallback(() => {
    api<Overview>("/api/friends").then(setData).catch(() => setData(null));
  }, []);
  useEffect(load, [load]);

  const act = async (json: Record<string, unknown>, ok?: string) => {
    try {
      await api("/api/friends", { method: "POST", json });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (ok === "cheer") playSound("sound-pop");
      load();
    } catch (e) {
      Alert.alert("Couldn't do that", e instanceof Error ? e.message : "Try again.");
    }
  };
  const add = () => {
    const go = (code?: string) => code?.trim() && act({ action: "request", code: code.trim() });
    if (Platform.OS === "ios") Alert.prompt("Add a friend", "Type their 6-character code. They can find it in You, then Invite classmates.", go);
    else router.push("/more/invite");
  };

  const ranked = data ? [...data.friends.map((f) => ({ ...f, you: false })), { userId: "me", name: "You", weekXp: data.me.weekXp, streak: data.me.streak, you: true } as Friend & { you: boolean }].sort((a, b) => b.weekXp - a.weekXp) : [];

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Friends" }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="person.badge.plus" accessibilityLabel="Add a friend" onPress={add} />
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        {data === undefined ? (
          <Card style={{ gap: 10 }}><Skeleton width="50%" /><Skeleton width="70%" height={12} /></Card>
        ) : data === null ? (
          <EmptyState symbol="person.2" title="Couldn't load friends" body="Pull down to try again." />
        ) : (
          <>
            {data.incoming.length ? (
              <>
                <SectionHeader title="Requests" count={data.incoming.length} />
                <ListCard inset={16} style={{ marginBottom: 20 }}>
                  {data.incoming.map((r) => (
                    <View key={r.userId} style={styles.row}>
                      <T v="body" style={{ flex: 1, fontWeight: "600" }} numberOfLines={1}>{r.name}</T>
                      <GlassButton small title="Decline" onPress={() => act({ action: "decline", userId: r.userId })} />
                      <GlassButton small prominent title="Accept" onPress={() => act({ action: "accept", userId: r.userId })} />
                    </View>
                  ))}
                </ListCard>
              </>
            ) : null}

            {data.friends.length === 0 ? (
              <EmptyState symbol="person.2.fill" title="Study with friends" body="Add friends to cheer each other on, keep buddy streaks and race for XP each week." action="Add a friend" onAction={add} />
            ) : (
              <>
                <SectionHeader title="This week" />
                <ListCard inset={66}>
                  {ranked.map((f, i) => (
                    <View key={f.userId} style={[styles.row, (f as { you?: boolean }).you && { backgroundColor: t.accentSoft }]}>
                      <T v="subhead" c="tertiary" style={{ width: 18, fontWeight: "800" }}>{String(i + 1)}</T>
                      <View style={[styles.avatar, { backgroundColor: (f as { you?: boolean }).you ? t.accent : colorOf(f.userId) }]}>
                        <T v="subhead" style={{ color: inkOn((f as { you?: boolean }).you ? t.accent : colorOf(f.userId)), fontWeight: "800" }}>{f.name.slice(0, 1).toUpperCase()}</T>
                      </View>
                      <View style={{ flex: 1 }}>
                        <T v="body" numberOfLines={1} style={{ fontWeight: "600" }}>{f.name}</T>
                        <View style={styles.meta}>
                          <Icon name="flame.fill" size={11} tintColor={f.streak ? "#ff7a1a" : t.tertiary} />
                          <T v="caption" c="secondary">{`${f.streak} day${f.streak === 1 ? "" : "s"}`}</T>
                          {"doneToday" in f && f.doneToday ? <T v="caption" c="green" style={{ fontWeight: "700" }}>Done today</T> : null}
                          {"cheeredYou" in f && f.cheeredYou ? <T v="caption" c="orange" style={{ fontWeight: "700" }}>Cheered you</T> : null}
                        </View>
                      </View>
                      <T v="subhead" c="secondary" style={{ fontWeight: "700" }}>{`${f.weekXp} XP`}</T>
                      {!(f as { you?: boolean }).you ? (
                        <GlassButton small title={f.cheered ? "Cheered" : "Cheer"} disabled={f.cheered} onPress={() => act({ action: "cheer", userId: f.userId }, "cheer")} />
                      ) : null}
                    </View>
                  ))}
                </ListCard>
              </>
            )}

            {data.outgoing.length ? <T v="footnote" c="secondary" style={{ marginTop: 14, marginHorizontal: 4 }}>{`Waiting on ${data.outgoing.map((o) => o.name).join(", ")}.`}</T> : null}
          </>
        )}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, minHeight: 64 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  meta: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 1 },
});
