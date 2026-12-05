import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { FLAME_SKINS, type ShopItem } from "@/lib/rewards/catalog";
import { upgradeAvatar, type AvatarConfig } from "@/lib/rewards/avatar";
import { sceneAsset } from "@/lib/theme-scenes";
import { Avatar } from "./avatar";
import { colorsFor } from "./cosmetic";
import { EFFECT_ART, ICON_ART, PET_ART, SOUND_ART, USEFUL_ART, fluentUrl } from "./fluent-art";
import { DOCKET_URL } from "../lib/api";
import { useTheme } from "../lib/theme";

export type Wearer = { avatar?: Partial<AvatarConfig> | null; name: string };

function Grad({ id, colors, size, radial, fade }: { id: string; colors: string[]; size: number; radial?: boolean; fade?: boolean }) {
  const stops = colors.map((c, k) => <Stop key={k} offset={`${(k / Math.max(1, colors.length - 1)) * 100}%`} stopColor={c} stopOpacity={fade && k === colors.length - 1 ? 0 : 1} />);
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Defs>
        {radial ? (
          <RadialGradient id={id} cx="50%" cy={fade ? "50%" : "45%"} r={fade ? "50%" : "60%"}>
            {stops}
          </RadialGradient>
        ) : (
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {stops}
          </LinearGradient>
        )}
      </Defs>
      <Rect width={size} height={size} fill={`url(#${id})`} />
    </Svg>
  );
}

function Fluent({ name, size }: { name: string; size: number }) {
  return <Image source={{ uri: fluentUrl(name) }} style={{ width: size, height: size }} contentFit="contain" transition={150} cachePolicy="memory-disk" accessibilityIgnoresInvertColors />;
}

/**
 * A Shop piece drawn the way it really looks, the website's ItemArt on the
 * phone: avatar pieces on your character, frames and glows around you,
 * pets, icons and power-ups as their 3D art, themes as the real picture,
 * banners and name colours with your name on them. Fills a square stage.
 */
export const ItemArt = memo(function ItemArt({ item, size, me }: { item: ShopItem; size: number; me: Wearer }) {
  const t = useTheme();
  const first = me.name.split(" ")[0] || "You";
  const colors = colorsFor(item);
  const id = `ia-${item.id.replace(/[^a-z0-9]/gi, "")}-${size}`;
  const stage = (children: React.ReactNode, bg?: React.ReactNode) => (
    <View style={[styles.stage, { width: size, height: size }]}>
      {bg}
      {children}
    </View>
  );

  switch (item.kind) {
    case "avatar": {
      const part = item.part ?? "head";
      const look = { ...upgradeAvatar(me.avatar), [part]: item.id };
      return <Avatar config={look} size={size} bust={part === "face" || part === "acc" || part === "beard"} style={{ borderRadius: size * 0.2 }} />;
    }
    case "frame": {
      const ring = size * 0.07;
      return stage(
        <View style={{ width: size * 0.74, height: size * 0.74, alignItems: "center", justifyContent: "center" }}>
          <Svg width={size * 0.74} height={size * 0.74} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
                {colors.map((c, k) => (
                  <Stop key={k} offset={`${(k / Math.max(1, colors.length - 1)) * 100}%`} stopColor={c} />
                ))}
              </LinearGradient>
            </Defs>
            <Circle cx={size * 0.37} cy={size * 0.37} r={size * 0.37 - ring / 2} stroke={`url(#${id})`} strokeWidth={ring} fill="none" />
          </Svg>
          <Avatar config={me.avatar} size={size * 0.74 - ring * 2.4} round />
        </View>,
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.fill }]} />,
      );
    }
    case "glow":
      return stage(<Avatar config={me.avatar} size={size * 0.58} round />, <Grad id={id} colors={[...colors, colors[colors.length - 1]]} size={size} radial fade />);
    case "banner":
      return stage(
        <View style={styles.bannerRow}>
          <Avatar config={me.avatar} size={size * 0.26} round style={styles.ringed} />
          <Text numberOfLines={1} style={[styles.bannerName, { fontSize: Math.max(15, size * 0.12) }]}>
            {first}
          </Text>
        </View>,
        <Grad id={id} colors={colors} size={size} />,
      );
    case "namestyle":
      return stage(
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: Math.max(17, size * 0.2), fontWeight: "800", color: colors[0], letterSpacing: -0.5, paddingHorizontal: 10 }}>
          {first}
        </Text>,
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.fill }]} />,
      );
    case "title":
      return stage(
        <View style={{ alignItems: "center", gap: 6, paddingHorizontal: 8 }}>
          <Avatar config={me.avatar} size={size * 0.36} round />
          <View style={[styles.titleChip, { backgroundColor: t.accent }]}>
            <Text numberOfLines={1} style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>
              {item.name}
            </Text>
          </View>
        </View>,
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.fill }]} />,
      );
    case "theme":
      return <Image source={{ uri: `${DOCKET_URL}${sceneAsset(item.id.replace("scene-", ""), t.dark ? "dark" : "light")}` }} style={{ width: size, height: size, borderRadius: size * 0.2 }} contentFit="cover" transition={150} />;
    case "flame": {
      const skin = FLAME_SKINS[item.id];
      return stage(<Fluent name="fire" size={size * 0.62} />, <Grad id={id} colors={skin ? [skin.a, skin.b, skin.end] : colors} size={size} radial />);
    }
    case "pet": {
      const art = PET_ART[item.id]?.art ?? "egg";
      return stage(<Fluent name={art} size={size * 0.72} />, <Grad id={id} colors={[...colors.slice(0, 2), colors[0]]} size={size} radial fade />);
    }
    case "icon":
      return stage(<Fluent name={ICON_ART[item.id] ?? "sparkles"} size={size * 0.62} />, <Grad id={id} colors={colors} size={size} />);
    case "sound":
      return stage(<Fluent name={SOUND_ART[item.id] ?? "musical-notes"} size={size * 0.62} />, <Grad id={id} colors={colors} size={size} radial />);
    case "effect":
      return stage(<Fluent name={EFFECT_ART[item.id] ?? "sparkles"} size={size * 0.62} />, <Grad id={id} colors={colors} size={size} radial />);
    default:
      return stage(<Fluent name={USEFUL_ART[item.id] ?? "crystal-ball"} size={size * 0.62} />, <Grad id={id} colors={colors} size={size} radial />);
  }
});

const styles = StyleSheet.create({
  stage: { alignItems: "center", justifyContent: "center", overflow: "hidden", borderRadius: 28, borderCurve: "continuous" },
  bannerRow: { position: "absolute", left: 10, right: 10, bottom: 10, flexDirection: "row", alignItems: "center", gap: 8 },
  bannerName: { color: "#fff", fontWeight: "700", flexShrink: 1, textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 6 },
  ringed: { borderWidth: 2, borderColor: "#fff" },
  titleChip: { paddingHorizontal: 10, height: 26, borderRadius: 13, justifyContent: "center", maxWidth: "100%" },
});
