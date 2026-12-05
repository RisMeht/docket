import { useState } from "react";
import { Alert, Modal, ScrollView, StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import { RARITY, SLOT_KIND, availability, dealOfDay, setById, type ShopItem } from "@/lib/rewards/catalog";
import { upgradeAvatar } from "@/lib/rewards/avatar";
import { Fluent, ItemArt, fillsTile, rarityColor } from "./item-art";
import { GlassButton, IconButton, Pill, T } from "./ui";
import { rewardsAct, type RewardsState } from "../lib/rewards";
import { useStore } from "../lib/store";
import { playSound } from "../lib/sound";
import { soft, useTheme } from "../lib/theme";

export const GEM = "#3fa8f5";

/** What a piece costs today (the daily deal is 40% off). */
export function priceOf(i: ShopItem, day: string): number {
  const deal = dealOfDay(day);
  return deal?.id === i.id ? deal.price : i.price;
}

/** Whether a piece is being worn right now. */
export function isWorn(i: ShopItem, state: RewardsState | null, scene?: string): boolean {
  if (!state) return false;
  if (i.kind === "theme") return scene === i.id.replace(/^scene-/, "");
  if (i.kind === "avatar") {
    const a = upgradeAvatar((state.prefs as { avatar?: never }).avatar);
    return i.part ? (a as unknown as Record<string, unknown>)[i.part] === i.id : false;
  }
  const slot = (SLOT_KIND as Record<string, string>)[i.kind];
  return !!slot && state.equipped?.[slot] === i.id;
}

export const canWear = (i: ShopItem) => i.kind === "theme" || i.kind === "avatar" || i.kind in SLOT_KIND;

/**
 * One piece, big: preview, rarity, what it is, and the one thing to do
 * next (buy, wear, take off). Every action goes to the server, which
 * checks gems and ownership, so nothing is lost when the app closes.
 */
export function ItemSheet({ item, onClose, state, balance, level, day }: { item: ShopItem | null; onClose: () => void; state: RewardsState | null; balance: number; level: number; day: string }) {
  const t = useTheme();
  const { updateLook, me } = useStore();
  const look = me?.look as { scene?: string } | null | undefined;
  const [busy, setBusy] = useState(false);
  if (!item) return null;

  const owned = !!state?.unlocked.includes(item.id);
  const worn = isWorn(item, state, look?.scene);
  const price = priceOf(item, day);
  const deal = price !== item.price;
  const avail = availability(item, day);
  const lockedLevel = item.minLevel && level < item.minLevel ? item.minLevel : null;
  const earnable = item.price === 0 && !!item.badge;
  const rarity = item.rarity ? RARITY[item.rarity] : null;
  const set = setById(item.set);
  const wish = state?.wishlist?.includes(item.id) ?? false;

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (ok) playSound(state?.equipped?.sound ?? "sound-chime");
    } catch (e) {
      Alert.alert("Couldn't do that", e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  };

  const buy = () =>
    Alert.alert(`Buy ${item.name}?`, item.canes ? `${item.canes} candy canes` : `${price} gems. You'll have ${Math.max(0, balance - price)} left.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Buy", onPress: () => run(() => rewardsAct(item.canes ? { type: "holiday-buy", id: item.id } : { type: "buy", id: item.id }), "bought") },
    ]);

  const wear = (on: boolean) =>
    run(async () => {
      if (item.kind === "theme") return updateLook({ scene: on ? item.id.replace(/^scene-/, "") : "" });
      if (item.kind === "avatar" && item.part) {
        const a = upgradeAvatar((state?.prefs as { avatar?: never }).avatar) as unknown as Record<string, unknown>;
        const fallback: Record<string, string | null> = { head: "short3", face: "smile", beard: null, acc: null, bg: "sky" };
        return rewardsAct({ type: "avatar", avatar: { ...a, v: 4, [item.part]: on ? item.id : fallback[item.part] } });
      }
      return rewardsAct({ type: "equip", slot: (SLOT_KIND as Record<string, string>)[item.kind], id: on ? item.id : null });
    });

  let action: React.ReactNode;
  if (owned || (earnable && worn)) {
    action = canWear(item) ? (
      <GlassButton prominent={!worn} title={worn ? "Take it off" : "Wear it"} symbol={worn ? "xmark" : "checkmark"} busy={busy} onPress={() => wear(!worn)} />
    ) : (
      <GlassButton title="Owned" symbol="checkmark" disabled onPress={() => {}} />
    );
  } else if (earnable) {
    action = <GlassButton title="Earn it with a badge" symbol="medal" busy={busy} onPress={() => wear(true)} />;
  } else if (!avail.ok) {
    action = <GlassButton title={avail.reason} disabled onPress={() => {}} />;
  } else if (lockedLevel) {
    action = <GlassButton title={`Unlocks at level ${lockedLevel}`} symbol="lock.fill" disabled onPress={() => {}} />;
  } else if (item.giftOnly || item.guideOnly || item.referral || item.pass) {
    action = <GlassButton title={item.referral ? `Invite ${item.referral} friends to get it` : item.pass ? "From the Docket Pass" : "Can't be bought"} disabled onPress={() => {}} />;
  } else {
    const short = !item.canes && balance < price;
    action = <GlassButton prominent={!short} title={short ? `${(price - balance).toLocaleString()} more gems needed` : item.canes ? `Buy for ${item.canes} canes` : `Buy for ${price} gems`} symbol={short ? "lock.fill" : "diamond.fill"} disabled={short} busy={busy} onPress={buy} />;
  }

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.solid }}>
        <View style={styles.bar}>
          <IconButton symbol={wish ? "heart.fill" : "heart"} color={wish ? t.red : undefined} label={wish ? "Remove from wishlist" : "Add to wishlist"} onPress={() => run(() => rewardsAct({ type: "wishlist", ids: wish ? (state?.wishlist ?? []).filter((x) => x !== item.id) : [...(state?.wishlist ?? []), item.id].slice(-12) }))} size={40} />
          <View style={{ flex: 1 }} />
          <IconButton symbol="xmark" label="Close" onPress={onClose} size={40} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.stage, { backgroundColor: soft(rarityColor(item), t.dark ? 0.24 : 0.12) }, fillsTile(item) && item.kind !== "avatar" && styles.stageFill]}>
            <ItemArt item={item} size={item.kind === "avatar" ? 240 : fillsTile(item) ? 320 : 220} dark={t.dark} wearer={{ name: me?.name ?? "", avatar: (state?.prefs as { avatar?: never } | undefined)?.avatar ?? null }} />
          </View>
          <View style={styles.pills}>
            {rarity ? <Pill label={rarity.label} color={rarity.color} /> : null}
            {item.drop ? <Pill label="Limited" color={t.red} symbol="clock.fill" /> : null}
            {item.supply ? <Pill label={`Only ${item.supply}`} color={t.red} /> : null}
            {deal ? <Pill label="Deal of the day" color={t.green} symbol="tag.fill" /> : null}
            {worn ? <Pill label="Wearing" color={t.accent} symbol="checkmark" /> : owned ? <Pill label="Owned" color={t.green} /> : null}
          </View>
          <T v="title1" style={{ textAlign: "center", marginTop: 10 }}>{item.name}</T>
          <T v="callout" c="secondary" style={{ textAlign: "center", marginTop: 6 }}>{item.desc}</T>
          {set ? <T v="footnote" c="tertiary" style={{ textAlign: "center", marginTop: 8 }}>{`Part of the ${set.name} set`}</T> : null}
          {!owned && !earnable && !item.canes ? (
            <View style={styles.price}>
              <Fluent name="gem-stone" size={26} />
              <T v="title2" style={{ fontWeight: "800" }}>{price.toLocaleString()}</T>
              {deal ? <T v="callout" c="tertiary" style={{ textDecorationLine: "line-through" }}>{String(item.price)}</T> : null}
            </View>
          ) : null}
          <View style={{ marginTop: 20, gap: 10 }}>
            {action}
            {item.kind === "sound" ? <GlassButton title="Hear it" symbol="play.fill" onPress={() => playSound(item.id)} /> : null}
          </View>
          {!owned ? <T v="footnote" c="secondary" style={{ textAlign: "center", marginTop: 14 }}>{`You have ${balance.toLocaleString()} gems.`}</T> : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 16 },
  content: { paddingHorizontal: 20, paddingBottom: 50 },
  stage: { alignSelf: "stretch", alignItems: "center", justifyContent: "center", paddingVertical: 20, minHeight: 260, borderRadius: 24, borderCurve: "continuous", marginTop: 8, overflow: "hidden" },
  stageFill: { paddingVertical: 0, height: 300 },
  pills: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 16 },
  price: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 14 },
});
