import { useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Stack } from "expo-router";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { Backdrop } from "../../../components/wallpaper";
import { Chip, EmptyScreen, Glass, PressScale, T } from "../../../components/ui";
import { Fluent, ItemArt, fillsTile, rarityColor, type Wearer } from "../../../components/item-art";
import { ItemSheet, isWorn, priceOf } from "../../../components/item-sheet";
import { Icon } from "../../../components/icon";
import { RARITY, SHOP, WINTER_MARKET, availability, currentDrop, dealOfDay, dropEnd, itemById, rarityOf, type ShopItem } from "@/lib/rewards/catalog";
import { DEPARTMENTS, SHELVES, newArrivals, shopVisible, weeklyPicks, type Department } from "@/lib/rewards/shop";
import { HOLIDAY } from "@/lib/rewards/holiday";
import type { AvatarConfig } from "@/lib/rewards/avatar";
import { useRewards, type RewardsState } from "../../../lib/rewards";
import { useStore } from "../../../lib/store";
import { inkOn, soft, type, useTheme } from "../../../lib/theme";

type Tab = "featured" | Department;
const TABS: { id: Tab; label: string }[] = [{ id: "featured", label: "Featured" }, ...DEPARTMENTS.map((d) => ({ id: d.id as Tab, label: d.label }))];

/** Gems, always in the top bar: the Fluent gem and your balance. */
export function GemCount({ balance }: { balance: number }) {
  const t = useTheme();
  return (
    <View style={styles.gems} accessible accessibilityLabel={`${balance.toLocaleString()} gems`}>
      <Fluent name="gem-stone" size={22} />
      <Text style={[type.headline, type.rounded, { color: t.label, fontWeight: "700" }]}>{balance.toLocaleString()}</Text>
    </View>
  );
}

const rarityLabel = (i: ShopItem) => {
  const r = rarityOf(i);
  return r === "guide" ? "Guide" : r === "gift" ? "Gift" : RARITY[r].label;
};

/**
 * The Shop, on the website's catalogue and server: one big featured piece,
 * then shelves of real art sorted by rarity. Every piece is drawn on your
 * own character where it can be, so tapping it is trying it on.
 */
export default function Shop() {
  const { me } = useStore();
  const { state, progress, balance, reload } = useRewards();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>("featured");
  const [open, setOpen] = useState<ShopItem | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const day = progress?.today ?? new Date().toISOString().slice(0, 10);
  const level = progress?.level ?? 1;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const wearer: Wearer = useMemo(() => ({ name: me?.name ?? "", avatar: ((state?.prefs as { avatar?: Partial<AvatarConfig> } | undefined)?.avatar ?? null), streak: progress?.streak ?? 0 }), [me?.name, state?.prefs, progress?.streak]);
  const drop = currentDrop(now);
  const dropItems = useMemo(() => (drop ? SHOP.filter((i) => i.drop === drop.drop.id && shopVisible(i)) : []), [drop]);
  const deal = dealOfDay(day);
  const dealItem = deal ? itemById(deal.id) : undefined;
  const fresh = useMemo(() => newArrivals(day, now).slice(0, 10), [day, now]);
  const picks = useMemo(() => weeklyPicks(day, now), [day, now]);
  const holiday = day >= HOLIDAY.starts && day <= HOLIDAY.ends ? WINTER_MARKET.filter((i) => shopVisible(i)) : [];
  const featured = (drop?.open ? dropItems[0] : undefined) ?? dealItem ?? fresh[0];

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
  const gridW = Math.floor((width - 32 - 32 - 12) / 2);

  const tile = (item: ShopItem, w: number) => <Tile key={item.id} item={item} w={w} state={state} day={day} wearer={wearer} scene={(me?.look as { scene?: string } | undefined)?.scene} onPress={() => setOpen(item)} />;
  const rail = (items: ShopItem[]) => (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(i) => i.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}
      renderItem={({ item }) => tile(item, 156)}
    />
  );

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Shop" }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.View>
          <GemCount balance={balance} />
        </Stack.Toolbar.View>
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
        {featured ? <Featured item={featured} deal={featured.id === dealItem?.id ? deal?.price : undefined} badge={featured.drop ? (drop?.open ? leftLabel : "Coming soon") : featured.id === dealItem?.id ? "Deal of the day" : "New"} wearer={wearer} state={state} onPress={() => setOpen(featured)} /> : null}

        <Glass kind="chrome" r={26} style={styles.tabs}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsInner}>
            {TABS.map((x) => <Chip key={x.id} label={x.label} on={tab === x.id} onPress={() => setTab(x.id)} />)}
          </ScrollView>
        </Glass>

        {tab === "featured" ? (
          <>
            {drop && dropItems.length > 1 ? (
              <Section title={drop.drop.name} line={drop.open ? `${drop.drop.tagline} ${leftLabel}.` : drop.drop.tagline}>{rail(dropItems)}</Section>
            ) : null}
            {fresh.length ? (
              <Section title="New this week">{rail(fresh)}</Section>
            ) : null}
            {picks.length ? (
              <Section title="Picked for you">{rail(picks)}</Section>
            ) : null}
            {holiday.length ? (
              <Section title="Winter Market" line="Paid in candy canes you earn through December.">{rail(holiday)}</Section>
            ) : null}
          </>
        ) : (
          <>
            {shelves.map(({ s, items }, k) => (
              <Section key={s.id} title={s.label} line={k === 0 ? DEPARTMENTS.find((d) => d.id === tab)?.line : undefined}>
                <View style={styles.grid}>{items.map((i) => tile(i, gridW))}</View>
              </Section>
            ))}
          </>
        )}
      </ScrollView>
      <ItemSheet item={open} onClose={() => setOpen(null)} state={state} balance={balance} level={level} day={day} />
    </Backdrop>
  );
}

