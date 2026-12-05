import { memo, useMemo } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { createAvatar } from "@dicebear/core";
import * as openPeeps from "@dicebear/open-peeps";
import { artValue, backdropOf, upgradeAvatar, type AvatarConfig } from "@/lib/rewards/avatar";

/*
 * A student's Docket character, drawn the same way as the website
 * (src/components/rewards/avatar-art.tsx): Open Peeps by Pablo Stanley
 * (CC0) through DiceBear, from the same saved look. One drawing per look,
 * cached, so lists of avatars stay cheap.
 *
 * The website fills ink-drawn hair with an SVG morphology filter that
 * react-native-svg can't draw, so those heads keep their ink hair here.
 */

const hex = (c: string) => c.replace("#", "");
const cache = new Map<string, string>();

function characterSvg(a: AvatarConfig): string {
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
    } as Parameters<typeof createAvatar<typeof openPeeps>>[1])
      .toString()
      .replace(' mask="url(#viewboxMask)"', "");
    if (cache.size > 200) cache.clear();
    cache.set(key, svg);
  }
  return svg;
}

/** Where each head sits in the 704-unit drawing ([x, y, radius] that holds
 * the hair and face), copied from the website so circles frame the same. */
const HEAD_FRAME: Record<string, [number, number, number]> = { afro: [376, 315, 260], bangs: [370, 339, 279], bangs2: [392, 336, 306], bantuKnots: [373, 313, 275], bear: [392, 323, 285], bun: [349, 280, 319], bun2: [328, 280, 334], buns: [374, 297, 284], cornrows: [360, 325, 273], cornrows2: [349, 323, 294], dreads1: [378, 315, 290], dreads2: [376, 304, 270], flatTop: [396, 334, 264], flatTopLong: [393, 310, 279], grayBun: [360, 314, 291], grayMedium: [368, 339, 252], grayShort: [389, 337, 253], hatBeanie: [361, 337, 258], hatHip: [385, 320, 315], hijab: [380, 330, 252], long: [370, 327, 323], longAfro: [372, 280, 376], longBangs: [353, 335, 310], longCurly: [376, 290, 391], medium1: [375, 340, 240], medium2: [352, 342, 313], medium3: [416, 341, 328], mediumBangs: [334, 335, 327], mediumBangs2: [339, 336, 288], mediumBangs3: [382, 318, 288], mediumStraight: [385, 332, 287], mohawk: [388, 305, 258], mohawk2: [392, 311, 262], noHair1: [392, 344, 236], noHair2: [392, 334, 244], noHair3: [360, 339, 256], pomp: [422, 311, 306], shaved1: [422, 314, 252], shaved2: [399, 304, 262], shaved3: [400, 296, 321], short1: [392, 342, 232], short2: [394, 344, 233], short3: [384, 345, 239], short4: [403, 319, 269], short5: [392, 339, 253], turban: [397, 312, 250], twists: [378, 312, 264], twists2: [368, 317, 292] };

/** The drawing cropped for its frame: the whole body, a bust, or a circle
 * centred on the head with all of its hair inside. */
function framed(svg: string, head: string, frame: "full" | "bust" | "round", bg: { from: string; to: string }): string {
  let box = "0 0 704 704";
  if (frame === "bust") box = "60 20 584 584";
  if (frame === "round") {
    const [cx, cy, r] = HEAD_FRAME[artValue(head)] ?? HEAD_FRAME.short3;
    const half = Math.max(r / 0.92, 200);
    box = `${(cx - half).toFixed(0)} ${(cy - half).toFixed(0)} ${(half * 2).toFixed(0)} ${(half * 2).toFixed(0)}`;
  }
  const [x, y, w, h] = box.split(" ");
  // The backdrop's gradient sits behind the character, like the website.
  const back = `<defs><linearGradient id="dk-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg.from}"/><stop offset="1" stop-color="${bg.to}"/></linearGradient></defs><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#dk-bg)"/>`;
  return svg.replace(/viewBox="[^"]*"/, `viewBox="${box}"`).replace(/(<svg[^>]*>)/, `$1${back}`);
}

/** A Docket character on its backdrop colour. Pass a saved look (from
 * /api/rewards equipped.avatar) or one with a piece tried on. */
export const Avatar = memo(function Avatar({
  look,
  size,
  frame = "round",
  style,
}: {
  look?: Partial<AvatarConfig> | null;
  size: number;
  frame?: "full" | "bust" | "round";
  style?: StyleProp<ViewStyle>;
}) {
  const a = useMemo(() => upgradeAvatar(look), [look]);
  const bg = backdropOf(a.bg);
  const xml = useMemo(() => framed(characterSvg(a), a.head, frame, bg), [a, frame, bg]);
  return (
    <View
      style={[{ width: size, height: size, borderRadius: frame === "round" ? size / 2 : size * 0.22, borderCurve: "continuous", overflow: "hidden", backgroundColor: bg.to }, style]}
      accessibilityRole="image"
      accessibilityLabel="Your Docket character"
    >
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
});
