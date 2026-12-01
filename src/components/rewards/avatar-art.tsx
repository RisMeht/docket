"use client";

import { useMemo } from "react";
import { createAvatar } from "@dicebear/core";
import * as openPeeps from "@dicebear/open-peeps";
import { cn } from "@/lib/utils";
import { artValue, backdropOf, upgradeAvatar, type AvatarConfig, type AvatarPart } from "@/lib/rewards/avatar";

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

/** The character's SVG markup (no background). */
export function characterSvg(a: AvatarConfig): string {
  const key = JSON.stringify(a);
  let svg = cache.get(key);
  if (!svg) {
    svg = createAvatar(openPeeps, options(a)).toString();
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

/** How each framing crops the drawing: the whole character, a little
 * closer (cards), or the face filling a circle (profile pictures, leagues,
 * friends, the top bar), zoomed in around the face. */
const FRAME = { full: "scale(0.86) translateY(1%)", bust: "scale(1) translateX(-2%)", round: "scale(1.45)" } as const;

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
      <span aria-hidden className="absolute inset-0 [&>svg]:size-full" style={{ transform: round ? FRAME.round : bust ? FRAME.bust : FRAME.full, transformOrigin: round ? "54% 45%" : "50% 100%" }} dangerouslySetInnerHTML={{ __html: svg }} />
    </span>
  );
}
