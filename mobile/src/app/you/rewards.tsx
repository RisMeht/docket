import { useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Icon } from "../../components/icon";
import { Bar, Card, GlassPill, ListCard, Ring, SectionHeader, withAlpha } from "../../components/ui";
import { Empty } from "../../components/empty";
import { Backdrop } from "../../components/wallpaper";
import { useRewards } from "../../lib/rewards";
import { useStore } from "../../lib/store";
import { openWeb } from "../../lib/web";
import { type, useTheme } from "../../lib/theme";

const narrow = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });

/*
 * Rewards on the phone: level, streak, gems, today's quests and badges,
 * worked out with the website's own rewards engine so every number matches.
 * The shop and avatar studio draw with the website's art, so they open
 * there.
 */
export default function Rewards() {
  const t = useTheme();
  const { refreshing, refresh } = useStore();
  const { progress, balance, enabled, failed, reload, state } = useRewards();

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

  if (!progress) {
    return (
      <Backdrop>
        <Empty symbol="trophy.fill" title={failed ? "Couldn't load Rewards" : !state ? "Rewards start on the web" : "Loading Rewards"} body={failed ? "Check your connection and pull down to try again." : !state ? "Open Rewards on docketplanner.me once to start earning." : undefined} />
      </Backdrop>
    );
  }

  return (
    <Backdrop>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              await Promise.all([refresh(), reload()]);
            }}
          />
        }
      >
        {!enabled ? (
          <Card style={{ marginBottom: 14 }}>
            <Text style={[type.callout, { color: t.secondary }]}>Rewards are turned off. Turn them back on in Settings on the web.</Text>
          </Card>
        ) : null}

        <Card padded={false}>
          <View style={[styles.wash, { backgroundColor: withAlpha(t.accent.startsWith("#") ? t.accent : "#2d6aa3", 0.12) }]} />
          <View style={styles.hero}>
            <Ring size={112} stroke={11} progress={progress.levelProgress} color={t.accent}>
              <Text style={[type.caption2, { color: t.secondary }]}>Level</Text>
              <Text style={[styles.level, type.rounded, { color: t.label }]}>{progress.level}</Text>
            </Ring>
            <Text style={[type.title2, { color: t.label, marginTop: 10 }]}>{progress.levelTitle}</Text>
            <Text style={[type.subhead, type.num, { color: t.secondary }]}>{`${progress.earned.toLocaleString()} XP  ·  ${Math.max(0, progress.levelTo - progress.earned).toLocaleString()} to level ${progress.level + 1}`}</Text>
            <View style={styles.heroStats}>
              <Big symbol="flame.fill" color="#ff7a1a" value={String(progress.streak)} label={progress.streak === 1 ? "day streak" : "day streak"} />
              <Big symbol="diamond.fill" color="#3fa8f5" value={balance.toLocaleString()} label="gems" />
              <Big symbol="bolt.fill" color={t.gold} value={String(progress.todayXp)} label="XP today" />
            </View>
          </View>
        </Card>

        <View style={styles.section}>
          <SectionHeader title="This week" />
          <Card>
            <View style={styles.week}>
              {week.map((d, i) => (
                <View key={i} style={styles.weekDay}>
                  <View style={[styles.flame, { backgroundColor: d.on ? withAlpha("#ff7a1a", 0.16) : d.held ? t.platter : "transparent", borderColor: d.today ? t.accent : "transparent" }]}>
                    <Icon name="flame.fill" size={15} tintColor={d.on ? "#ff7a1a" : t.tertiary} />
                  </View>
                  <Text style={[type.caption2, { color: d.today ? t.accent : t.tertiary }]}>{d.label}</Text>
                </View>
              ))}
            </View>
            <Text style={[type.footnote, { color: progress.streakAtRisk ? t.red : t.secondary, marginTop: 12 }]}>
              {progress.streakAtRisk
                ? "Finish one thing today to keep your streak."
                : progress.streak
                  ? `Longest streak: ${progress.longestStreak} days.`
                  : "Finish something today to start a streak."}
            </Text>
          </Card>
        </View>

        {progress.quests.length ? (
          <View style={styles.section}>
            <SectionHeader title="Today's quests" />
            <ListCard>
              {progress.quests.map((q) => (
                <View key={q.id} style={styles.quest}>
                  <View style={[styles.questIcon, { backgroundColor: q.done ? t.greenSoft : t.platter }]}>
                    <Icon name={q.done ? "checkmark" : "target"} size={15} weight="bold" tintColor={q.done ? t.green : t.secondary} />
                  </View>
                  <View style={{ flex: 1, gap: 5 }}>
                    <View style={styles.questTop}>
                      <Text style={[type.subhead, { color: t.label, fontWeight: "600", flex: 1 }]}>{q.title}</Text>
                      <Text style={[type.footnote, type.num, { color: t.gold, fontWeight: "700" }]}>{`+${q.xp} XP`}</Text>
                    </View>
                    {!q.done ? <Bar progress={q.progress} color={t.accent} height={5} /> : null}
                    <Text style={[type.footnote, { color: t.secondary }]}>{q.hint}</Text>
                  </View>
                </View>
              ))}
            </ListCard>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionHeader title="Badges" count={progress.badges.filter((b) => b.earned).length} />
          <View style={styles.badges}>
            {progress.badges
              .slice()
              .sort((x, y) => Number(y.earned) - Number(x.earned) || y.value / y.goal - x.value / x.goal)
              .map((b) => (
                <Card key={b.id} style={styles.badge} padded={false}>
                  <View style={styles.badgeInner}>
                    <View style={[styles.badgeIcon, { backgroundColor: b.earned ? withAlpha("#f5b301", 0.18) : t.platter }]}>
                      <Icon name={b.earned ? "medal.fill" : "lock.fill"} size={18} tintColor={b.earned ? "#e0a100" : t.tertiary} />
                    </View>
                    <Text numberOfLines={1} style={[type.footnote, { color: b.earned ? t.label : t.secondary, fontWeight: "700", textAlign: "center" }]}>
                      {b.name}
                    </Text>
                    <Text numberOfLines={2} style={[type.caption, { color: t.secondary, textAlign: "center" }]}>
                      {b.earned ? b.desc : `${Math.min(b.value, b.goal)} of ${b.goal}`}
                    </Text>
                  </View>
                </Card>
              ))}
          </View>
        </View>

        <View style={styles.section}>
          <GlassPill symbol="bag.fill" title="Open the shop" onPress={() => openWeb("/rewards")} />
          <Text style={[type.footnote, { color: t.secondary, textAlign: "center", marginTop: 8 }]}>Spend gems on avatar pieces, companions and effects on docketplanner.me.</Text>
        </View>
      </ScrollView>
    </Backdrop>
  );
}

