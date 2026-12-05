import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Stack, router } from "expo-router";
import { Backdrop } from "../../../components/wallpaper";
import { EmptyScreen, EmptyState, Glass, PressScale, SectionHeader, T } from "../../../components/ui";
import { ItemArt } from "../../../components/item-art";
import { ItemSheet, canWear, isWorn } from "../../../components/item-sheet";
import { Icon } from "../../../components/icon";
import { SHOP, collectionScore, type ShopItem } from "@/lib/rewards/catalog";
import { SHELVES } from "@/lib/rewards/shop";
import { useRewards } from "../../../lib/rewards";
import { useStore } from "../../../lib/store";
import { useTheme } from "../../../lib/theme";

/** Your Locker: everything you own, by kind, with what you're wearing
 * marked. Tap a piece to put it on or take it off. */
export default function Locker() {
  const t = useTheme();
  const { me } = useStore();
  const { state, progress, balance } = useRewards();
  const [open, setOpen] = useState<ShopItem | null>(null);
  const scene = (me?.look as { scene?: string } | undefined)?.scene;

  const groups = useMemo(() => {
    const owned = new Set(state?.unlocked ?? []);
    const mine = SHOP.filter((i) => owned.has(i.id));
    const shelves = SHELVES.map((s) => ({ id: s.id, label: s.label, items: mine.filter((i) => s.match(i)) }));
    const themes = { id: "theme", label: "Themes", items: mine.filter((i) => i.kind === "theme") };
    return [...shelves, themes].filter((g) => g.items.length);
  }, [state?.unlocked]);

  if (!state) return <Backdrop><EmptyScreen symbol="tshirt" title="Nothing here yet" body="Start Rewards and buy something in the Shop." /></Backdrop>;

  return (
    <Backdrop>
      <Stack.Screen options={{ title: "Locker" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={styles.summary}>
          <T v="title3" style={{ fontWeight: "800" }}>{String(state.unlocked.length)}</T>
          <T v="subhead" c="secondary" style={{ flex: 1 }}>pieces owned</T>
          <Icon name="star.fill" size={13} tintColor={t.gold} />
          <T v="subhead" c="secondary">{`Collection score ${collectionScore(state.unlocked)}`}</T>
        </View>
        {groups.length === 0 ? (
          <EmptyState symbol="bag" title="Your Locker is empty" body="Pieces you buy or earn show up here, ready to wear." action="Open the Shop" onAction={() => router.push("/rewards/shop")} />
        ) : (
          groups.map((g) => (
            <View key={g.id}>
              <SectionHeader title={g.label} count={g.items.length} style={{ marginTop: 20 }} />
              <View style={styles.grid}>
                {g.items.map((i) => {
                  const worn = isWorn(i, state, scene);
                  return (
                    <PressScale key={i.id} onPress={() => setOpen(i)} style={styles.cell} accessibilityRole="button" accessibilityLabel={`${i.name}${worn ? ", wearing" : ""}`}>
                      <Glass r={20} interactive style={[styles.tile, worn && { borderColor: t.accent, borderWidth: 2 }]}>
                        <View style={styles.art}><ItemArt item={i} size={72} dark={t.dark} wearer={{ name: me?.name ?? "", avatar: (state.prefs as { avatar?: never }).avatar ?? null }} /></View>
                        <T v="caption" numberOfLines={1} style={{ fontWeight: "700", marginTop: 6 }}>{i.name}</T>
                        <T v="caption2" c={worn ? "accent" : "tertiary"} style={{ fontWeight: "700" }}>{worn ? "Wearing" : canWear(i) ? "Tap to wear" : "Owned"}</T>
                      </Glass>
                    </PressScale>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
      <ItemSheet item={open} onClose={() => setOpen(null)} state={state} balance={balance} level={progress?.level ?? 1} day={progress?.today ?? new Date().toISOString().slice(0, 10)} />
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  art: { width: 72, height: 72, borderRadius: 16, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: 16, paddingBottom: 60 },
  summary: { flexDirection: "row", alignItems: "center", gap: 6, marginHorizontal: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cell: { width: "31%" },
  tile: { alignItems: "center", padding: 10, borderWidth: 2, borderColor: "transparent" },
});
