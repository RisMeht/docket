import { useMemo, useState } from "react";
import { Alert, Animated, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Stack, router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { Avatar } from "../../../components/avatar";
import { Fluent } from "../../../components/item-art";
import { useUnread } from "../../../components/header";
import { GemCount } from "./shop";
import { Icon } from "../../../components/icon";
import { Bar, Card, EmptyScreen, GlassButton, ListCard, PressScale, T } from "../../../components/ui";
import { CHEST, chestState, chestTier } from "@/lib/rewards/daily";
import { itemById } from "@/lib/rewards/catalog";
import { rewardsAct, useRewards } from "../../../lib/rewards";
import { useStore } from "../../../lib/store";
import { playSound } from "../../../lib/sound";
import { soft, type, useTheme } from "../../../lib/theme";

const narrow = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
const FLAME = "#ff7a1a";

/**
 * Rewards, on the website's own engine and the same server state: level,
 * streak, gems, the daily box, today's quests and badges. Spending happens
 * in the Shop, wearing things in your Locker.
 */
export default function Rewards() {
  const t = useTheme();
  const unread = useUnread();
  const { refreshing, refresh } = useStore();
  const { progress, balance, enabled, failed, reload, state } = useRewards();
  const [busy, setBusy] = useState(false);
  const [pop] = useState(() => new Animated.Value(1));

  const week = useMemo(() => {
    if (!progress) return [];
    const active = new Set(progress.activeDays);
    const held = new Set(progress.heldDays);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      return { label: narrow.format(d), on: active.has(iso), held: held.has(iso), today: i === 6 };
    });
  }, [progress]);

  const start = async () => {
    setBusy(true);
    try {
      await rewardsAct({ type: "start" });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Alert.alert("Couldn't start Rewards", e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!state || !progress) {
    return (
      <Backdrop>
        <Stack.Screen options={{ title: "Rewards" }} />
        {!state && !failed ? (
          <EmptyScreen symbol="trophy.fill" title="Earn as you get work done" body="Finish assignments and tasks to earn XP and gems, keep a streak, and spend gems in the Shop." action={busy ? "Starting…" : "Start earning"} onAction={start} />
        ) : (
          <EmptyScreen symbol="trophy.fill" title={failed ? "Couldn't load Rewards" : "Loading Rewards"} body={failed ? "Check your connection and try again." : undefined} action={failed ? "Try again" : undefined} onAction={reload} />
        )}
      </Backdrop>
    );
  }

  const chest = chestState(progress.todayDone, progress.today, (state.prefs as { chest?: { day: string } }).chest);
  const tier = CHEST[chestTier(progress.streak)];
  const openChest = async () => {
    if (chest !== "ready" || busy) return;
    setBusy(true);
    try {
      const r = await rewardsAct<{ gems: number; item: string | null }>({ type: "chest" });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      playSound("sound-chime");
      Animated.sequence([Animated.spring(pop, { toValue: 1.15, useNativeDriver: true, speed: 30 }), Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 12 })]).start();
      const prize = r.prize ?? (state.prefs as { chest?: { gems?: number; item?: string | null } }).chest;
      const item = prize?.item ? itemById(prize.item)?.name : null;
      Alert.alert(`${tier.name} opened`, `+${prize?.gems ?? 0} gems${item ? ` and ${item}` : ""}.`);
    } catch (e) {
      Alert.alert("Not yet", e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  };

  const earned = progress.badges.filter((b) => b.earned).length;

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Rewards" }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.View>
          <GemCount balance={balance} />
        </Stack.Toolbar.View>
        <Stack.Toolbar.Button icon="tray" accessibilityLabel={unread ? `Inbox, ${unread} unread` : "Inbox"} onPress={() => router.push("/inbox")}>
          {unread ? <Stack.Toolbar.Badge>{String(unread)}</Stack.Toolbar.Badge> : null}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { Promise.all([refresh(), reload()]).catch(() => {}); }} />}
      >
        {!enabled ? (
          <Card style={{ marginBottom: 14 }}>
            <T v="callout" c="secondary">Rewards are paused. Turn them back on in Settings, then Rewards.</T>
          </Card>
        ) : null}

        <Card>
          <View style={styles.hero}>
            <Avatar look={(state.prefs as { avatar?: never }).avatar ?? null} size={112} frame="bust" style={{ borderRadius: 24 }} />
            <View style={{ flex: 1, gap: 4 }}>
              <T v="title1" style={type.num}>{`Level ${progress.level}`}</T>
              <T v="subhead" c="secondary" numberOfLines={2}>{progress.levelTitle}</T>
              <View style={{ marginTop: 8 }}><Bar value={progress.levelProgress} color={t.accent} /></View>
              <T v="footnote" c="secondary" style={type.num}>{`${Math.max(0, progress.levelTo - progress.earned).toLocaleString()} XP to level ${progress.level + 1}`}</T>
            </View>
          </View>
          <View style={[styles.heroStats, { borderTopColor: t.separator }]}>
            <Big art="fire" value={String(progress.streak)} label="day streak" />
            <Big art="gem-stone" value={balance.toLocaleString()} label="gems" />
            <Big art="high-voltage" value={String(progress.todayXp)} label="XP today" />
          </View>
        </Card>

        <View style={styles.row2}>
          <PressScale style={{ flex: 1 }} onPress={() => router.push("/rewards/shop")} accessibilityRole="button" accessibilityLabel="Shop">
            <Card style={styles.tile}>
              <Fluent name="package" size={44} />
              <T v="headline">Shop</T>
              <T v="footnote" c="secondary">Spend gems</T>
            </Card>
          </PressScale>
          <PressScale style={{ flex: 1 }} onPress={() => router.push("/rewards/style")} accessibilityRole="button" accessibilityLabel="Locker">
            <Card style={styles.tile}>
              <Fluent name="running-shoe" size={44} />
              <T v="headline">Locker</T>
              <T v="footnote" c="secondary">{`${state.unlocked.length} owned`}</T>
            </Card>
          </PressScale>
          <PressScale style={{ flex: 1 }} onPress={() => router.push("/rewards/league")} accessibilityRole="button" accessibilityLabel="League">
            <Card style={styles.tile}>
              <Fluent name="trophy" size={44} />
              <T v="headline">League</T>
              <T v="footnote" c="secondary">This week</T>
            </Card>
          </PressScale>
        </View>

        <Card style={styles.section}>
          <View style={styles.chest}>
            <Animated.View style={[styles.chestIcon, { opacity: chest === "ready" ? 1 : 0.55, transform: [{ scale: pop }] }]}>
              <Fluent name={chest === "opened" ? "package" : "wrapped-gift"} size={60} />
            </Animated.View>
            <View style={{ flex: 1, gap: 3 }}>
              <T v="headline">{tier.name}</T>
              <T v="footnote" c="secondary">
                {chest === "opened" ? "Opened. A new one comes tomorrow." : chest === "locked" ? "Finish one thing today to open it." : `${tier.min} to ${tier.max} gems, maybe a surprise.`}
              </T>
              {progress.streak < 7 ? <T v="footnote" c="secondary">{progress.streak < 3 ? "Keep a 3-day streak for a better box." : "Keep a 7-day streak for the best box."}</T> : null}
            </View>
          </View>
          {chest === "ready" ? <GlassButton prominent title="Open it" symbol="gift.fill" busy={busy} onPress={openChest} style={{ marginTop: 14 }} /> : null}
        </Card>

        <Card style={styles.section}>
          <T v="title2" accessibilityRole="header" style={{ marginBottom: 16 }}>Streak</T>
          <View style={styles.week}>
            {week.map((d, i) => (
              <View key={i} style={styles.weekDay}>
                <View style={[styles.flame, { backgroundColor: d.on ? soft(FLAME, 0.18) : d.held ? t.platter : "transparent", borderColor: d.today ? t.accent : "transparent" }]}>
                  <Icon name={d.held && !d.on ? "snowflake" : "flame.fill"} size={16} tintColor={d.on ? FLAME : d.held ? "#5ac8fa" : t.tertiary} />
                </View>
                <T v="footnote" c={d.today ? "accent" : "secondary"} style={{ fontWeight: "700" }}>{d.label}</T>
              </View>
            ))}
          </View>
          <T v="footnote" c={progress.streakAtRisk ? "red" : "secondary"} style={{ marginTop: 12 }}>
            {progress.streakAtRisk ? "Finish one thing today to keep your streak." : progress.streak ? `Longest streak: ${progress.longestStreak} ${progress.longestStreak === 1 ? "day" : "days"}.` : "Finish something today to start a streak."}
          </T>
          {state.freezes ? <T v="footnote" c="secondary" style={{ marginTop: 4 }}>{`${state.freezes} streak freeze${state.freezes === 1 ? "" : "s"} saved for a missed day.`}</T> : null}
        </Card>

        {progress.quests.length ? (
          <>
            <ListCard inset={58} style={styles.section}>
              <View style={styles.cardHead}>
                <T v="title2" accessibilityRole="header">Today&apos;s quests</T>
                <T v="headline" c="secondary" style={type.num}>{`${progress.quests.filter((q) => q.done).length}/${progress.quests.length}`}</T>
              </View>
              {progress.quests.map((q) => (
                <View key={q.id} style={styles.quest}>
                  <View style={[styles.questIcon, { backgroundColor: q.done ? t.greenSoft : t.platter }]}>
                    <Icon name={q.done ? "checkmark" : "target"} size={15} weight="bold" tintColor={q.done ? t.green : t.secondary} />
                  </View>
                  <View style={{ flex: 1, gap: 5 }}>
                    <View style={styles.questTop}>
                      <T v="subhead" style={{ fontWeight: "600", flex: 1, textDecorationLine: q.done ? "line-through" : "none" }} c={q.done ? "secondary" : "label"}>{q.title}</T>
                      <T v="footnote" c="gold" style={[type.num, { fontWeight: "700" }]}>{`+${q.xp} XP`}</T>
                    </View>
                    {!q.done ? <Bar value={q.progress} color={t.accent} height={5} /> : null}
                    <T v="footnote" c="secondary">{q.hint}</T>
                  </View>
                </View>
              ))}
            </ListCard>
          </>
        ) : null}

        <Card style={styles.section}>
        <View style={[styles.cardHead, { paddingHorizontal: 0, paddingTop: 0 }]}>
          <T v="title2" accessibilityRole="header">Badges</T>
          <T v="headline" c="secondary" style={type.num}>{`${earned}/${progress.badges.length}`}</T>
        </View>
        <View style={styles.badges}>
          {progress.badges
            .slice()
            .sort((x, y) => Number(y.earned) - Number(x.earned) || y.value / y.goal - x.value / x.goal)
            .map((b) => (
              <View key={b.id} style={[styles.badge, { backgroundColor: t.fill }]}>
                <View style={styles.badgeInner} accessible accessibilityLabel={`${b.name}. ${b.earned ? "Earned." : `${Math.min(b.value, b.goal)} of ${b.goal}.`} ${b.desc}`}>
                  <View style={[styles.badgeIcon, !b.earned && { opacity: 0.35 }]}>
                    <Fluent name={b.earned ? "sports-medal" : "locked"} size={40} />
                  </View>
                  <T v="footnote" numberOfLines={1} c={b.earned ? "label" : "secondary"} style={{ fontWeight: "700", textAlign: "center" }}>{b.name}</T>
                  {b.earned ? (
                    <T v="footnote" c="secondary" numberOfLines={2} style={{ textAlign: "center" }}>{b.desc}</T>
                  ) : (
                    <View style={{ alignSelf: "stretch", gap: 4 }}>
                      <Bar value={Math.min(1, b.value / b.goal)} color={t.accent} height={4} />
                      <T v="footnote" c="secondary" style={{ textAlign: "center" }}>{`${Math.min(b.value, b.goal)} of ${b.goal}`}</T>
                    </View>
                  )}
                </View>
              </View>
            ))}
        </View>
        </Card>
      </ScrollView>
    </Backdrop>
  );
}

