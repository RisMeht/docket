import { StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { BANNERS, FLAME_SKINS, GLOWS, NAME_STYLES, PETS, RARITY, type ShopItem } from "@/lib/rewards/catalog";
import { BACKDROPS } from "@/lib/rewards/avatar";
import { Icon, type IconName } from "./icon";
import { inkOn } from "../lib/theme";

/** Colours a piece is made of, read from the website's own art data so
 * previews match what friends see on docketplanner.me. */
export function colorsFor(i: ShopItem): string[] {
  const src: unknown =
    i.colors ??
    BANNERS[i.id] ??
    NAME_STYLES[i.id] ??
    GLOWS[i.id] ??
    FLAME_SKINS[i.id] ??
    PETS[i.id] ??
    (i.kind === "avatar" && i.part === "bg" ? BACKDROPS[i.id.replace(/^aa-bg-/, "")] : undefined);
  const found = JSON.stringify(src ?? "").match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]+\)/gi) ?? [];
  const uniq = [...new Set(found.map((c) => c.toLowerCase()))].filter((c) => c !== "#fff" && c !== "#ffffff" && !/,\s*0\)$/.test(c));
  if (uniq.length) return uniq.slice(0, 3);
  const base = i.rarity ? RARITY[i.rarity].color : "#64748b";
  return [base, base];
}

const SYMBOL: Record<string, IconName> = {
  frame: "circle.dashed",
  banner: "rectangle.fill",
  namestyle: "textformat",
  flame: "flame.fill",
  title: "text.quote",
  glow: "sun.max.fill",
  effect: "sparkles",
  sound: "speaker.wave.2.fill",
  pet: "pawprint.fill",
  theme: "photo.fill",
  freeze: "snowflake",
  icon: "app.fill",
};
const PART: Record<string, IconName> = { head: "person.crop.circle.fill", face: "face.smiling.inverse", beard: "mustache.fill", acc: "eyeglasses", bg: "photo.fill" };

export const symbolFor = (i: ShopItem): IconName => (i.kind === "avatar" ? PART[i.part ?? "head"] ?? "person.fill" : SYMBOL[i.kind] ?? "gift.fill");

/** A square preview of a Shop piece: its colours as a gradient with the
 * kind's symbol on top. Name colours show the name itself. */
export function Cosmetic({ item, size = 88, name, r = 18 }: { item: ShopItem; size?: number; name?: string; r?: number }) {
  const colors = colorsFor(item);
  const id = `g-${item.id}`;
  const radial = item.kind === "glow";
  const fg = inkOn(colors[Math.floor(colors.length / 2)] ?? colors[0]);
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: r }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          {radial ? (
            <RadialGradient id={id} cx="65%" cy="35%" r="75%">
              {colors.map((c, k) => <Stop key={k} offset={`${(k / Math.max(1, colors.length - 1)) * 100}%`} stopColor={c} />)}
            </RadialGradient>
          ) : (
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              {colors.map((c, k) => <Stop key={k} offset={`${(k / Math.max(1, colors.length - 1)) * 100}%`} stopColor={c} />)}
            </LinearGradient>
          )}
        </Defs>
        <Rect x={0} y={0} width={size} height={size} fill={`url(#${id})`} />
      </Svg>
      {item.kind === "namestyle" ? (
        <Text numberOfLines={1} style={{ color: "#fff", fontWeight: "800", fontSize: size * 0.2, textShadowColor: "rgba(0,0,0,0.25)", textShadowRadius: 4, paddingHorizontal: 6 }}>
          {name ?? "Aa"}
        </Text>
      ) : item.kind === "frame" ? (
        <View style={{ width: size * 0.56, height: size * 0.56, borderRadius: size, borderWidth: size * 0.07, borderColor: "rgba(255,255,255,0.9)" }} />
      ) : (
        <Icon name={symbolFor(item)} size={size * 0.38} tintColor={fg} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: "hidden", alignItems: "center", justifyContent: "center", borderCurve: "continuous" },
});
