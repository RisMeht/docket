"use client";

import { useMemo } from "react";
import { createAvatar } from "@dicebear/core";
import * as avataaars from "@dicebear/avataaars";
import { cn } from "@/lib/utils";
import { artValue, backdropOf, ITEM_ART, upgradeAvatar, type AvatarConfig, type AvatarPart } from "@/lib/rewards/avatar";

/*
 * A Docket character: Avataaars (Pablo Stanley, free for personal and
 * commercial use) drawn by DiceBear, on one of Docket's backdrops. One
 * drawing per look, cached, so lists of avatars stay cheap.
 */

const COVERINGS = new Set(["hijab", "turban"]);
const hex = (c: string) => c.replace("#", "");
const cache = new Map<string, string>();

/** The Avataaars options for a look. */
function options(a: AvatarConfig) {
  const covering = COVERINGS.has(artValue(a.hair));
  // A head covering stays on: hats don't replace it.
  const top = a.hat && !covering ? artValue(a.hat) : artValue(a.hair);
  const outfit = ITEM_ART[a.outfit] ?? { value: a.outfit };
  return {
    seed: "docket",
    top: top === "bald" ? [] : [top],
    topProbability: top === "bald" ? 0 : 100,
    hairColor: [hex(a.hairColor)],
    hatColor: [hex(a.hatColor)],
    accessories: a.glasses ? [artValue(a.glasses)] : [],
    accessoriesProbability: a.glasses ? 100 : 0,
    accessoriesColor: [hex(a.glassesColor)],
    clothing: [outfit.value],
    clothingGraphic: outfit.graphic ? [outfit.graphic] : ["pizza"],
    clothesColor: [hex(a.outfitColor)],
    eyes: [artValue(a.eyes)],
    eyebrows: [artValue(a.brows)],
    mouth: [artValue(a.mouth)],
    facialHair: a.beard ? [artValue(a.beard)] : [],
    facialHairProbability: a.beard ? 100 : 0,
    facialHairColor: [hex(a.hairColor)],
    skinColor: [hex(a.skin)],
  } as Parameters<typeof createAvatar<typeof avataaars>>[1];
}

/** The character's SVG markup (no background). */
export function characterSvg(a: AvatarConfig): string {
  const key = JSON.stringify(a);
  let svg = cache.get(key);
  if (!svg) {
    svg = createAvatar(avataaars, options(a)).toString();
    if (cache.size > 400) cache.clear();
    cache.set(key, svg);
  }
  return svg;
}

/** A look with one piece put on (for previews of a piece on you). */
export function withPiece(base: Partial<AvatarConfig> | null | undefined, part: AvatarPart, id: string): AvatarConfig {
  const a = upgradeAvatar(base);
  return { ...a, [part]: id, ...(part === "hat" && COVERINGS.has(artValue(a.hair)) ? { hair: "shortFlat" } : {}) };
}

/** Kept so callers don't change: every piece is framed the same way. */
export const bustFor = (...piece: [part: string, id: string]) => piece.length > 0;

/** How each framing crops the 280-unit drawing: full figure, head and
 * shoulders (small pictures), or the outfit (thumbnails of clothes). */
const FRAME = { full: "scale(1)", bust: "scale(1.16) translateY(4%)", body: "scale(1.1) translateY(-6%)" } as const;

/** A whole character on its backdrop. `bust` frames head and shoulders a
 * little tighter; `round` crops to a circle (profile pictures). */
export function AvatarArt({ config, className, round = false, bust = false, focus, plain = false }: { config?: Partial<AvatarConfig> | null; className?: string; round?: boolean; bust?: boolean; focus?: "body"; plain?: boolean }) {
  const a = useMemo(() => upgradeAvatar(config), [config]);
  const svg = useMemo(() => characterSvg(a), [a]);
  const bd = backdropOf(a.bg);
  const frame = focus === "body" ? FRAME.body : bust ? FRAME.bust : FRAME.full;
  return (
    <span
      role="img"
      aria-label="Avatar"
      className={cn("relative block overflow-hidden", round && "rounded-full", className)}
      style={plain ? undefined : { background: bd.image ? `url("${bd.image}") center / cover no-repeat, ${bd.from}` : `radial-gradient(120% 90% at 30% 15%, rgba(255,255,255,.55), transparent 55%), linear-gradient(160deg, ${bd.from}, ${bd.to})` }}
    >
      {!plain && bd.dots && <span aria-hidden className="sx-bd-dots absolute inset-0" style={{ ["--dot" as string]: bd.dots }} />}
      <span aria-hidden className="absolute inset-0 [&>svg]:size-full" style={{ transform: frame, transformOrigin: "50% 100%" }} dangerouslySetInnerHTML={{ __html: svg }} />
    </span>
  );
}
