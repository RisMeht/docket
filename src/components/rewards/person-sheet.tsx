"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { toast } from "sonner";
import { Check, Lock, MessageSquare, UserPlus } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ProfileHero } from "@/components/rewards/profile-card";
import { Pet } from "@/components/rewards/pet";
import { LeagueBadge } from "@/components/rewards/art";
import { LEAGUES } from "@/lib/rewards/engine";
import { fetcher } from "@/lib/types";
import type { PublicProfile } from "@/lib/friends";
import { initialsOf } from "@/components/app-shell/monogram";

/**
 * Someone else's profile: the same hero you see for yourself in Style, with
 * their league and collection, and a way to add them. Opens from league
 * boards, league peek, friend tiles and chats, so it reads the same everywhere.
 * Friends get a Message button: `onMessage` opens the chat in place, and
 * without it the button goes to the chat on Friends.
 */
export function PersonSheet({ userId, onClose, onMessage }: { userId: string | null; onClose: () => void; onMessage?: (userId: string) => void }) {
  const router = useRouter();
  const { data, error, mutate } = useSWR<{ profile: PublicProfile }>(userId ? `/api/rewards/profile?id=${encodeURIComponent(userId)}` : null, fetcher, { revalidateOnFocus: false });
  const p = data?.profile?.userId === userId ? data.profile : null;
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!p) return;
    setBusy(true);
    try {
      const res = await fetch("/api/friends", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", userId: p.userId }) });
      const out = (await res.json().catch(() => ({}))) as { error?: string; status?: string };
      if (!res.ok) throw new Error(out.error ?? "That didn't work");
      toast.success(out.status === "friends" ? `You and ${p.name} are friends` : `Request sent to ${p.name}`);
      void mutate();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const tier = p?.league ? LEAGUES[p.league.tier] : null;
  return (
    <Dialog open={!!userId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent phone="sheet" className="max-w-[400px] overflow-hidden p-0">
        {!p ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <DialogTitle className="sr-only">Profile</DialogTitle>
            {error ? <DialogDescription className="text-[14px] text-foreground-muted">We couldn&apos;t open this profile.</DialogDescription> : <><span className="lg-skeleton size-[104px] rounded-full" /><span className="lg-skeleton h-5 w-32 rounded-full" /><DialogDescription className="sr-only">Loading</DialogDescription></>}
          </div>
        ) : (
          <>
            <ProfileHero name={p.name} initials={initialsOf(p.name)} avatar={p.look.avatar} look={p.look} title={p.shown ? (p.look.title ?? p.levelTitle) : null} level={p.level} streak={p.streak} wins={p.wins}>
              <DialogTitle className="sr-only">{p.name}</DialogTitle>
              <DialogDescription className="sr-only">Their level, streak, league and collection</DialogDescription>
              {p.look.pet && <Pet id={p.look.pet} stage="grown" className="absolute right-4 top-[70px] size-14" />}
            </ProfileHero>
            {p.shown ? (
              <dl className="mx-5 grid grid-cols-3 divide-x divide-[var(--lg-separator)] rounded-[var(--r-md)] bg-[var(--lg-fill-platter)] py-3 text-center">
                <div className="flex flex-col items-center gap-1 px-2">
                  {tier ? <LeagueBadge from={tier.from} to={tier.to} size={26} /> : <span className="size-[26px]" />}
                  <dd className="t-headline truncate">{p.league ? p.league.name : "No league"}</dd>
                  <dt className="t-footnote">League</dt>
                </div>
                <div className="flex flex-col items-center justify-end gap-1 px-2">
                  <dd className="t-title2 t-num t-rounded">{p.league?.xp ?? 0}</dd>
                  <dt className="t-footnote">XP this week</dt>
                </div>
                <div className="flex flex-col items-center justify-end gap-1 px-2">
                  <dd className="t-title2 t-num t-rounded">{p.items}</dd>
                  <dt className="t-footnote">Pieces</dt>
                </div>
              </dl>
            ) : (
              <p className="mx-5 rounded-[var(--r-md)] bg-[var(--lg-fill-platter)] px-4 py-3 text-center text-[14px] text-foreground-muted">{p.name} has Rewards turned off.</p>
            )}
            <div className="flex flex-col items-center gap-3 px-5 pb-6 pt-4">
              {p.relation === "none" && (
                <button type="button" disabled={busy} onClick={() => void add()} className="glass-tint flex h-11 w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-accent-foreground disabled:opacity-60">
                  <UserPlus className="size-[18px]" /> Add friend
                </button>
              )}
              {p.relation === "invited" && (
                <button type="button" disabled={busy} onClick={() => void add()} className="glass-tint flex h-11 w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-accent-foreground disabled:opacity-60">
                  <Check className="size-[18px]" weight="bold" /> Accept friend request
                </button>
              )}
              {p.relation === "sent" && <p className="flex h-11 items-center gap-2 text-[14px] font-semibold text-foreground-muted"><Check className="size-4" weight="bold" /> Request sent</p>}
              {p.relation === "friends" && (
                <button type="button" onClick={() => { onClose(); if (onMessage) onMessage(p.userId); else router.push(`/rewards?tab=invite&chat=${encodeURIComponent(p.userId)}`); }} className="glass-tint flex h-11 w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-accent-foreground">
                  <MessageSquare className="size-[18px]" /> Message {p.name.split(" ")[0]}
                </button>
              )}
              <p className="flex items-center gap-1.5 text-center text-[12px] text-foreground-muted"><Lock className="size-3 shrink-0" /> {p.relation === "friends" ? "You're friends. Messages stay between you two." : "Shown as first name and last initial. Only friends can message."}</p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
