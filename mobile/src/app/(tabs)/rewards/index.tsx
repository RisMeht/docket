import { useEffect, useMemo, useState } from "react";
import { Alert, FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Backdrop } from "../../../components/wallpaper";
import { Segmented } from "../../../components/segmented";
import { Icon } from "../../../components/icon";
import { Avatar } from "../../../components/avatar";
import { ItemArt, type Wearer } from "../../../components/item-art";
import { Bar, EmptyScreen, Glass, GlassButton, PressScale, SectionHeader, T } from "../../../components/ui";
import { GEM, ItemSheet, isWorn, priceOf } from "../../../components/item-sheet";
import { RARITY, SHOP, WINTER_MARKET, availability, currentDrop, dealOfDay, dropEnd, itemById, type ShopItem } from "@/lib/rewards/catalog";
import { DEPARTMENTS, SHELVES, newArrivals, shopVisible, weeklyPicks, type Department } from "@/lib/rewards/shop";
import { HOLIDAY } from "@/lib/rewards/holiday";
import { rewardsAct, useRewards } from "../../../lib/rewards";
import { useStore } from "../../../lib/store";
import { type, useTheme } from "../../../lib/theme";
import type { AvatarConfig } from "@/lib/rewards/avatar";

type Tab = "featured" | Department;
const TABS: Tab[] = ["featured", ...DEPARTMENTS.map((d) => d.id)];
const FLAME = "#ff7a1a";

/**
 * Rewards and the Shop in one tab: you and your progress up top, gems
 * always in the bar, then a big featured piece and shelves of real item
 * art by rarity. Tap a piece to see it on you, buy it and wear it; every
 * action goes to the same server as the website.
 */
