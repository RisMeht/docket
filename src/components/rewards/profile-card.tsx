"use client";

import { Flame } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { flameVars, nameStyle } from "@/components/rewards/item-art";
import { BANNERS, itemById, type Equipped } from "@/lib/rewards/catalog";
import type { AvatarConfig } from "@/lib/rewards/avatar";
import { winsLine } from "@/lib/rewards/global-board";
import { cn } from "@/lib/utils";
import type { R } from "@/components/rewards/item-card";

/** You, the way friends and your league see you: banner, picture in its
 * frame, name in its color, title and streak flame. Takes what's being
 * tried on, so Customize can show a change before it's saved. */
export function ProfileCard({ r, name, initials, avatar, eq, className, children }: { r: R; name: string; initials: string; avatar: AvatarConfig | null; eq: Equipped; className?: string; children?: React.ReactNode }) {
  const p = r.progress;
  const title = eq.title ? itemById(eq.title)?.name : p?.levelTitle;
  return (
    <ProfileHero name={name.split(" ")[0] || "You"} initials={initials} avatar={avatar} look={eq} title={title ?? null} level={p?.level ?? 1} streak={p?.streak ?? 0} wins={r.prefs.globalWins} className={className}>
      {children}
    </ProfileHero>
  );
}

/** The shared hero: also used for other people's profiles. */
export function ProfileHero({ name, initials, avatar, look, title, level, streak, wins, className, children }: { name: string; initials: string; avatar: AvatarConfig | null | undefined; look: { icon: string | null; frame: string | null; banner: string | null; namestyle: string | null; flame?: string | null }; title: string | null; level: number; streak: number; wins?: { week: string; rank: number }[]; className?: string; children?: React.ReactNode }) {
  const won = winsLine(wins);
  return (
    <div className={cn("relative flex flex-col items-center overflow-hidden pb-5 text-center", className)}>
      <span aria-hidden className="block h-[92px] w-full" style={{ background: look.banner ? BANNERS[look.banner] : "color-mix(in srgb, var(--accent) 22%, transparent)", maskImage: "linear-gradient(to bottom, #000 40%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, #000 40%, transparent)" }} />
      <RewardAvatar initials={initials} icon={look.icon} frame={look.frame} avatar={avatar} className="-mt-12 size-[104px] text-[32px] shadow-[var(--lg-shadow-2)]" />
      <p className="mt-3 max-w-[90%] truncate text-[24px] font-bold tracking-[-0.03em] text-foreground" style={nameStyle(look.namestyle)}>{name}</p>
      <p className="text-[13px] text-foreground-muted">{title ? `${title} · ` : ""}Level {level}</p>
      <span className="mt-2.5 flex items-center gap-1.5 rounded-full bg-[var(--lg-fill-platter)] px-3 py-1 text-[14px] font-semibold tabular-nums text-foreground" style={look.flame ? flameVars(look.flame) : undefined}>
        <Flame state={streak ? "lit" : "out"} className="h-4 w-3" /> {streak} day streak
      </span>
      {won && <p className="mt-2 max-w-[90%] text-[13px] font-semibold text-foreground">{won}</p>}
      {children}
    </div>
  );
}
