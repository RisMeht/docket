import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { BANNERS, DARK_BANNERS, FLAME_SKINS, GLOWS, ICON_STYLES, NAME_STYLES, PETS, RARITY, rarityOf, type ShopItem } from "@/lib/rewards/catalog";
import { upgradeAvatar, type AvatarConfig, type AvatarPart } from "@/lib/rewards/avatar";
import { fxLook } from "@/lib/rewards/fx";
import { Avatar } from "./avatar";
import { DOCKET_URL } from "../lib/api";
import { wallpaperUrl } from "../lib/look";
import { FRAME_COLORS } from "../lib/frame-art";

/*
 * How a Shop piece looks, drawn from the website's own art so the phone and
 * docketplanner.me always match: avatar pieces on your own character,
 * Fluent 3D objects for icons, companions, sounds and power-ups, the real
 * wallpaper for themes, and your name and avatar on banners and frames.
 */

// The website's art tables (src/components/rewards/fluent.tsx), by id.
const ICON_ART: Record<string, string> = {
  "icon-folio": "notebook", "icon-candycane": "candy", "icon-gingerbread": "cookie", "icon-ornament": "christmas-tree", "icon-snowglobe": "snowman",
  "icon-cocoa": "hot-beverage", "icon-snowman": "snowman", "icon-wreath": "christmas-tree", "icon-advent-star": "star", "icon-giftbox": "wrapped-gift",
  "icon-botanical": "potted-plant", "icon-aperture": "camera-with-flash", "icon-lantern": "red-paper-lantern", "icon-atlas": "compass", "icon-summit": "mountain",
  "icon-satellite": "satellite", "icon-spark": "sparkles", "icon-flame": "fire", "icon-bolt": "high-voltage", "icon-moon": "crescent-moon", "icon-sun": "sun",
  "icon-leaf": "herb", "icon-wave": "water-wave", "icon-bloom": "cherry-blossom", "icon-orbit": "ringed-planet", "icon-target": "bullseye", "icon-idea": "light-bulb",
  "icon-grad": "graduation-cap", "icon-ember": "fire", "icon-gem": "gem-stone", "icon-frost": "snowflake", "icon-star": "star", "icon-heart": "red-heart",
  "icon-palette": "artist-palette", "icon-runner": "running-shoe", "icon-flag": "triangular-flag", "icon-camera": "camera", "icon-pin": "round-pushpin",
  "icon-palm": "palm-tree", "icon-pen": "fountain-pen", "icon-clock": "alarm-clock", "icon-guide": "glowing-star", "icon-rising": "chart-increasing",
  "icon-og": "crown", "icon-hof": "trophy", "icon-founder": "gem-stone", "icon-squad": "party-popper", "icon-plusone": "revolving-hearts",
  "icon-frostmoon": "crescent-moon", "icon-allnighter": "hot-beverage", "icon-midnightspark": "milky-way", "icon-snowline": "snow-capped-mountain",
  "icon-study": "open-book", "icon-flask": "test-tube", "icon-plane": "airplane", "icon-mic": "microphone", "icon-lotus": "hibiscus", "icon-arcade": "joystick",
  "icon-comet": "comet", "icon-glass": "crystal-ball",
};
const USEFUL_ART: Record<string, string> = {
  freeze: "ice", "freeze-3": "snowflake", "perk-stash": "card-file-box", "perk-vault": "locked", "perk-weekly": "calendar",
  "boost-hour": "high-voltage", "boost-rush": "rocket", "boost-marathon": "comet", mystery: "crystal-ball",
};
const PET_ART: Record<string, string> = {
  "pet-sprout": "seedling", "pet-mochi": "hamster", "pet-owl": "owl", "pet-fox": "fox", "pet-dragon": "dragon", "pet-frostfox": "fox",
  "pet-goldowl": "owl", "pet-penguin": "penguin", "pet-reindeer": "deer", "pet-snowmochi": "polar-bear",
};
const SOUND_ART: Record<string, string> = {
  "sound-pop": "balloon", "sound-bubble": "bubbles", "sound-chime": "wind-chime", "sound-arcade": "joystick", "sound-harp": "violin",
  "sound-marimba": "musical-keyboard", "sound-zen": "lotus", "sound-levelup": "glowing-star", "sound-fanfare": "trumpet", "sound-boarding": "airplane",
  "sound-encore": "microphone", "sound-glass": "gem-stone", "sound-sleighbells": "bell", "sound-musicbox": "musical-notes",
};

