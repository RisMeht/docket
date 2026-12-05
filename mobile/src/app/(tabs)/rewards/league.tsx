import { useCallback, useEffect, useState } from "react";
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Stack } from "expo-router";
import { Backdrop } from "../../../components/wallpaper";
import { Card, EmptyState, GlassButton, ListCard, Skeleton, T } from "../../../components/ui";
import { Icon } from "../../../components/icon";
import { api } from "../../../lib/api";
import { inkOn, soft, useTheme } from "../../../lib/theme";

type Standing = { userId: string; name: string; xp: number; rank: number; you: boolean };
type League = { joined: boolean; endsAt: string; tierName: string; size: number; rank: number; xp: number; up: number; down: number; standings: Standing[]; prizes: { place: number; gems?: number }[]; ladder: { id: number; name: string }[]; tier: number };
const MEDAL = ["#f5b301", "#a8b3c2", "#c9814a"];

/** This week's league, same as the website's: your rank, who's moving up
 * and down, and when the week ends. Join or leave any time. */
export default function LeagueScreen() {
  const t = useTheme();
  const [league, setLeague] = useState<League | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const load = useCallback(() => {
    api<{ league: League | null }>("/api/rewards/league")
      .then((r) => {
        setLeague(r.league);
        setNow(Date.now());
      })
      .catch(() => setLeague(null));
  }, []);
  useEffect(load, [load]);

  const act = async (type: "join" | "leave") => {
    setBusy(true);
    try {
      const r = await api<{ league: League }>("/api/rewards/league", { method: "POST", json: { type } });
      setLeague(r.league);
    } catch (e) {
      Alert.alert("Couldn't do that", e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  };

  const days = league ? Math.max(0, Math.ceil((new Date(league.endsAt).getTime() - now) / 86_400_000)) : 0;

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "League" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        {league === undefined ? (
          <Card style={{ gap: 10 }}>
            <Skeleton width="50%" />
            <Skeleton width="80%" height={12} />
          </Card>
        ) : league === null ? (
          <EmptyState symbol="trophy" title="Leagues need Rewards" body="Start Rewards first, then join a league to race classmates for XP each week." />
        ) : !league.joined ? (
          <EmptyState symbol="trophy.fill" title={`Join the ${league.tierName} league`} body="Each week you're grouped with students at your level. Earn XP by finishing work; the top move up." action={busy ? "Joining…" : "Join"} onAction={() => act("join")} />
        ) : (
          <>
            <Card pad={0}>
              <View style={[styles.hero, { backgroundColor: soft(t.green, t.dark ? 0.2 : 0.12) }]}>
                <View style={[styles.cup, { backgroundColor: t.green }]}>
                  <Icon name="trophy.fill" size={26} tintColor={inkOn(t.green)} />
                </View>
                <T v="title2">{`${league.tierName} league`}</T>
                <T v="subhead" c="secondary">{`You're #${league.rank} of ${league.size} · ${league.xp} XP · ${days} day${days === 1 ? "" : "s"} left`}</T>
              </View>
              <View style={styles.ladder}>
                {league.ladder.map((l) => (
                  <View key={l.id} style={[styles.rung, { backgroundColor: l.id === league.tier ? t.green : t.fill }]}>
                    <T v="caption2" style={{ color: l.id === league.tier ? inkOn(t.green) : t.secondary, fontWeight: "700" }} numberOfLines={1}>{l.name}</T>
                  </View>
                ))}
              </View>
            </Card>
            <T v="footnote" c="secondary" style={{ marginTop: 14, marginHorizontal: 4 }}>{`Top ${league.up} move up. ${league.down ? `Bottom ${league.down} move down.` : ""}`}</T>
            <ListCard style={{ marginTop: 10 }} inset={60}>
              {league.standings.map((s) => {
                const zone = s.rank <= league.up ? t.green : league.down && s.rank > league.size - league.down ? t.red : undefined;
                return (
                  <View key={s.userId} style={[styles.row, s.you && { backgroundColor: t.accentSoft }]}>
                    <View style={[styles.rank, { backgroundColor: s.rank <= 3 ? MEDAL[s.rank - 1] : "transparent" }]}>
                      <T v="subhead" style={{ fontWeight: "800", color: s.rank <= 3 ? "#fff" : t.secondary }}>{String(s.rank)}</T>
                    </View>
                    <T v="body" numberOfLines={1} style={{ flex: 1, fontWeight: s.you ? "700" : "500" }}>{s.you ? `${s.name} (you)` : s.name}</T>
                    {zone ? <Icon name={zone === t.green ? "arrow.up" : "arrow.down"} size={12} tintColor={zone} weight="bold" /> : null}
                    <T v="subhead" c="secondary" style={{ fontWeight: "700" }}>{`${s.xp} XP`}</T>
                  </View>
                );
              })}
            </ListCard>
            <GlassButton title="Leave league" small onPress={() => Alert.alert("Leave this league?", "You can join again any time.", [{ text: "Cancel", style: "cancel" }, { text: "Leave", style: "destructive", onPress: () => act("leave") }])} style={{ marginTop: 20, alignSelf: "center" }} />
          </>
        )}
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  hero: { alignItems: "center", gap: 4, paddingVertical: 22, paddingHorizontal: 16 },
  cup: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  ladder: { flexDirection: "row", gap: 4, padding: 12 },
  rung: { flex: 1, borderRadius: 8, paddingVertical: 5, alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, minHeight: 52 },
  rank: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
});
