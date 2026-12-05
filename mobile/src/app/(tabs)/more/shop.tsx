import { useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Stack } from "expo-router";
import { Backdrop } from "../../../components/wallpaper";
import { Segmented } from "../../../components/segmented";
import { Icon } from "../../../components/icon";
import { Card, EmptyScreen, EmptyState, Glass, PressScale, SectionHeader, T } from "../../../components/ui";
import { Cosmetic } from "../../../components/cosmetic";
import { GEM, ItemSheet, isWorn, priceOf } from "../../../components/item-sheet";
import { RARITY, SHOP, WINTER_MARKET, availability, currentDrop, dealOfDay, dropEnd, itemById, type ShopItem } from "@/lib/rewards/catalog";
import { DEPARTMENTS, SHELVES, newArrivals, shopVisible, weeklyPicks, type Department } from "@/lib/rewards/shop";
import { HOLIDAY } from "@/lib/rewards/holiday";
import { useRewards } from "../../../lib/rewards";
import { useStore } from "../../../lib/store";
import { useTheme } from "../../../lib/theme";

type Tab = "featured" | Department;
const TABS: Tab[] = ["featured", ...DEPARTMENTS.map((d) => d.id)];

/**
 * The Shop, on the same catalogue and server as the website: a featured
 * page (limited drop, deal of the day, new and weekly picks), then a
 * department per kind of piece, shelf by shelf. Tap a piece to preview,
 * buy or wear it.
 */