/** A Fluent 3D object from the website's /shop-art. */
export function Fluent({ name, size }: { name: string; size: number }) {
  return <Image source={`${DOCKET_URL}/shop-art/${name}.png`} style={{ width: size, height: size }} contentFit="contain" cachePolicy="memory-disk" transition={120} accessibilityIgnoresInvertColors />;
}

/** Colours in a CSS gradient string, in order. */
const stops = (css: string | undefined): string[] => (css?.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]+\)/gi) ?? []).slice(0, 4);
export const rarityColor = (i: ShopItem) => {
  const r = rarityOf(i) as keyof typeof RARITY;
  return RARITY[r]?.color ?? "#64748b";
};

/** Whether the art fills its tile edge to edge (wallpapers, banners, avatar pieces on your character). */
export const fillsTile = (i: ShopItem) => i.kind === "theme" || i.kind === "banner" || i.kind === "avatar";

function Grad({ id, colors, radial }: { id: string; colors: string[]; radial?: boolean }) {
  const s = colors.length ? colors : ["#94a3b8", "#64748b"];
  const st = s.map((c, k) => <Stop key={k} offset={`${(k / Math.max(1, s.length - 1)) * 100}%`} stopColor={c} />);
  return radial ? <RadialGradient id={id} cx="50%" cy="50%" r="50%">{st}</RadialGradient> : <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">{st}</LinearGradient>;
}

/** A soft disc in the piece's rarity colour, behind a 3D object. */
function Disc({ color, size, children }: { color: string; size: number; children: React.ReactNode }) {
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`d${color}`} cx="40%" cy="35%" r="65%">
            <Stop offset="0" stopColor={color} stopOpacity={0.38} />
            <Stop offset="1" stopColor={color} stopOpacity={0.08} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size * 0.44} fill={`url(#d${color})`} />
      </Svg>
      {children}
    </View>
  );
}

