"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { backdropOf, lookOf, upgradeAvatar, type AvatarConfig, type AvatarPart } from "@/lib/rewards/avatar";
import { picture, readyPicture, type Framing } from "@/lib/rewards/character3d";

/*
 * A Docket character: KayKit Adventurers (Kay Lousberg, CC0) drawn in 3D
 * once per look and cached as a picture (lib/rewards/character3d.ts), on
 * one of Docket's backdrops. Lists of avatars stay cheap: one shared
 * renderer draws each look once, and three.js only loads when one is shown.
 */

/** A look with one piece put on (for previews of a piece on you). */
export function withPiece(base: Partial<AvatarConfig> | null | undefined, part: AvatarPart, id: string): AvatarConfig {
  const a = upgradeAvatar(base);
  const next = { ...a, [part]: id };
  // A deep hood and headwear don't stack: the piece being shown wins.
  if (part === "hat" && a.head === "kk-head-hooded") next.head = "ranger";
  if (part === "head" && id === "kk-head-hooded") next.hat = null;
  return next;
}

/** Pieces worn on the head read best close up; the rest, head to toe. */
export const bustFor = (part: string, _id?: string) => part === "head" || part === "hat";

/** The character's picture for a look (null until drawn). */
export function useCharacterPicture(a: AvatarConfig, framing: Framing): string | null {
  const look = useMemo(() => lookOf(a), [a]);
  const [src, setSrc] = useState<{ key: object; url: string } | null>(null);
  const ready = readyPicture(look, framing);
  useEffect(() => {
    if (ready) return;
    let live = true;
    picture(look, framing).then((url) => live && setSrc({ key: look, url }), () => {});
    return () => {
      live = false;
    };
  }, [look, framing, ready]);
  return ready ?? (src?.key === look ? src.url : null);
}

/** A whole character on its backdrop. `bust` frames head and shoulders;
 * `round` crops to a circle (profile pictures). */
export function AvatarArt({ config, className, round = false, bust = false, plain = false }: { config?: Partial<AvatarConfig> | null; className?: string; round?: boolean; bust?: boolean; focus?: "body"; plain?: boolean }) {
  const a = useMemo(() => upgradeAvatar(config), [config]);
  const src = useCharacterPicture(a, bust || round ? "bust" : "full");
  const bd = backdropOf(a.bg);
  return (
    <span
      role="img"
      aria-label="Avatar"
      className={cn("relative block overflow-hidden", round && "rounded-full", className)}
      style={plain ? undefined : { background: bd.image ? `url("${bd.image}") center / cover no-repeat, ${bd.from}` : `radial-gradient(120% 90% at 30% 15%, rgba(255,255,255,.55), transparent 55%), linear-gradient(160deg, ${bd.from}, ${bd.to})` }}
    >
      {!plain && bd.dots && <span aria-hidden className="sx-bd-dots absolute inset-0" style={{ ["--dot" as string]: bd.dots }} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, drawn in the browser */}
      {src ? <img src={src} alt="" draggable={false} className="sx-char absolute inset-0 size-full object-contain" /> : <span aria-hidden className="sx-char-wait absolute inset-[18%_22%_0] rounded-t-full" />}
    </span>
  );
}
