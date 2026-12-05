import { memo, useMemo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Pattern, RadialGradient, Rect, Stop, SvgXml } from "react-native-svg";
import { createAvatar } from "@dicebear/core";
import * as openPeeps from "@dicebear/open-peeps";
import { artValue, backdropOf, upgradeAvatar, type AvatarConfig } from "@/lib/rewards/avatar";

/*
 * The website's character (components/rewards/avatar-art): Open Peeps by
 * Pablo Stanley (CC0) drawn by DiceBear, on one of Docket's backdrops, so a
 * look is the same picture on the phone and on docketplanner.me.
 */

const hex = (c: string) => c.replace("#", "");
const cache = new Map<string, string>();

export function characterSvg(a: AvatarConfig): string {
  const key = JSON.stringify(a);
  let svg = cache.get(key);
  if (!svg) {
    svg = createAvatar(openPeeps, {
      seed: "docket",
      head: [artValue(a.head)],
      face: [artValue(a.face)],
      facialHair: a.beard ? [artValue(a.beard)] : [],
      facialHairProbability: a.beard ? 100 : 0,
      accessories: a.acc ? [artValue(a.acc)] : [],
      accessoriesProbability: a.acc ? 100 : 0,
      maskProbability: 0,
      skinColor: [hex(a.skin)],
      headContrastColor: [hex(a.hair)],
      clothingColor: [hex(a.outfit)],
    } as never)
      .toString()
      .replace(' mask="url(#viewboxMask)"', "");
    if (cache.size > 200) cache.clear();
    cache.set(key, svg);
  }
  return svg;
}

const HEAD_FRAME: Record<string, [number, number, number]> = { afro: [376, 315, 260], bangs: [370, 339, 279], bangs2: [392, 336, 306], bantuKnots: [373, 313, 275], bear: [392, 323, 285], bun: [349, 280, 319], bun2: [328, 280, 334], buns: [374, 297, 284], cornrows: [360, 325, 273], cornrows2: [349, 323, 294], dreads1: [378, 315, 290], dreads2: [376, 304, 270], flatTop: [396, 334, 264], flatTopLong: [393, 310, 279], grayBun: [360, 314, 291], grayMedium: [368, 339, 252], grayShort: [389, 337, 253], hatBeanie: [361, 337, 258], hatHip: [385, 320, 315], hijab: [380, 330, 252], long: [370, 327, 323], longAfro: [372, 280, 376], longBangs: [353, 335, 310], longCurly: [376, 290, 391], medium1: [375, 340, 240], medium2: [352, 342, 313], medium3: [416, 341, 328], mediumBangs: [334, 335, 327], mediumBangs2: [339, 336, 288], mediumBangs3: [382, 318, 288], mediumStraight: [385, 332, 287], mohawk: [388, 305, 258], mohawk2: [392, 311, 262], noHair1: [392, 344, 236], noHair2: [392, 334, 244], noHair3: [360, 339, 256], pomp: [422, 311, 306], shaved1: [422, 314, 252], shaved2: [399, 304, 262], shaved3: [400, 296, 321], short1: [392, 342, 232], short2: [394, 344, 233], short3: [384, 345, 239], short4: [403, 319, 269], short5: [392, 339, 253], turban: [397, 312, 250], twists: [378, 312, 264], twists2: [368, 317, 292] };

/** A character on its backdrop. `round` crops a circle around the head
 * (profile pictures); `bust` frames a little tighter; `plain` drops the
 * backdrop. */
export const Avatar = memo(function Avatar({ config, size, round = false, bust = false, plain = false, style }: { config?: Partial<AvatarConfig> | null; size: number; round?: boolean; bust?: boolean; plain?: boolean; style?: StyleProp<ViewStyle> }) {
  const a = useMemo(() => upgradeAvatar(config), [config]);
  const xml = useMemo(() => characterSvg(a), [a]);
  const bd = backdropOf(a.bg);
  const id = `bd${(a.bg ?? "sky").replace(/[^a-z0-9]/gi, "")}`;
  let inner: ViewStyle;
  if (round) {
    const [cx, cy, r] = HEAD_FRAME[artValue(a.head)] ?? HEAD_FRAME.short3;
    const s = Math.min((352 * 0.92) / r, 1.8);
    inner = { transformOrigin: "0 0", transform: [{ translateX: size * (0.5 - (s * cx) / 704) }, { translateY: size * (0.5 - (s * cy) / 704) }, { scale: s }] };
  } else inner = bust ? { transform: [{ translateX: -size * 0.02 }] } : { transformOrigin: "50% 100%", transform: [{ scale: 0.86 }, { translateY: size * 0.01 }] };
  return (
    <View style={[{ width: size, height: size, overflow: "hidden", borderRadius: round ? size / 2 : size * 0.22, borderCurve: "continuous" }, style]} accessibilityRole="image" accessibilityLabel="Avatar">
      {plain ? null : (
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={`${id}-g`} x1="0.2" y1="0" x2="0.8" y2="1">
              <Stop offset="0" stopColor={bd.from} />
              <Stop offset="1" stopColor={bd.to} />
            </LinearGradient>
            <RadialGradient id={`${id}-h`} cx="30%" cy="15%" r="70%">
              <Stop offset="0" stopColor="#fff" stopOpacity={0.5} />
              <Stop offset="0.6" stopColor="#fff" stopOpacity={0} />
            </RadialGradient>
            {bd.dots ? (
              <Pattern id={`${id}-d`} width={size / 8} height={size / 8} patternUnits="userSpaceOnUse">
                <Circle cx={size / 16} cy={size / 16} r={Math.max(1, size / 90)} fill={bd.dots} opacity={0.45} />
              </Pattern>
            ) : null}
          </Defs>
          <Rect width={size} height={size} fill={`url(#${id}-g)`} />
          <Rect width={size} height={size} fill={`url(#${id}-h)`} />
          {bd.dots ? <Rect width={size} height={size} fill={`url(#${id}-d)`} /> : null}
        </Svg>
      )}
      <View style={[StyleSheet.absoluteFill, inner]}>
        <SvgXml xml={xml} width={size} height={size} />
      </View>
    </View>
  );
});
