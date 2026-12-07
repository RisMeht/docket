"use client";

import useSWR from "swr";
import { DateTime } from "luxon";
import { Users } from "@/components/icons";
import { Chest } from "@/components/rewards/home";
import { RewardAvatar } from "@/components/rewards/parts";
import { Gem } from "@/components/rewards/art";
import { fetcher } from "@/lib/types";
import type { FriendCard, FriendsOverview } from "@/lib/friends";
import { cn } from "@/lib/utils";
import { initialsOf } from "@/components/app-shell/monogram";

/** Days left in the week (to Sunday night). */
function daysLeft() {
  const now = DateTime.now();
  const d = Math.ceil(now.endOf("week").diff(now, "days").days);
  return d <= 1 ? "Ends tonight" : `${d} days left`;
}

function QuestRow({ f }: { f: FriendCard }) {
  const q = f.quest;
  const mine = Math.min(q.mine, q.target), theirs = Math.min(q.theirs, q.target - mine);
  return (
    <li className="flex items-center gap-3 py-3">
      <RewardAvatar initials={initialsOf(f.name)} icon={f.look.icon} frame={f.look.frame} avatar={f.look.avatar} className="size-10 text-[14px]" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-[15px] font-semibold text-foreground">You and {f.name}</p>
          <p className="shrink-0 text-[12px] font-semibold tabular-nums text-foreground-muted">{Math.min(q.done, q.target)} of {q.target}</p>
        </div>
        <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-overlay-hover-strong" role="progressbar" aria-valuenow={Math.min(q.done, q.target)} aria-valuemax={q.target} aria-label={`You ${q.mine}, ${f.name} ${q.theirs}`}>
          <span className="h-full bg-accent transition-[width] duration-700" style={{ width: `${(mine / q.target) * 100}%` }} />
          <span className="h-full bg-violet-500 transition-[width] duration-700" style={{ width: `${(theirs / q.target) * 100}%` }} />
        </div>
        <p className="mt-1 flex gap-3 text-[12px] text-foreground-muted">
          <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-accent" />You {q.mine}</span>
          <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-violet-500" />{f.name} {q.theirs}</span>
          {q.paid && <span className="font-semibold text-success">Done · +{q.gems} gems each</span>}
        </p>
      </div>
      <Chest open={q.paid} className="size-10" />
    </li>
  );
}

/**
 * Friend quests: this week's shared goal with each friend (up to three),
 * your part and theirs in one bar, and a chest that pays you both.
 */
export function FriendQuests({ data, limit = 3, onInvite, className }: { data?: FriendsOverview; limit?: number; onInvite?: () => void; className?: string }) {
  const { data: fetched } = useSWR<FriendsOverview>(data ? null : "/api/friends", fetcher, { revalidateOnFocus: false, dedupingInterval: 60_000 });
  const d = data ?? fetched;
  if (!d) return null;
  const list = [...d.friends].sort((a, b) => Number(a.quest.paid) - Number(b.quest.paid) || b.quest.done - a.quest.done).slice(0, limit);
  return (
    <section className={cn("glass rw-card p-4 sm:p-5", className)}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.02em] text-foreground"><Users className="size-[18px] text-accent" /> Friend quests</h2>
        <span className="rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold text-foreground-muted">{daysLeft()}</span>
      </div>
      {list.length ? (
        <>
          <p className="text-[13px] text-foreground-muted">Finish {list[0]!.quest.target} things together this week and you both get <span className="inline-flex items-center gap-0.5 align-[-2px] font-semibold text-foreground"><Gem className="size-3.5" />{list[0]!.quest.gems}</span>.</p>
          <ul className="flex flex-col divide-y divide-[var(--hairline)]">{list.map((f) => <QuestRow key={f.userId} f={f} />)}</ul>
        </>
      ) : (
        <div className="mt-1 flex items-center gap-3">
          <p className="min-w-0 flex-1 text-[14px] text-foreground-muted">Add a friend and you&apos;ll share a goal each week. Hit it together and you both get gems.</p>
          {onInvite && <button type="button" onClick={onInvite} className="rw-btn h-10 shrink-0 px-4 text-[14px]">Add a friend</button>}
        </div>
      )}
    </section>
  );
}
