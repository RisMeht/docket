"use client";

import { useRouter } from "next/navigation";
import useSWR from "swr";
import { UserPlus } from "@/components/icons";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { RewardAvatar } from "@/components/rewards/reward-avatar";
import { Flame } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { useInviteGems } from "@/lib/use-invite-gems";
import { fetcher } from "@/lib/types";

/*
 * The account menu's Fun pieces (lib/fun-mode.ts): your reward avatar, the
 * streak/level row and Friends. The top bar loads this file only in Fun, so
 * Simple never downloads the rewards engine for its top bar.
 */

export function FunAvatar({ initials }: { initials: string }) {
  const r = useRewards();
  return <RewardAvatar initials={initials} icon={r.equipped.icon} frame={r.equipped.frame} avatar={r.picture} />;
}

export function FunMenuRows() {
  const router = useRouter();
  const r = useRewards();
  const inviteGems = useInviteGems().gems;
  const { data: friendCount } = useSWR<{ friends: number; requests: number; messages?: number }>("/api/friends?count=1", fetcher, { revalidateOnFocus: true, dedupingInterval: 60_000 });
  const p = r.progress;
  const waiting = (friendCount?.requests ?? 0) + (friendCount?.messages ?? 0);
  return (
    <>
      {p && (
        <DropdownMenuItem onClick={() => router.push("/rewards")} className="flex-col items-stretch gap-1.5 py-2.5" aria-label={`Rewards: ${p.streak} day streak, level ${p.level}`}>
          <span className="flex items-center gap-1.5">
            <Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-4 w-3.5" />
            <span className="t-num font-semibold">{p.streak} day streak</span>
            <span className="t-num ml-auto text-[12px] text-foreground-muted">{p.levelTitle} · Level {p.level}</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-overlay-hover-strong">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(4, Math.min(100, ((p.earned - p.levelFrom) / Math.max(1, p.levelTo - p.levelFrom)) * 100))}%` }} />
            </span>
            <span className="t-num text-[11px] text-foreground-subtle">{p.earned - p.levelFrom} / {p.levelTo - p.levelFrom} XP</span>
          </span>
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onClick={() => router.push("/rewards?tab=invite")}>
        <UserPlus className="size-3.5 text-accent" /> Friends
        {waiting ? (
          <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">{waiting}</span>
        ) : (
          <span className="ml-auto pl-3 text-[12px] font-semibold text-accent">+{inviteGems} gems an invite</span>
        )}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
    </>
  );
}