/** One glass panel per shelf: its title, a line about it, then the pieces. */
function Section({ title, line, children }: { title: string; line?: string; children: React.ReactNode }) {
  return (
    <Glass r={24} style={styles.section}>
      <T v="title2" accessibilityRole="header" style={{ marginHorizontal: 16 }}>{title}</T>
      {line ? <T v="subhead" c="secondary" style={{ marginHorizontal: 16, marginTop: 2 }}>{line}</T> : null}
      <View style={{ marginTop: 12 }}>{children}</View>
    </Glass>
  );
}

/** The art on a soft light in its rarity colour. */
function Stage({ item, w, h, wearer, r }: { item: ShopItem; w: number; h: number; wearer: Wearer; r: number }) {
  const t = useTheme();
  const c = rarityColor(item);
  const id = `st-${item.id}-${w}`;
  return (
    <View style={{ width: w, height: h, borderRadius: r, overflow: "hidden", alignItems: "center", justifyContent: "center", borderCurve: "continuous" }}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="38%" r="75%">
            <Stop offset="0" stopColor={c} stopOpacity={t.dark ? 0.42 : 0.26} />
            <Stop offset="1" stopColor={c} stopOpacity={t.dark ? 0.12 : 0.07} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill={`url(#${id})`} />
      </Svg>
      <ItemArt item={item} size={Math.min(w, h) * (fillsTile(item) ? 1 : 0.8)} wearer={wearer} dark={t.dark} />
    </View>
  );
}

function Price({ item, state, day, scene }: { item: ShopItem; state: RewardsState; day: string; scene?: string }) {
  const t = useTheme();
  const owned = state.unlocked.includes(item.id);
  if (isWorn(item, state, scene)) return <T v="subhead" c="accent" style={{ fontWeight: "700" }}>Wearing</T>;
  if (owned) return <T v="subhead" c="green" style={{ fontWeight: "700" }}>Owned</T>;
  if (item.canes) return <T v="subhead" style={{ fontWeight: "700" }}>{`${item.canes} canes`}</T>;
  if (item.price === 0) return <Icon name="medal.fill" size={16} tintColor={t.gold} />;
  const p = priceOf(item, day);
  return (
    <View style={styles.cost}>
      <Fluent name="gem-stone" size={18} />
      <Text style={[type.subhead, type.rounded, { color: t.label, fontWeight: "700" }]}>{p.toLocaleString()}</Text>
    </View>
  );
}