export default function Shop() {
  const t = useTheme();
  const { me } = useStore();
  const { state, progress, balance, reload } = useRewards();
  const [tab, setTab] = useState<Tab>("featured");
  const [open, setOpen] = useState<ShopItem | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const day = progress?.today ?? new Date().toISOString().slice(0, 10);
  const level = progress?.level ?? 1;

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

  const shelves = useMemo(() => {
    if (tab === "featured") return [];
    return SHELVES.filter((s) => s.dept === tab)
      .map((s) => ({ s, items: SHOP.filter((i) => s.match(i) && shopVisible(i) && !i.setReward && !i.holiday && (availability(i, day, { now }).ok || state?.unlocked.includes(i.id))).sort((a, b) => a.price - b.price) }))
      .filter((x) => x.items.length);
  }, [tab, day, now, state?.unlocked]);

  if (!state) {
    return (
      <Backdrop>
        <Stack.Screen options={{ title: "Shop" }} />
        <EmptyScreen symbol="bag.fill" title="Start Rewards to shop" body="Open Rewards and start earning gems first." />
      </Backdrop>
    );
  }

  const left = drop ? Math.max(0, dropEnd(drop.drop) - now) : 0;
  const leftLabel = left > 86_400_000 ? `${Math.ceil(left / 86_400_000)} days left` : `${Math.ceil(left / 3_600_000)} hours left`;

  const Rail = ({ items }: { items: ShopItem[] }) => (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(i) => i.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}
      style={{ marginHorizontal: -16 }}
      renderItem={({ item }) => <ItemCard item={item} onPress={() => setOpen(item)} />}
    />
  );

  const ItemCard = ({ item, onPress, wide }: { item: ShopItem; onPress: () => void; wide?: boolean }) => {
    const owned = state.unlocked.includes(item.id);
    const worn = isWorn(item, state, (me?.look as { scene?: string } | undefined)?.scene);
    const price = priceOf(item, day);
    const rarity = item.rarity ? RARITY[item.rarity] : null;
    return (
      <PressScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`${item.name}, ${owned ? "owned" : `${price} gems`}`} style={{ width: wide ? undefined : 142, flex: wide ? 1 : undefined }}>
        <Glass r={22} interactive style={styles.card}>
          <Cosmetic item={item} size={wide ? 96 : 118} name={me?.name?.split(" ")[0]} />
          <T v="subhead" numberOfLines={1} style={{ fontWeight: "700", marginTop: 8, alignSelf: "stretch" }}>{item.name}</T>
          <View style={styles.meta}>
            {rarity ? <View style={[styles.dot, { backgroundColor: rarity.color }]} /> : null}
            <T v="caption" c="secondary" numberOfLines={1} style={{ flex: 1 }}>{rarity?.label ?? ""}</T>
            {worn ? (
              <Icon name="checkmark.circle.fill" size={15} tintColor={t.accent} />
            ) : owned ? (
              <T v="caption" c="green" style={{ fontWeight: "700" }}>Owned</T>
            ) : item.canes ? (
              <T v="caption" style={{ fontWeight: "800" }}>{`${item.canes} 🍬`}</T>
            ) : item.price === 0 ? (
              <Icon name="medal.fill" size={13} tintColor={t.gold} />
            ) : (
              <View style={styles.cost}>
                <Icon name="diamond.fill" size={11} tintColor={GEM} />
                <T v="caption" style={{ fontWeight: "800" }}>{String(price)}</T>
              </View>
            )}
          </View>
        </Glass>
      </PressScale>
    );
  };

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Shop" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
        <View style={styles.wallet} accessible accessibilityLabel={`${balance} gems, level ${level}`}>
          <Icon name="diamond.fill" size={18} tintColor={GEM} />
          <T v="title3" style={{ fontWeight: "800" }}>{balance.toLocaleString()}</T>
          <T v="subhead" c="secondary" style={{ flex: 1 }}>gems</T>
          <T v="footnote" c="secondary" style={{ fontWeight: "600" }}>{`Level ${level}`}</T>
        </View>
        <Segmented style={{ height: 34, marginBottom: 6 }} values={["Featured", ...DEPARTMENTS.map((d) => (d.id === "companion" ? "Pets" : d.label))]} selectedIndex={TABS.indexOf(tab)} onChange={(e) => setTab(TABS[e.nativeEvent.selectedSegmentIndex])} appearance={t.dark ? "dark" : "light"} />

        {tab === "featured" ? (
          <>
            {drop && dropItems.length ? (
              <>
                <SectionHeader title={drop.drop.name} style={styles.section} />
                <Card tint={t.redSoft}>
                  <View style={styles.dropHead}>
                    <Icon name="clock.fill" size={14} tintColor={t.red} />
                    <T v="footnote" c="red" style={{ fontWeight: "700" }}>{drop.open ? `Limited drop · ${leftLabel}` : "Coming soon"}</T>
                  </View>
                  <T v="subhead" c="secondary" style={{ marginTop: 4, marginBottom: 12 }}>{drop.drop.tagline}</T>
                  <Rail items={dropItems} />
                </Card>
              </>
            ) : null}

            {dealItem ? (
              <>
                <SectionHeader title="Deal of the day" style={styles.section} />
                <PressScale onPress={() => setOpen(dealItem)} accessibilityRole="button" accessibilityLabel={`Deal of the day: ${dealItem.name}`}>
                  <Card>
                    <View style={styles.dealRow}>
                      <Cosmetic item={dealItem} size={84} name={me?.name?.split(" ")[0]} />
                      <View style={{ flex: 1, gap: 4 }}>
                        <T v="caption" c="green" style={{ fontWeight: "800", letterSpacing: 0.5 }}>40% OFF TODAY</T>
                        <T v="headline">{dealItem.name}</T>
                        <View style={styles.meta}>
                          <Icon name="diamond.fill" size={13} tintColor={GEM} />
                          <T v="callout" style={{ fontWeight: "800" }}>{String(deal!.price)}</T>
                          <T v="footnote" c="tertiary" style={{ textDecorationLine: "line-through" }}>{String(dealItem.price)}</T>
                        </View>
                      </View>
                      <Icon name="chevron.right" size={13} tintColor={t.tertiary} />
                    </View>
                  </Card>
                </PressScale>
              </>
            ) : null}

            {fresh.length ? (
              <>
                <SectionHeader title="New" style={styles.section} />
                <Rail items={fresh} />
              </>
            ) : null}

            {picks.length ? (
              <>
                <SectionHeader title="This week's picks" style={styles.section} />
                <Rail items={picks} />
              </>
            ) : null}

            {holiday.length ? (
              <>
                <SectionHeader title="Winter Market" style={styles.section} />
                <T v="footnote" c="secondary" style={{ marginHorizontal: 4, marginTop: -4, marginBottom: 10 }}>Paid in candy canes you earn through December.</T>
                <Rail items={holiday} />
              </>
            ) : null}
          </>
        ) : (
          <>
            <T v="footnote" c="secondary" style={{ marginHorizontal: 4, marginTop: 10 }}>{DEPARTMENTS.find((d) => d.id === tab)?.line}</T>
            {shelves.map(({ s, items }) => (
              <View key={s.id}>
                <SectionHeader title={s.label} count={items.filter((i) => state.unlocked.includes(i.id)).length || undefined} style={styles.section} />
                <Rail items={items} />
              </View>
            ))}
          </>
        )}
      </ScrollView>
      <ItemSheet item={open} onClose={() => setOpen(null)} state={state} balance={balance} level={level} day={day} />
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  section: { marginTop: 22 },
  card: { padding: 12, alignItems: "center" },
  meta: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2, alignSelf: "stretch" },
  wallet: { flexDirection: "row", alignItems: "center", gap: 6, marginHorizontal: 4, marginBottom: 12 },
  cost: { flexDirection: "row", alignItems: "center", gap: 3 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  dropHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  dealRow: { flexDirection: "row", alignItems: "center", gap: 14 },
});