export default function RewardsTab() {
  const t = useTheme();
  const { me, refreshing, refresh } = useStore();
  const { state, progress, balance, failed, reload } = useRewards();
  const [tab, setTab] = useState<Tab>("featured");
  const [open, setOpen] = useState<ShopItem | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const day = progress?.today ?? new Date().toISOString().slice(0, 10);
  const level = progress?.level ?? 1;
  const wearer: Wearer = { avatar: (state?.prefs as { avatar?: Partial<AvatarConfig> } | undefined)?.avatar ?? null, name: me?.name ?? "You" };

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const drop = currentDrop(now);
  const dropItems = useMemo(() => (drop ? SHOP.filter((i) => i.drop === drop.drop.id && shopVisible(i)) : []), [drop]);
  const deal = dealOfDay(day);
  const dealItem = deal ? itemById(deal.id) : undefined;
  const fresh = useMemo(() => newArrivals(day, now).slice(0, 10), [day, now]);
  const picks = useMemo(() => weeklyPicks(day, now), [day, now]);
  const holiday = day >= HOLIDAY.starts && day <= HOLIDAY.ends ? WINTER_MARKET.filter((i) => shopVisible(i)) : [];
  const featured = dealItem ?? dropItems[0] ?? picks[0] ?? fresh[0];

  const shelves = useMemo(() => {
    if (tab === "featured") return [];
    return SHELVES.filter((s) => s.dept === tab)
      .map((s) => ({ s, items: SHOP.filter((i) => s.match(i) && shopVisible(i) && !i.setReward && !i.holiday && (availability(i, day, { now }).ok || state?.unlocked.includes(i.id))).sort((a, b) => a.price - b.price) }))
      .filter((x) => x.items.length);
  }, [tab, day, now, state?.unlocked]);

  const gems = (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.View>
        <View style={styles.gems} accessible accessibilityLabel={`${balance} gems`}>
          <Icon name="diamond.fill" size={16} tintColor={GEM} />
          <Text style={[type.headline, type.rounded, { color: t.label, fontWeight: "800" }]}>{balance.toLocaleString()}</Text>
        </View>
      </Stack.Toolbar.View>
    </Stack.Toolbar>
  );

  if (!state || !progress) {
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
    return (
      <Backdrop bare>
        {!state && !failed ? (
          <EmptyScreen symbol="diamond.fill" title="Earn as you get work done" body="Finish assignments and tasks to earn gems, keep a streak and dress up your character." action={busy ? "Starting…" : "Start earning"} onAction={start} />
        ) : (
          <EmptyScreen symbol="diamond.fill" title={failed ? "Couldn't load Rewards" : "Loading Rewards"} body={failed ? "Check your connection and try again." : undefined} action={failed ? "Try again" : undefined} onAction={reload} />
        )}
      </Backdrop>
    );
  }

  const left = drop ? Math.max(0, dropEnd(drop.drop) - now) : 0;
  const leftLabel = left > 86_400_000 ? `${Math.ceil(left / 86_400_000)} days left` : `${Math.ceil(left / 3_600_000)} hours left`;
  const card = (item: ShopItem) => <ItemCard key={item.id} item={item} owned={state.unlocked.includes(item.id)} worn={isWorn(item, state, (me?.look as { scene?: string } | undefined)?.scene)} price={priceOf(item, day)} me={wearer} onPress={() => setOpen(item)} />;

  return (
    <Backdrop bare>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { Promise.all([refresh(), reload()]).catch(() => {}); }} />}>
        {/* You: your character, level and streak. */}
        <PressScale onPress={() => router.push("/rewards/progress")} accessibilityRole="button" accessibilityLabel={`Level ${level}, ${progress.streak} day streak. Your progress`} scaleTo={0.985}>
          <Glass style={styles.hero}>
            <Avatar config={wearer.avatar} size={104} />
            <View style={{ flex: 1, gap: 6 }}>
              <T v="title2" numberOfLines={1}>{`Level ${level}`}</T>
              <T v="subhead" c="secondary" numberOfLines={1}>
                {progress.levelTitle}
              </T>
              <Bar value={progress.levelProgress} color={t.accent} height={8} />
              <View style={styles.heroMeta}>
                <Icon name="flame.fill" size={15} tintColor={progress.streak && !progress.streakAtRisk ? FLAME : t.tertiary} />
                <T v="subhead" style={{ fontWeight: "600" }}>{progress.streak === 1 ? "1 day" : `${progress.streak} days`}</T>
                <View style={{ flex: 1 }} />
                <T v="subhead" c="accent" style={{ fontWeight: "600" }}>
                  Progress
                </T>
                <Icon name="chevron.right" size={12} weight="semibold" tintColor={t.accent} />
              </View>
            </View>
          </Glass>
        </PressScale>

        <Segmented style={styles.segment} values={["Featured", ...DEPARTMENTS.map((d) => (d.id === "companion" ? "Pets" : d.id === "avatar" ? "You" : d.label))]} selectedIndex={TABS.indexOf(tab)} onChange={(e) => { Haptics.selectionAsync(); setTab(TABS[e.nativeEvent.selectedSegmentIndex]); }} appearance={t.dark ? "dark" : "light"} />

        {tab === "featured" ? (
          <>
            {featured ? (
              <PressScale onPress={() => setOpen(featured)} accessibilityRole="button" accessibilityLabel={`Featured: ${featured.name}`} scaleTo={0.985}>
                <Glass style={styles.featured}>
                  <View style={styles.featuredArt}>
                    <ItemArt item={featured} size={196} me={wearer} />
                  </View>
                  <View style={styles.featuredBody}>
                    <View style={styles.tags}>
                      <Text style={[styles.tag, { color: t.green, backgroundColor: `${t.green}22` }]}>{dealItem === featured ? "40% off today" : dropItems[0] === featured ? "Limited" : "Featured"}</Text>
                      {featured.rarity ? <Rarity r={featured.rarity} /> : null}
                    </View>
                    <T v="title1" numberOfLines={2}>{featured.name}</T>
                    <T v="body" c="secondary" numberOfLines={2}>
                      {featured.desc}
                    </T>
                    <View style={styles.buyRow}>
                      <Price n={priceOf(featured, day)} was={priceOf(featured, day) !== featured.price ? featured.price : undefined} big />
                      <View style={{ flex: 1 }} />
                      <GlassButton prominent small title={state.unlocked.includes(featured.id) ? "Owned" : "See it on you"} onPress={() => setOpen(featured)} />
                    </View>
                  </View>
                </Glass>
              </PressScale>
            ) : null}

            {drop && dropItems.length ? (
              <>
                <SectionHeader title={drop.drop.name} />
                <T v="subhead" c="red" style={styles.lede}>{drop.open ? `Limited drop · ${leftLabel}` : "Coming soon"}</T>
                <Rail items={dropItems} card={card} />
              </>
            ) : null}
            {fresh.length ? (
              <>
                <SectionHeader title="New" />
                <Rail items={fresh} card={card} />
              </>
            ) : null}
            {picks.length ? (
              <>
                <SectionHeader title="This week's picks" />
                <Rail items={picks} card={card} />
              </>
            ) : null}
            {holiday.length ? (
              <>
                <SectionHeader title="Winter Market" />
                <T v="subhead" c="secondary" style={styles.lede}>Paid in candy canes you earn through December.</T>
                <Rail items={holiday} card={card} />
              </>
            ) : null}
          </>
        ) : (
          <>
            <T v="subhead" c="secondary" style={[styles.lede, { marginTop: 16 }]}>{DEPARTMENTS.find((d) => d.id === tab)?.line}</T>
            {shelves.map(({ s, items }) => (
              <View key={s.id}>
                <SectionHeader title={s.label} count={items.filter((i) => state.unlocked.includes(i.id)).length || undefined} />
                <Rail items={items} card={card} />
              </View>
            ))}
          </>
        )}
      </ScrollView>
      {gems}
      <ItemSheet item={open} onClose={() => setOpen(null)} state={state} balance={balance} level={level} day={day} />
    </Backdrop>
  );
}