function Tile({ item, w, state, day, wearer, scene, onPress }: { item: ShopItem; w: number; state: RewardsState; day: string; wearer: Wearer; scene?: string; onPress: () => void }) {
  const t = useTheme();
  const owned = state.unlocked.includes(item.id);
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`${item.name}, ${rarityLabel(item)}, ${owned ? "owned" : `${priceOf(item, day)} gems`}`} style={{ width: w }}>
      <View>
        <Stage item={item} w={w} h={w} wearer={wearer} r={18} />
        <View style={styles.tileText}>
          <T v="headline" numberOfLines={2} style={{ minHeight: 44 }}>{item.name}</T>
          <View style={styles.meta}>
            <View style={[styles.dot, { backgroundColor: rarityColor(item) }]} />
            <T v="footnote" c="secondary" numberOfLines={1} style={{ flex: 1 }}>{rarityLabel(item)}</T>
            <Price item={item} state={state} day={day} scene={scene} />
          </View>
        </View>
      </View>
      {owned ? <View style={[styles.ownedMark, { backgroundColor: t.green }]}><Icon name="checkmark" size={12} weight="bold" tintColor="#fff" /></View> : null}
    </PressScale>
  );
}

/** One large piece, full width, like a magazine cover. */
function Featured({ item, deal, badge, wearer, state, onPress }: { item: ShopItem; deal?: number; badge: string; wearer: Wearer; state: RewardsState; onPress: () => void }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const w = width - 32;
  const owned = state.unlocked.includes(item.id);
  return (
    <PressScale onPress={onPress} scaleTo={0.985} accessibilityRole="button" accessibilityLabel={`${badge}: ${item.name}. Opens a preview`} style={{ marginTop: 8 }}>
      <Glass r={28} interactive style={styles.hero}>
        <Stage item={item} w={w - 16} h={Math.round((w - 16) * 0.82)} wearer={wearer} r={22} />
        <View style={styles.heroText}>
          <View style={[styles.badge, { backgroundColor: soft(rarityColor(item), t.dark ? 0.3 : 0.16) }]}>
            <T v="footnote" style={{ fontWeight: "700", color: t.dark ? "#fff" : rarityColor(item) }}>{`${badge}, ${rarityLabel(item).toLowerCase()}`}</T>
          </View>
          <T v="title1" numberOfLines={2}>{item.name}</T>
          {item.desc ? <T v="subhead" c="secondary" numberOfLines={2}>{item.desc}</T> : null}
          <View style={styles.heroFoot}>
            {owned ? (
              <T v="headline" c="green">Owned</T>
            ) : (
              <View style={styles.cost}>
                <Fluent name="gem-stone" size={24} />
                <Text style={[type.title3, type.rounded, { color: t.label, fontWeight: "800" }]}>{(deal ?? item.price).toLocaleString()}</Text>
                {deal != null ? <T v="callout" c="tertiary" style={{ textDecorationLine: "line-through" }}>{item.price.toLocaleString()}</T> : null}
              </View>
            )}
            <View style={{ flex: 1 }} />
            <View style={[styles.cta, { backgroundColor: t.accent }]}>
              <Text style={[type.headline, { color: inkOn(t.accent) }]}>Try it on</Text>
            </View>
          </View>
        </View>
      </Glass>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 140 },
  gems: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, height: 36 },
  tabs: { marginTop: 24 },
  tabsInner: { gap: 8, padding: 8 },
  section: { marginTop: 24, paddingVertical: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, paddingHorizontal: 16 },
  tileText: { paddingHorizontal: 2, paddingTop: 10, gap: 4 },
  meta: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 22 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cost: { flexDirection: "row", alignItems: "center", gap: 4 },
  ownedMark: { position: "absolute", top: 8, right: 8, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
  hero: { padding: 8 },
  heroText: { paddingHorizontal: 10, paddingTop: 14, paddingBottom: 10, gap: 6 },
  badge: { alignSelf: "flex-start", borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  heroFoot: { flexDirection: "row", alignItems: "center", marginTop: 10, gap: 12 },
  cta: { height: 48, borderRadius: 24, paddingHorizontal: 22, alignItems: "center", justifyContent: "center", borderCurve: "continuous" },
});