function EffectStill({ id, size }: { id: string; size: number }) {
  const look = fxLook(id);
  const ring = (n: number, d: number, s: number, off: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + off + (i % 2 ? 0.1 : -0.06);
      const dd = d + ((i * 7) % 3) * 3.5;
      return { x: 50 + Math.cos(a) * dd, y: 50 + Math.sin(a) * dd, c: look.colors[(i + Math.round(off * 3)) % look.colors.length], s: s + ((i * 5) % 4) * 0.7, r: (a * 180) / Math.PI };
    });
  const parts = [...ring(10, 25, 3.6, 0.2), ...ring(16, 38, 2.6, 0)];
  return (
    <Svg viewBox="0 0 100 100" width={size} height={size}>
      <Defs>
        <RadialGradient id={`fh${id}`}><Stop offset="0" stopColor={look.colors[0]} stopOpacity={0.45} /><Stop offset="1" stopColor={look.colors[0]} stopOpacity={0} /></RadialGradient>
        <LinearGradient id={`fc${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#4ade80" /><Stop offset="1" stopColor="#16a34a" /></LinearGradient>
      </Defs>
      <Circle cx={50} cy={50} r={46} fill={`url(#fh${id})`} />
      {look.ring ? <Circle cx={50} cy={50} r={31} fill="none" stroke={look.ring} strokeOpacity={0.5} strokeWidth={1.4} strokeDasharray="2 3" /> : null}
      <G>
        {parts.map((p, i) => {
          switch (look.shape) {
            case "star":
              return <Path key={i} d="M0,-1 L0.29,-0.4 L0.95,-0.31 L0.47,0.15 L0.59,0.81 L0,0.5 L-0.59,0.81 L-0.47,0.15 L-0.95,-0.31 L-0.29,-0.4Z" fill={p.c} transform={`translate(${p.x} ${p.y}) scale(${p.s * 1.15}) rotate(${p.r})`} />;
            case "rect":
            case "coin":
              return <Rect key={i} x={-p.s * 0.6} y={-p.s * 0.35} width={p.s * 1.2} height={p.s * 0.7} rx={look.shape === "coin" ? p.s * 0.35 : 0.6} fill={p.c} transform={`translate(${p.x} ${p.y}) rotate(${p.r})`} />;
            case "streak":
            case "shard":
              return <Rect key={i} x={-p.s * 1.3} y={-0.9} width={p.s * 2.6} height={1.8} rx={0.9} fill={p.c} transform={`translate(${p.x} ${p.y}) rotate(${p.r})`} />;
            case "petal":
              return <Ellipse key={i} rx={p.s * 0.95} ry={p.s * 0.5} fill={p.c} transform={`translate(${p.x} ${p.y}) rotate(${p.r + 30})`} />;
            case "bubble":
              return <Circle key={i} cx={p.x} cy={p.y} r={p.s * 0.95} fill="none" stroke={p.c === "#ffffff" ? "#93c5fd" : p.c} strokeWidth={1.1} />;
            default:
              return <Circle key={i} cx={p.x} cy={p.y} r={p.s * 0.6} fill={p.c} />;
          }
        })}
      </G>
      <Circle cx={50} cy={50} r={16} fill={`url(#fc${id})`} stroke="#fff" strokeOpacity={0.9} strokeWidth={1.6} />
      <Path d="M43 50.5 L48 55.5 L57.5 45.5" fill="none" stroke="#fff" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export type Wearer = { name?: string; avatar?: Partial<AvatarConfig> | null; streak?: number };

/**
 * One piece at `size` points. Avatar pieces are drawn on your own character
 * (`wearer.avatar`), so a preview is what you'd actually wear. `preview`
 * swaps in another piece on the same character (tap to try it on).
 */
export const ItemArt = memo(function ItemArt({ item, size, wearer, dark }: { item: ShopItem; size: number; wearer?: Wearer; dark?: boolean }) {
  const first = wearer?.name?.split(" ")[0] || "You";
  const rar = rarityColor(item);
  const me = wearer?.avatar ?? null;
  switch (item.kind) {
    case "avatar": {
      const part = (item.part ?? "head") as AvatarPart;
      const look = { ...upgradeAvatar(me), [part]: item.id } as AvatarConfig;
      return <Avatar look={look} size={size} frame={part === "face" || part === "acc" || part === "beard" ? "bust" : "full"} style={{ borderRadius: size * 0.22 }} />;
    }
    case "icon": {
      const st = ICON_STYLES[item.id];
      const art = ICON_ART[item.id];
      return (
        <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            <Defs><Grad id={`i${item.id}`} colors={st ? [st.from, st.to] : [rar, rar]} /></Defs>
            <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#i${item.id})`} />
            <Ellipse cx={size / 2} cy={size * 0.12} rx={size * 0.55} ry={size * 0.32} fill="#fff" opacity={0.22} />
          </Svg>
          {art ? <Fluent name={art} size={size * 0.66} /> : <Fluent name="sparkles" size={size * 0.5} />}
        </View>
      );
    }
    case "pet":
      return <Disc color={rar} size={size}><Fluent name={PET_ART[item.id] ?? (typeof PETS[item.id] === "object" ? "hatching-chick" : "seedling")} size={size * 0.74} /></Disc>;
    case "sound":
      return <Disc color={rar} size={size}><Fluent name={SOUND_ART[item.id] ?? "musical-notes"} size={size * 0.62} /></Disc>;
    case "boost":
    case "mystery":
    case "freeze":
    case "perk":
      return <Disc color={rar} size={size}><Fluent name={USEFUL_ART[item.id] ?? "crystal-ball"} size={size * 0.66} /></Disc>;
    case "effect":
      return <EffectStill id={item.id} size={size} />;
    case "flame": {
      const k = FLAME_SKINS[item.id];
      return (
        <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id={`f${item.id}`} cx="50%" cy="60%" r="50%">
                <Stop offset="0" stopColor={k?.a ?? "#fdba74"} stopOpacity={0.9} />
                <Stop offset="0.55" stopColor={k?.b ?? "#f97316"} stopOpacity={0.55} />
                <Stop offset="1" stopColor={k?.end ?? "#c2410c"} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={size / 2} cy={size * 0.55} r={size * 0.46} fill={`url(#f${item.id})`} />
          </Svg>
          <Image source={`${DOCKET_URL}/shop-art/fire.png`} style={{ width: size * 0.64, height: size * 0.64 }} contentFit="contain" cachePolicy="memory-disk" />
          <View style={[styles.flameN, { backgroundColor: k?.end ?? "#c2410c" }]}>
            <Text style={[styles.flameNText, { fontSize: Math.max(13, size * 0.13) }]}>{Math.max(wearer?.streak ?? 0, 7)}</Text>
          </View>
        </View>
      );
    }
    case "glow": {
      const g = GLOWS[item.id];
      const cols = stops(typeof g === "string" ? g : JSON.stringify(g ?? item.colors ?? ""));
      return (
        <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id={`g${item.id}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0.45" stopColor={cols[0] ?? rar} stopOpacity={0.95} />
                <Stop offset="0.7" stopColor={cols[1] ?? cols[0] ?? rar} stopOpacity={0.5} />
                <Stop offset="1" stopColor={cols[2] ?? cols[0] ?? rar} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#g${item.id})`} />
          </Svg>
          <Avatar look={me} size={size * 0.56} frame="round" style={{ borderRadius: size }} />
        </View>
      );
    }
    case "frame": {
      const cols = FRAME_COLORS[item.id] ?? [];
      const c = cols.length ? cols : [rar, rar];
      const w = Math.max(4, size * 0.07);
      return (
        <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
          <Avatar look={me} size={size * 0.74} frame="round" style={{ borderRadius: size }} />
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            <Defs><Grad id={`r${item.id}`} colors={c} /></Defs>
            <Circle cx={size / 2} cy={size / 2} r={size * 0.4} fill="none" stroke={`url(#r${item.id})`} strokeWidth={w} />
          </Svg>
        </View>
      );
    }
    case "title":
      return (
        <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 6 }}>
          <Avatar look={me} size={size * 0.42} frame="round" style={{ borderRadius: size }} />
          <View style={[styles.chip, { backgroundColor: rar }]}>
            <Text numberOfLines={1} style={[styles.chipText, { fontSize: Math.max(13, size * 0.1) }]}>{item.name}</Text>
          </View>
        </View>
      );
    case "namestyle": {
      const cols = stops(NAME_STYLES[item.id]);
      const fs = Math.max(15, size * (first.length > 6 ? 0.18 : 0.24));
      return (
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id={`n${item.id}`} x1="0" y1="0" x2="1" y2="0">
              {(cols.length ? cols : [rar, rar]).map((c, k, a) => <Stop key={k} offset={`${(k / Math.max(1, a.length - 1)) * 100}%`} stopColor={c} />)}
            </LinearGradient>
          </Defs>
          <SvgText x={size / 2} y={size / 2 + fs * 0.35} fontSize={fs} fontWeight="800" textAnchor="middle" fill={`url(#n${item.id})`}>{first.slice(0, 10)}</SvgText>
        </Svg>
      );
    }
    case "theme": {
      const url = wallpaperUrl(item.id.replace(/^scene-/, ""), dark ? "dark" : "light");
      return url ? <Image source={url} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={150} /> : null;
    }
    case "banner": {
      const cols = stops(BANNERS[item.id]);
      const darkB = DARK_BANNERS.has(item.id);
      return (
        <View style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none">
            <Defs><Grad id={`b${item.id}`} colors={cols} /></Defs>
            <Rect x={0} y={0} width="100%" height="100%" fill={`url(#b${item.id})`} />
          </Svg>
          <View style={styles.bannerFoot}>
            <Avatar look={me} size={Math.max(28, size * 0.26)} frame="round" style={{ borderRadius: 99, borderWidth: 2, borderColor: "#fff" }} />
            <Text numberOfLines={1} style={[styles.bannerName, { color: darkB ? "#fff" : "rgba(0,0,0,0.8)", fontSize: Math.max(13, size * 0.11) }]}>{first}</Text>
          </View>
        </View>
      );
    }
    default:
      return <Disc color={rar} size={size}><Fluent name="gem-stone" size={size * 0.6} /></Disc>;
  }
});

const styles = StyleSheet.create({
  flameN: { position: "absolute", bottom: "8%", borderRadius: 99, paddingHorizontal: 8, paddingVertical: 1, borderWidth: 1.5, borderColor: "#fff" },
  flameNText: { color: "#fff", fontWeight: "800", fontVariant: ["tabular-nums"] },
  chip: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3, maxWidth: "100%" },
  chipText: { color: "#fff", fontWeight: "700" },
  bannerFoot: { position: "absolute", left: 10, right: 10, bottom: 10, flexDirection: "row", alignItems: "center", gap: 8 },
  bannerName: { fontWeight: "700", flexShrink: 1 },
});