function Big({ art, value, label }: { art: string; value: string; label: string }) {
  return (
    <View style={styles.big} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Fluent name={art} size={22} />
        <T v="title3" style={[type.rounded, { fontWeight: "700" }]}>{value}</T>
      </View>
      <T v="caption" c="secondary">{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  hero: { flexDirection: "row", alignItems: "center", gap: 16 },
  heroStats: { flexDirection: "row", alignSelf: "stretch", marginTop: 16, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth },
  big: { flex: 1, alignItems: "center", gap: 2 },
  row2: { flexDirection: "row", gap: 12, marginTop: 16 },
  tile: { gap: 4, minHeight: 112 },
  tileIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  section: { marginTop: 24 },
  chest: { flexDirection: "row", alignItems: "center", gap: 14 },
  chestIcon: { width: 60, height: 60, alignItems: "center", justifyContent: "center" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  weekDay: { alignItems: "center", gap: 5 },
  flame: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", borderWidth: 1.5 },
  quest: { flexDirection: "row", gap: 12, padding: 14, alignItems: "flex-start" },
  questIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  questTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  badge: { width: "47%", flexGrow: 1, borderRadius: 18, padding: 12, borderCurve: "continuous" },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
  badgeInner: { alignItems: "center", gap: 6, minHeight: 112 },
  badgeIcon: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
});
