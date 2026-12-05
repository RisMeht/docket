import { useMemo, useState } from "react";
import { Alert, Animated, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { Icon, type IconName } from "../../../components/icon";
import { Bar, Card, EmptyScreen, EmptyState, GlassButton, ListCard, PressScale, Ring, SectionHeader, T } from "../../../components/ui";
import { CHEST, chestState, chestTier } from "@/lib/rewards/daily";
import { itemById } from "@/lib/rewards/catalog";
import { rewardsAct, useRewards } from "../../../lib/rewards";
import { useStore } from "../../../lib/store";
import { playSound } from "../../../lib/sound";
import { radius, soft, type, useTheme } from "../../../lib/theme";

const narrow = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
const GEM = "#3fa8f5";
const FLAME = "#ff7a1a";

/**
 * Rewards, on the website's own engine and the same server state: level,
 * streak, gems, the daily box, today's quests and badges. Spending happens
 * in the Shop, wearing things in your Locker.
 */
export default function Rewards() {
  const t = useTheme();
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

        <Card pad={0}>
          <View style={[styles.wash, { backgroundColor: soft(t.accent, t.dark ? 0.22 : 0.12) }]} />
          <View style={styles.hero}>
            <Ring value={progress.levelProgress} size={116} stroke={11} color={t.accent}>
              <T v="caption2" c="secondary" style={{ fontWeight: "700", letterSpacing: 0.5 }}>LEVEL</T>
              <Text style={[styles.level, type.rounded, { color: t.label }]}>{progress.level}</Text>
            </Ring>
            <T v="title2" style={{ marginTop: 12 }}>{progress.levelTitle}</T>
            <T v="subhead" c="secondary" style={type.num}>{`${progress.earned.toLocaleString()} XP  ·  ${Math.max(0, progress.levelTo - progress.earned).toLocaleString()} to level ${progress.level + 1}`}</T>
            <View style={styles.heroStats}>
              <Big symbol="flame.fill" color={FLAME} value={String(progress.streak)} label="day streak" />
              <Big symbol="diamond.fill" color={GEM} value={balance.toLocaleString()} label="gems" />
              <Big symbol="bolt.fill" color={t.gold} value={String(progress.todayXp)} label="XP today" />
            </View>
          </View>
        </Card>

        <View style={styles.row2}>
          <PressScale style={{ flex: 1 }} onPress={() => router.push("/rewards/shop")} accessibilityRole="button" accessibilityLabel="Shop">
            <Card style={styles.tile}>
              <View style={[styles.tileIcon, { backgroundColor: "#af52de" }]}>
                <Icon name="bag.fill" size={18} tintColor="#fff" />
              </View>
              <T v="headline">Shop</T>
              <T v="caption" c="secondary">Spend gems</T>
            </Card>
          </PressScale>
          <PressScale style={{ flex: 1 }} onPress={() => router.push("/rewards/style")} accessibilityRole="button" accessibilityLabel="Locker">
            <Card style={styles.tile}>
              <View style={[styles.tileIcon, { backgroundColor: "#ff9500" }]}>
                <Icon name="tshirt.fill" size={18} tintColor="#fff" />
              </View>
              <T v="headline">Locker</T>
              <T v="caption" c="secondary">{`${state.unlocked.length} owned`}</T>
            </Card>
          </PressScale>
          <PressScale style={{ flex: 1 }} onPress={() => router.push("/rewards/league")} accessibilityRole="button" accessibilityLabel="League">
            <Card style={styles.tile}>
              <View style={[styles.tileIcon, { backgroundColor: "#34c759" }]}>
                <Icon name="trophy.fill" size={18} tintColor="#fff" />
              </View>
              <T v="headline">League</T>
              <T v="caption" c="secondary">This week</T>
            </Card>
          </PressScale>
        </View>

        <SectionHeader title="Daily box" style={styles.section} />
        <Card>
          <View style={styles.chest}>
            <Animated.View style={[styles.chestIcon, { backgroundColor: soft(tier.color, 0.2), transform: [{ scale: pop }] }]}>
              <Icon name={chest === "opened" ? "gift" : "gift.fill"} size={30} tintColor={chest === "locked" ? t.tertiary : tier.color} />
            </Animated.View>
            <View style={{ flex: 1, gap: 3 }}>
              <T v="headline">{tier.name}</T>
              <T v="footnote" c="secondary">
                {chest === "opened" ? "Opened. A new one comes tomorrow." : chest === "locked" ? "Finish one thing today to open it." : `${tier.min} to ${tier.max} gems, maybe a surprise.`}
              </T>
              {progress.streak < 7 ? <T v="caption" c="tertiary">{progress.streak < 3 ? "Keep a 3-day streak for a better box." : "Keep a 7-day streak for the best box."}</T> : null}
            </View>
          </View>
          {chest === "ready" ? <GlassButton prominent title="Open it" symbol="sparkles" busy={busy} onPress={openChest} style={{ marginTop: 14 }} /> : null}
        </Card>

        <SectionHeader title="Streak" style={styles.section} />
        <Card>
          <View style={styles.week}>
            {week.map((d, i) => (
              <View key={i} style={styles.weekDay}>
                <View style={[styles.flame, { backgroundColor: d.on ? soft(FLAME, 0.18) : d.held ? t.platter : "transparent", borderColor: d.today ? t.accent : "transparent" }]}>
                  <Icon name={d.held && !d.on ? "snowflake" : "flame.fill"} size={16} tintColor={d.on ? FLAME : d.held ? "#5ac8fa" : t.tertiary} />
                </View>
                <T v="caption2" c={d.today ? "accent" : "tertiary"} style={{ fontWeight: "700" }}>{d.label}</T>
              </View>
            ))}
          </View>
          <T v="footnote" c={progress.streakAtRisk ? "red" : "secondary"} style={{ marginTop: 12 }}>
            {progress.streakAtRisk ? "Finish one thing today to keep your streak." : progress.streak ? `Longest streak: ${progress.longestStreak} days.` : "Finish something today to start a streak."}
          </T>
          {state.freezes ? <T v="caption" c="tertiary" style={{ marginTop: 4 }}>{`${state.freezes} streak freeze${state.freezes === 1 ? "" : "s"} saved for a missed day.`}</T> : null}
        </Card>

        {progress.quests.length ? (
          <>
            <SectionHeader title="Today's quests" style={styles.section} count={progress.quests.filter((q) => q.done).length} />
            <ListCard inset={58}>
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

        <SectionHeader title="Badges" count={earned} style={styles.section} />
        <View style={styles.badges}>
          {progress.badges
            .slice()
            .sort((x, y) => Number(y.earned) - Number(x.earned) || y.value / y.goal - x.value / x.goal)
            .map((b) => (
              <Card key={b.id} style={styles.badge} pad={12}>
                <View style={styles.badgeInner} accessible accessibilityLabel={`${b.name}. ${b.earned ? "Earned." : `${Math.min(b.value, b.goal)} of ${b.goal}.`} ${b.desc}`}>
                  <View style={[styles.badgeIcon, { backgroundColor: b.earned ? soft("#f5b301", 0.2) : t.platter }]}>
                    <Icon name={b.earned ? "medal.fill" : "lock.fill"} size={18} tintColor={b.earned ? "#e0a100" : t.tertiary} />
                  </View>
                  <T v="footnote" numberOfLines={1} c={b.earned ? "label" : "secondary"} style={{ fontWeight: "700", textAlign: "center" }}>{b.name}</T>
                  {b.earned ? (
                    <T v="caption" c="secondary" numberOfLines={2} style={{ textAlign: "center" }}>{b.desc}</T>
                  ) : (
                    <View style={{ alignSelf: "stretch", gap: 4 }}>
                      <Bar value={Math.min(1, b.value / b.goal)} color={t.accent} height={4} />
                      <T v="caption2" c="tertiary" style={{ textAlign: "center" }}>{`${Math.min(b.value, b.goal)} of ${b.goal}`}</T>
                    </View>
                  )}
                </View>
              </Card>
            ))}
        </View>
      </ScrollView>
    </Backdrop>
  );
}

function Big({ symbol, color, value, label }: { symbol: IconName; color: string; value: string; label: string }) {
  return (
    <View style={styles.big} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Icon name={symbol} size={16} tintColor={color} />
        <T v="title3" style={[type.rounded, { fontWeight: "700" }]}>{value}</T>
      </View>
      <T v="caption" c="secondary">{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 150, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderCurve: "continuous" },
  hero: { alignItems: "center", paddingVertical: 24, paddingHorizontal: 16, gap: 2 },
  level: { fontSize: 40, fontWeight: "800", letterSpacing: -0.5, marginTop: -2 },
  heroStats: { flexDirection: "row", alignSelf: "stretch", marginTop: 20 },
  big: { flex: 1, alignItems: "center", gap: 2 },
  row2: { flexDirection: "row", gap: 10, marginTop: 14 },
  tile: { gap: 4, minHeight: 112 },
  tileIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  section: { marginTop: 24 },
  chest: { flexDirection: "row", alignItems: "center", gap: 14 },
  chestIcon: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  weekDay: { alignItems: "center", gap: 5 },
  flame: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", borderWidth: 1.5 },
  quest: { flexDirection: "row", gap: 12, padding: 14, alignItems: "flex-start" },
  questIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  questTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  badge: { width: "31%", flexGrow: 1 },
  badgeInner: { alignItems: "center", gap: 6, minHeight: 112 },
  badgeIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