function Rail({ items, card }: { items: ShopItem[]; card: (i: ShopItem) => React.ReactElement }) {
  return <FlatList horizontal data={items} keyExtractor={(i) => i.id} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail} style={styles.railOuter} renderItem={({ item }) => card(item)} />;
}

function Rarity({ r }: { r: NonNullable<ShopItem["rarity"]> }) {
  const x = RARITY[r];
  return (
    <View style={[styles.rarity, { backgroundColor: `${x.color}22` }]}>
      <View style={[styles.dot, { backgroundColor: x.color }]} />
      <Text style={[styles.rarityText, { color: x.color }]}>{x.label}</Text>
    </View>
  );
}

function Price({ n, was, big }: { n: number; was?: number; big?: boolean }) {
  const t = useTheme();
  return (
    <View style={styles.price}>
      <Icon name="diamond.fill" size={big ? 17 : 13} tintColor={GEM} />
      <Text style={[big ? type.title3 : type.subhead, type.rounded, { color: t.label, fontWeight: "800" }]}>{n.toLocaleString()}</Text>
      {was ? <Text style={[type.subhead, { color: t.tertiary, textDecorationLine: "line-through" }]}>{String(was)}</Text> : null}
    </View>
  );
}

function ItemCard({ item, owned, worn, price, me, onPress }: { item: ShopItem; owned: boolean; worn: boolean; price: number; me: Wearer; onPress: () => void }) {
  const t = useTheme();
  const rarity = item.rarity ? RARITY[item.rarity] : null;
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`${item.name}, ${rarity?.label ?? ""}, ${owned ? "owned" : `${price} gems`}`} style={{ width: 164 }}>
      <Glass style={styles.card}>
        <ItemArt item={item} size={140} me={me} />
        <T v="headline" numberOfLines={1} style={{ marginTop: 10 }}>
          {item.name}
        </T>
        <View style={styles.cardMeta}>
          {rarity ? <View style={[styles.dot, { backgroundColor: rarity.color }]} /> : null}
          <T v="footnote" c="secondary" numberOfLines={1} style={{ flex: 1 }}>
            {rarity?.label ?? " "}
          </T>
        </View>
        <View style={styles.cardMeta}>
          {worn ? (
            <>
              <Icon name="checkmark.circle.fill" size={15} tintColor={t.accent} />
              <T v="footnote" c="accent" style={{ fontWeight: "700" }}>Wearing</T>
            </>
          ) : owned ? (
            <T v="footnote" c="green" style={{ fontWeight: "700" }}>Owned</T>
          ) : item.canes ? (
            <T v="footnote" style={{ fontWeight: "800" }}>{`${item.canes} canes`}</T>
          ) : item.price === 0 ? (
            <T v="footnote" c="secondary">Earned with a badge</T>
          ) : (
            <Price n={price} />
          )}
        </View>
      </Glass>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 130 },
  hero: { flexDirection: "row", alignItems: "center", gap: 16, padding: 16 },
  heroMeta: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 28 },
  segment: { height: 36, marginTop: 24 },
  featured: { marginTop: 24, overflow: "hidden" },
  featuredArt: { alignItems: "center", paddingTop: 20 },
  featuredBody: { padding: 20, gap: 8 },
  tags: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  tag: { fontSize: 13, fontWeight: "700", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: "hidden" },
  buyRow: { flexDirection: "row", alignItems: "center", marginTop: 8, gap: 12 },
  lede: { marginHorizontal: 4, marginTop: -4, marginBottom: 12 },
  railOuter: { marginHorizontal: -16 },
  rail: { gap: 12, paddingHorizontal: 16 },
  card: { padding: 12 },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, minHeight: 20 },
  rarity: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  rarityText: { fontSize: 13, fontWeight: "700" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  gems: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 36 },
  price: { flexDirection: "row", alignItems: "center", gap: 4 },
});
