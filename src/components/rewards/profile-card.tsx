"use client";

import { Flame } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { flameVars, nameStyle } from "@/components/rewards/item-art";
import { BANNERS, itemById, type Equipped } from "@/lib/rewards/catalog";
import type { AvatarConfig } from "@/lib/rewards/avatar";
import { cn } from "@/lib/utils";
import type { R } from "@/components/rewards/item-card";

/** You, the way friends and your league see you: banner, picture in its
 * frame, name in its color, title and streak flame. Takes what's being
 * tried on, so Customize can show a change before it's saved. */
export function ProfileCard({ r, name, initials, avatar, eq, className, children }: { r: R; name: string; initials: string; avatar: AvatarConfig | null; eq: Equipped; className?: string; children?: React.ReactNode }) {
  const p = r.progress;
  const title = eq.title ? itemById(eq.title)?.name : p?.levelTitle;
  return (
    <div className={cn("relative flex flex-col items-center overflow-hidden pb-5 text-center", className)}>
      <span aria-hidden className="block h-[92px] w-full" style={{ background: eq.banner ? BANNERS[eq.banner] : "color-mix(in srgb, var(--accent) 22%, transparent)", maskImage: "linear-gradient(to bottom, #000 40%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, #000 40%, transparent)" }} />
      <RewardAvatar initials={initials} icon={eq.icon} frame={eq.frame} avatar={avatar} className="-mt-12 size-[104px] text-[32px] shadow-[var(--lg-shadow-2)]" />
      <p className="mt-3 max-w-[90%] truncate text-[24px] font-bold tracking-[-0.03em] text-foreground" style={nameStyle(eq.namestyle)}>{name.split(" ")[0] || "You"}</p>
      <p className="text-[13px] text-foreground-muted">{title} · Level {p?.level ?? 1}</p>
      <span className="mt-2.5 flex items-center gap-1.5 rounded-full bg-[var(--lg-fill-platter)] px-3 py-1 text-[14px] font-semibold tabular-nums text-foreground" style={eq.flame ? flameVars(eq.flame) : undefined}>
        <Flame state={p?.streak ? "lit" : "out"} className="h-4 w-3" /> {p?.streak ?? 0} day streak
      </span>
      {children}
    </div>
  );
}
