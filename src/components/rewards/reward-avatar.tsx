"use client";

import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { DEFAULT_MONO, type AvatarConfig } from "@/lib/rewards/avatar";
import { MonoPic } from "@/components/rewards/mono-pic";

const Initials = ({ initials }: { initials: string }) => (
  <span className="flex size-full items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent">{initials}</span>
);

/* The avatar drawing (DiceBear, ~300 KB) and the icon tiles (the whole
 * Rewards catalog) load after the page is up: the top bar shows on every
 * page, so importing them here put them in front of every first paint. The
 * initials hold the spot for that beat. */
const AvatarArt = dynamic(() => import("@/components/rewards/avatar-art").then((m) => m.AvatarArt), { ssr: false });
const IconTile = dynamic(() => import("@/components/rewards/parts").then((m) => m.IconTile), { ssr: false });

/** The student's picture: their avatar (when they show it), else the
 * equipped icon, else the default Blue initials; with their frame around it. */
export function RewardAvatar({ initials, icon, frame, avatar, className, style }: { initials: string; icon: string | null; frame: string | null; avatar?: Partial<AvatarConfig> | null; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={cn("reward-avatar size-8 shrink-0", frame, className)} style={style}>
      {avatar?.mono ? (
        <MonoPic color={avatar.mono} initials={initials} />
      ) : avatar || icon ? (
        // Both drawings are opaque: the initials under them show until they
        // load (or for an icon that no longer exists).
        <span className="relative grid size-full">
          <span className="col-start-1 row-start-1"><Initials initials={initials} /></span>
          <span className="col-start-1 row-start-1 grid empty:hidden">
            {avatar ? <AvatarArt config={avatar} round bust className="size-full rounded-full" /> : <IconTile id={icon!} />}
          </span>
        </span>
      ) : (
        <MonoPic color={DEFAULT_MONO} initials={initials} />
      )}
    </span>
  );
}
