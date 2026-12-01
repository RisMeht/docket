"use client";

import { useMemo } from "react";
import { createAvatar } from "@dicebear/core";
import * as openPeeps from "@dicebear/open-peeps";
import { cn } from "@/lib/utils";
import { HAIR_INK, artValue, backdropOf, upgradeAvatar, type AvatarConfig, type AvatarPart } from "@/lib/rewards/avatar";

/*
 * A Docket character: Open Peeps (Pablo Stanley, CC0) drawn by DiceBear, on
 * one of Docket's backdrops. One drawing per look, cached, so lists of
 * avatars stay cheap.
 */

const hex = (c: string) => c.replace("#", "");
const cache = new Map<string, string>();

/** The Open Peeps options for a look. */
function options(a: AvatarConfig) {
  return {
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
  } as Parameters<typeof createAvatar<typeof openPeeps>>[1];
}

/** Fills ink-drawn hair with the hair color: the head's ink, opened (eroded
 * then grown back a little less) so only its solid areas take the color and
 * the outlines, strands and face lines stay ink. */
const HAIR_FILTER = '<defs><filter id="dk-hair" x="-10%" y="-10%" width="120%" height="120%"><feMorphology operator="erode" radius="13"/><feMorphology operator="dilate" radius="10"/></filter></defs>';
function tintInk(svg: string, color: string) {
  const i = svg.indexOf('<g transform="matrix');
  const j = svg.indexOf("<g transform=\"translate(315");
  if (i < 0 || j < i) return svg;
  const head = svg.slice(i, j);
  const ink = head.match(/<path[^>]*fill="#000"[^>]*\/>|<g fill="#000">[\s\S]*?<\/g>/g);
  if (!ink) return svg;
  const k = head.lastIndexOf("</g>");
  const fill = `<g filter="url(#dk-hair)">${ink.join("").replaceAll('fill="#000"', `fill="${color}"`)}</g>`;
  return svg.slice(0, i).replace("<g", HAIR_FILTER + "<g") + head.slice(0, k) + fill + head.slice(k) + svg.slice(j);
}

/** The character's SVG markup (no background). */
export function characterSvg(a: AvatarConfig): string {
  const key = JSON.stringify(a);
  let svg = cache.get(key);
  if (!svg) {
    svg = createAvatar(openPeeps, options(a)).toString().replace(' mask="url(#viewboxMask)"', "");
    if (HAIR_INK.has(artValue(a.head))) svg = tintInk(svg, a.hair);
    if (cache.size > 400) cache.clear();
    cache.set(key, svg);
  }
  return svg;
}

/** A look with one piece put on (for previews of a piece on you). */
export function withPiece(base: Partial<AvatarConfig> | null | undefined, part: AvatarPart, id: string): AvatarConfig {
  return { ...upgradeAvatar(base), [part]: id };
}

/** Faces and glasses read best close up; hair and hats need the whole head. */
export const bustFor = (part: string) => part === "face" || part === "acc" || part === "beard";

/** How the full and card framings crop the drawing. */
const FRAME = { full: "scale(0.86) translateY(1%)", bust: "scale(1) translateX(-2%)" } as const;

/** Where each head sits in the 704-unit drawing: [x, y] of its middle and
 * the radius of a circle that holds all of its hair, hat and face above the
 * mouth, measured from the Open Peeps art. */
const HEAD_FRAME: Record<string, [number, number, number]> = { afro: [376, 315, 260], bangs: [370, 339, 279], bangs2: [392, 336, 306], bantuKnots: [373, 313, 275], bear: [392, 323, 285], bun: [349, 280, 319], bun2: [328, 280, 334], buns: [374, 297, 284], cornrows: [360, 325, 273], cornrows2: [349, 323, 294], dreads1: [378, 315, 290], dreads2: [376, 304, 270], flatTop: [396, 334, 264], flatTopLong: [393, 310, 279], grayBun: [360, 314, 291], grayMedium: [368, 339, 252], grayShort: [389, 337, 253], hatBeanie: [361, 337, 258], hatHip: [385, 320, 315], hijab: [380, 330, 252], long: [370, 327, 323], longAfro: [372, 280, 376], longBangs: [353, 335, 310], longCurly: [376, 290, 391], medium1: [375, 340, 240], medium2: [352, 342, 313], medium3: [416, 341, 328], mediumBangs: [334, 335, 327], mediumBangs2: [339, 336, 288], mediumBangs3: [382, 318, 288], mediumStraight: [385, 332, 287], mohawk: [388, 305, 258], mohawk2: [392, 311, 262], noHair1: [392, 344, 236], noHair2: [392, 334, 244], noHair3: [360, 339, 256], pomp: [422, 311, 306], shaved1: [422, 314, 252], shaved2: [399, 304, 262], shaved3: [400, 296, 321], short1: [392, 342, 232], short2: [394, 344, 233], short3: [384, 345, 239], short4: [403, 319, 269], short5: [392, 339, 253], turban: [397, 312, 250], twists: [378, 312, 264], twists2: [368, 317, 292] };

/** A circle (profile pictures, leagues, friends, the top bar) frames the
 * head as large as it fits: centered on it, with the whole top and sides of
 * the hair inside the ring, so nothing is cut off. */
function roundFrame(head: string) {
  const [cx, cy, r] = HEAD_FRAME[artValue(head)] ?? HEAD_FRAME.short3;
  const s = Math.min((352 * 0.92) / r, 1.8);
  return `translate(${(50 - (s * cx) / 7.04).toFixed(2)}%, ${(50 - (s * cy) / 7.04).toFixed(2)}%) scale(${s.toFixed(3)})`;
}

/** A whole character on its backdrop. `bust` frames a little tighter;
 * `round` crops to a circle (profile pictures). */
export function AvatarArt({ config, className, round = false, bust = false, plain = false }: { config?: Partial<AvatarConfig> | null; className?: string; round?: boolean; bust?: boolean; focus?: "body"; plain?: boolean }) {
  const a = useMemo(() => upgradeAvatar(config), [config]);
  const svg = useMemo(() => characterSvg(a), [a]);
  const bd = backdropOf(a.bg);
  return (
    <span
      role="img"
      aria-label="Avatar"
      className={cn("relative block overflow-hidden", round && "rounded-full", className)}
      style={plain ? undefined : { background: bd.image ? `url("${bd.image}") center / cover no-repeat, ${bd.from}` : `radial-gradient(120% 90% at 30% 15%, rgba(255,255,255,.55), transparent 55%), linear-gradient(160deg, ${bd.from}, ${bd.to})` }}
    >
      {!plain && bd.dots && <span aria-hidden className="sx-bd-dots absolute inset-0" style={{ ["--dot" as string]: bd.dots }} />}
      <span aria-hidden className={cn("absolute inset-0 [&>svg]:size-full", round && "[&>svg]:overflow-visible")} style={round ? { transform: roundFrame(a.head), transformOrigin: "0 0" } : { transform: bust ? FRAME.bust : FRAME.full, transformOrigin: "50% 100%" }} dangerouslySetInnerHTML={{ __html: svg }} />
    </span>
  );
}