function Big({ symbol, color, value, label }: { symbol: "flame.fill" | "diamond.fill" | "bolt.fill"; color: string; value: string; label: string }) {
  const t = useTheme();
  return (
    <View style={styles.big} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Icon name={symbol} size={16} tintColor={color} />
        <Text style={[type.title3, type.rounded, { color: t.label, fontWeight: "700" }]}>{value}</Text>
      </View>
      <Text style={[type.caption, { color: t.secondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  wash: { position: "absolute", top: 0, left: 0, right: 0, height: 150 },
  hero: { alignItems: "center", paddingVertical: 22, paddingHorizontal: 16, gap: 2 },
  level: { fontSize: 38, fontWeight: "800", letterSpacing: -0.5, marginTop: -2 },
  heroStats: { flexDirection: "row", alignSelf: "stretch", marginTop: 18 },
  big: { flex: 1, alignItems: "center", gap: 2 },
  section: { marginTop: 24 },
  week: { flexDirection: "row", justifyContent: "space-between" },
  weekDay: { alignItems: "center", gap: 5 },
  flame: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", borderWidth: 1.5 },
  quest: { flexDirection: "row", gap: 12, padding: 14, alignItems: "flex-start" },
  questIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  questTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  badges: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  badge: { width: "31.8%" },
  badgeInner: { alignItems: "center", padding: 12, gap: 5, minHeight: 124 },
  badgeIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
