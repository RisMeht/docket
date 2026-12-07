"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Check, ChevronDown, Flame as FlameIcon, Heart, MessageSquare, Minus, Plus, Search, UserPlus, X } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PersonSheet } from "@/components/rewards/person-sheet";
import { BlockedList, ChatList, ChatSheet, useChatThreads } from "@/components/rewards/chat";
import { GEM_GIFT, NUDGES } from "@/lib/friends-rules";
import { Flame, Gem } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { nameStyle } from "@/components/rewards/item-art";
import { Pet } from "@/components/rewards/pet";
import { FriendQuests } from "@/components/rewards/friend-quests";
import { InviteHub } from "@/components/rewards/invite-hub";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { LoadError } from "@/components/load-error";
import { BANNERS } from "@/lib/rewards/catalog";
import { CALM_EASE } from "@/lib/motion";
import { useMe } from "@/lib/hooks";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { FriendCard, FriendsOverview } from "@/lib/friends";
import { useInviteGems } from "@/lib/use-invite-gems";
import { initialsOf } from "@/components/app-shell/monogram";

/**
 * Friends: people you know on Docket, the streaks you keep together, and
 * the invite hub. Always opens on your friends, with search right there.
 */
/** Friends, the League and your invite link. Rewards drives the view from its
 * header (`view`); the standalone /friends page uses the switcher here. */
export function FriendsTab({ view, league, onInvite }: { view?: "friends" | "league" | "invite"; league?: React.ReactNode; onInvite?: () => void } = {}) {
  const { data, error, mutate } = useSWR<FriendsOverview>("/api/friends", fetcher, { revalidateOnFocus: true });
  const [picked, setView] = useState<"friends" | "league" | "invite">("friends");
  const shown = view ?? picked;
  const inviteGems = useInviteGems().gems;

  // Celebrate buddy milestones paid on this visit.
  const celebrated = useRef(false);
  useEffect(() => {
    if (!data?.paidNow.length || celebrated.current) return;
    celebrated.current = true;
    for (const m of data.paidNow) {
      if (m.race) toast.success(`Race with ${m.name} is over`, { description: `You got ${m.gems} gems.` });
      else if (m.quest) toast.success(`Friend quest done with ${m.name}`, { description: `You both got ${m.gems} gems.` });
      else toast.success(`${m.days} day buddy streak with ${m.name}`, { description: `You both got ${m.gems} gems.` });
    }
  }, [data]);

  return (
    <div className="flex flex-col gap-4">
      {!view && (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SlidingSegment
          value={shown}
          onChange={setView}
          options={[
            { value: "friends", label: <span className="flex items-center gap-1.5 whitespace-nowrap">Friends{data && data.incoming.length > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-semibold text-accent-foreground">{data.incoming.length}</span>}</span> },
            ...(league ? [{ value: "league" as const, label: "League" }] : []),
            { value: "invite", label: <span className="flex items-center gap-1.5 whitespace-nowrap">Invite <span className="flex items-center gap-0.5 rounded-full bg-accent-soft px-1.5 text-[11px] font-semibold text-accent"><Gem className="size-3" />{inviteGems}</span></span> },
          ]}
        />
      </div>
      )}
      {shown === "league" ? (
        league
      ) : shown === "invite" ? (
        <InviteHub embedded />
      ) : error && !data ? (
        <LoadError title="Friends" retry={mutate} embedded />
      ) : !data ? (
        <div className="h-72 animate-pulse rounded-[26px] bg-overlay-hover" />
      ) : (
        <FriendsView data={data} refresh={() => void mutate()} goInvite={() => (onInvite ? onInvite() : setView("invite"))} />
      )}
    </div>
  );
}

/** Takes ?chat= off the address once the chat is closed, so the same link opens it again. */
function dropChatParam() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("chat")) return;
  url.searchParams.delete("chat");
  window.history.replaceState(null, "", url.pathname + url.search);
}

async function act(body: Record<string, unknown>) {
  const res = await fetch("/api/friends", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const out = (await res.json().catch(() => ({}))) as { error?: string; status?: string };
  if (!res.ok) throw new Error(out.error ?? "That didn't work");
  return out;
}

function FriendsView({ data, refresh, goInvite }: { data: FriendsOverview; refresh: () => void; goInvite: () => void }) {
  const inviteGems = useInviteGems().gems;
  const [busy, setBusy] = useState<string | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const [giftTo, setGiftTo] = useState<FriendCard | null>(null);
  // A message notification links here with ?chat=<friend>.
  // Also follows the link when you're already on Friends (the bell pushes a new ?chat=).
  const chatParam = useSearchParams().get("chat");
  const [chatId, setChatId] = useState<string | null>(chatParam);
  const [seenParam, setSeenParam] = useState(chatParam);
  if (chatParam !== seenParam) {
    setSeenParam(chatParam);
    setChatId(chatParam);
  }
  // A link can name both people in a chat; open whichever is your friend.
  const chatWith = chatId ? (data.friends.find((x) => chatId.split(",").includes(x.userId)) ?? null) : null;
  const setChatWith = (f: FriendCard | null) => setChatId(f?.userId ?? null);
  const [blockedOpen, setBlockedOpen] = useState(false);
  const chat = useChatThreads();
  const unreadFrom = new Map((chat.data?.threads ?? []).map((t) => [t.userId, t.unread]));
  const best = data.friends.reduce((n, f) => Math.max(n, f.buddy.streak), 0);
  async function run(key: string, body: Record<string, unknown>, ok?: string) {
    setBusy(key);
    try {
      await act(body);
      if (ok) toast.success(ok);
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {/* Header: who you've got, and adding more */}
      <section className="reward-glass reward-hero relative overflow-hidden rounded-[30px] p-5 sm:p-7" style={{ ["--hero" as string]: "#10b981" }}>
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          <div>
            <h2 className="text-[34px] font-semibold leading-none tracking-[-0.035em] text-foreground sm:text-[40px]">Better together</h2>
            <p className="mt-2 max-w-[42ch] text-[15px] leading-snug text-foreground-muted">
              {data.friends.length ? `${data.friends.length} ${data.friends.length === 1 ? "friend" : "friends"} so far. ` : ""}Get work done on the same days as a friend to grow a buddy streak. You both earn gems at {data.milestones.map((m) => m.days).join(", ")} days.
            </p>
            <button type="button" onClick={goInvite} className="glass-tint mt-5 flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold text-accent-foreground">
              <UserPlus className="size-[18px]" /> Invite a friend
              <span className="flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[13px] tabular-nums"><Gem className="size-3.5" />{inviteGems} each</span>
            </button>
            {best > 0 && (
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-overlay-hover px-3.5 py-1.5 text-[14px] font-semibold text-foreground">
                <Flame className="h-5 w-4" /> Best buddy streak: {best} day{best === 1 ? "" : "s"}
              </p>
            )}
          </div>
          <AddFriend onAdded={refresh} goInvite={goInvite} known={[...data.friends.map((f) => f.userId), ...data.outgoing.map((r) => r.userId), ...data.incoming.map((r) => r.userId)]} />
        </div>
      </section>

      <ChatList friends={data.friends} threads={chat.data?.threads ?? []} onOpen={setChatWith} />

      <FriendQuests data={data} limit={5} />

      {/* Requests */}
      {(data.incoming.length > 0 || data.outgoing.length > 0) && (
        <section className="reward-glass rounded-[26px] p-4 sm:p-5">
          {data.incoming.length > 0 && (
            <>
              <h2 className="text-[18px] font-bold tracking-[-0.02em] text-foreground">Friend requests</h2>
              <ul className="mt-3 flex flex-col gap-2">
                {data.incoming.map((r) => (
                  <li key={r.userId} className="flex items-center gap-3 rounded-[18px] bg-overlay-hover px-3 py-2.5">
                    <RewardAvatar initials={initialsOf(r.name)} icon={null} frame={null} className="size-9 text-[13px]" />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-foreground">{r.name}</span>
                    <button type="button" disabled={busy !== null} onClick={() => void run(`acc-${r.userId}`, { action: "accept", userId: r.userId }, `You and ${r.name} are friends`)} className="glass-tint h-9 rounded-full px-4 text-[14px] font-semibold text-accent-foreground disabled:opacity-60">
                      Accept
                    </button>
                    <button type="button" disabled={busy !== null} onClick={() => void run(`dec-${r.userId}`, { action: "decline", userId: r.userId })} aria-label={`Decline ${r.name}`} className="hover-surface grid size-9 place-items-center rounded-full text-foreground-muted disabled:opacity-60">
                      <X className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {data.outgoing.length > 0 && (
            <div className={cn(data.incoming.length > 0 && "mt-4 border-t border-border pt-3")}>
              <p className="text-[13px] font-semibold text-foreground-muted">Waiting for them to accept</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {data.outgoing.map((r) => (
                  <li key={r.userId} className="flex items-center gap-1.5 rounded-full bg-overlay-hover py-1 pl-3 pr-1 text-[13px] font-semibold text-foreground">
                    {r.name}
                    <button type="button" disabled={busy !== null} onClick={() => void run(`can-${r.userId}`, { action: "remove", userId: r.userId })} aria-label={`Cancel request to ${r.name}`} className="hover-surface grid size-6 place-items-center rounded-full text-foreground-muted">
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {data.friends.length === 0 ? (
        <section className="reward-glass flex flex-col items-center gap-3 rounded-[26px] px-6 py-10 text-center">
          <div className="flex -space-x-5">
            <Pet id="pet-mochi" stage="grown" className="size-20" />
            <Pet id="pet-fox" stage="kid" className="size-16" />
          </div>
          <h2 className="text-[20px] font-bold tracking-[-0.02em] text-foreground">No friends here yet</h2>
          <p className="max-w-[40ch] text-[14px] leading-snug text-foreground-muted">Search for a classmate above, or send your invite link. Anyone who joins with it is your friend straight away.</p>
          <button type="button" onClick={goInvite} className="glass-tint mt-1 flex h-10 items-center gap-2 rounded-full px-5 text-[14px] font-semibold text-accent-foreground">
            <UserPlus className="size-4" /> Get your invite link
          </button>
        </section>
      ) : (
        <>
          <section>
            {/* Tiles are glass already; the heading gets its own backing. */}
            <h2 className="mb-3 px-1 text-[18px] font-semibold tracking-[-0.02em] text-foreground [text-shadow:0_1px_8px_var(--surface)]">Buddy streaks</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {data.friends.map((f, i) => (
                <motion.li key={f.userId} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: CALM_EASE, delay: Math.min(i, 8) * 0.03 }}>
                  <FriendTile f={f} busy={busy} unread={unreadFrom.get(f.userId) ?? 0} onMessage={() => setChatWith(f)} onOpen={() => setPerson(f.userId)} onGems={() => setGiftTo(f)} onNudge={(id, label) => void run(`ch-${f.userId}`, { action: "cheer", userId: f.userId, nudge: id }, `"${label}" sent to ${f.name}`)} onRemove={() => window.confirm(`Remove ${f.name} as a friend? Your buddy streak ends.`) && void run(`rm-${f.userId}`, { action: "remove", userId: f.userId })} />
                </motion.li>
              ))}
            </ul>
          </section>
          <WeekBoard data={data} />
        </>
      )}

      <p className="glass-note text-[13px] leading-snug text-foreground-muted">
        Friends see your first name and last initial, level, streak, this week&apos;s XP and your look. A buddy streak counts days you both finished something. Weekends, and school days either of you was all caught up on, never break it. Friends can message each other, send a nudge a day and up to {GEM_GIFT.perDay} gems a day. Messages are private between you two; Docket only sees a chat if someone reports it.
        {(chat.data?.blocked.length ?? 0) > 0 && <> <button type="button" onClick={() => setBlockedOpen(true)} className="font-semibold text-accent">Blocked ({chat.data!.blocked.length})</button></>}
      </p>
      <ChatSheet friend={chatWith} onClose={() => { setChatWith(null); void chat.mutate(); dropChatParam(); }} onProfile={setPerson} />
      <BlockedList open={blockedOpen} onClose={() => setBlockedOpen(false)} people={chat.data?.blocked ?? []} refresh={() => { void chat.mutate(); refresh(); }} />
      <PersonSheet userId={person} onClose={() => setPerson(null)} onMessage={setChatId} />
      <SendGems friend={giftTo} onClose={() => setGiftTo(null)} onSent={refresh} />
    </>
  );
}

function FriendTile({ f, busy, unread, onMessage, onOpen, onNudge, onGems, onRemove }: { f: FriendCard; busy: string | null; unread: number; onMessage: () => void; onOpen: () => void; onNudge: (id: string, label: string) => void; onGems: () => void; onRemove: () => void }) {
  const banner = f.look.banner && BANNERS[f.look.banner];
  const next = f.buddy.next;
  const toNext = next ? next.days - f.buddy.streak : 0;
  const both = f.buddy.you && f.buddy.them;
  return (
    <div className="reward-glass relative h-full overflow-hidden rounded-[24px]">
      <div className="relative flex items-center gap-3 px-4 pb-3 pt-4" style={banner ? { background: `linear-gradient(90deg, var(--surface) 0%, color-mix(in srgb, var(--surface) 72%, transparent) 45%, transparent 85%), ${banner}` } : undefined}>
        <button type="button" onClick={onOpen} aria-label={`Open ${f.name}'s profile`} className="shrink-0 rounded-full">
          <RewardAvatar initials={initialsOf(f.name)} icon={f.look.icon} frame={f.look.frame} avatar={f.look.avatar} className="size-11 text-[15px]" />
        </button>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className="block max-w-full truncate text-left text-[16px] font-bold text-foreground hover:underline hover:underline-offset-2"><span style={nameStyle(f.look.namestyle)}>{f.name}</span></button>
          <p className="flex items-center gap-2 text-[12px] font-semibold text-foreground-muted">
            <span>Level {f.level}</span>
            <span className="flex items-center gap-0.5"><FlameIcon className="size-3.5 text-orange-500" weight="bold" />{f.streak}</span>
            <span className="tabular-nums">{f.weekXp} XP this week</span>
          </p>
        </div>
        {f.look.pet && <Pet id={f.look.pet} stage="grown" mood={f.doneToday ? "happy" : "sleepy"} className="size-12 shrink-0" />}
      </div>

      {f.nudgedYou && (
        <p className="mx-4 mb-2 flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent">
          <Heart className="size-3.5 shrink-0" weight="bold" /> <span className="truncate">{f.name.split(" ")[0]} sent you &ldquo;{f.nudgedYou}&rdquo;</span>
        </p>
      )}
      <div className="flex items-center gap-4 border-t border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Flame state={f.buddy.streak > 0 ? "lit" : "out"} className="h-9 w-7" />
          <div>
            <p className="text-[24px] font-bold leading-none tabular-nums text-foreground">{f.buddy.streak}</p>
            <p className="text-[11px] font-semibold text-foreground-muted">buddy streak</p>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold">
            <TodayDot on={f.buddy.you} label="You" />
            <TodayDot on={f.buddy.them} label={f.name.split(" ")[0]} />
          </div>
          <p className="mt-1 truncate text-[12px] text-foreground-muted">
            {both ? "You both did something today" : f.buddy.you ? `Waiting on ${f.name.split(" ")[0]} today` : f.buddy.them ? "Your turn today" : "Neither of you yet today"}
          </p>
          {next && (
            <p className="mt-0.5 flex items-center gap-1 text-[12px] text-foreground-muted">
              {toNext} more day{toNext === 1 ? "" : "s"} to <Gem className="size-3" /><b className="tabular-nums text-foreground">{next.gems}</b> each
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 px-4 pb-4">
        <button type="button" onClick={onMessage} className="relative flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-accent-soft text-[13px] font-semibold text-accent">
          <MessageSquare className="size-4 shrink-0" /> <span className="truncate">Message</span>
          {unread > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-semibold text-accent-foreground">{unread}</span>}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild disabled={busy !== null || f.cheered}>
            <button type="button" className={cn("flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold disabled:opacity-60", f.cheered ? "bg-overlay-hover text-foreground-muted" : "bg-rose-500/10 text-rose-600 dark:text-rose-300")}>
              <Heart className="size-4 shrink-0" weight={f.cheered ? "bold" : "linear"} /> <span className="truncate">{f.cheered ? "Nudged today" : "Nudge"}</span>
              {!f.cheered && <ChevronDown className="size-3.5 shrink-0 opacity-70" />}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[200px]">
            <DropdownMenuLabel>Send {f.name.split(" ")[0]} a nudge</DropdownMenuLabel>
            {NUDGES.map((n) => (
              <DropdownMenuItem key={n.id} onSelect={() => onNudge(n.id, n.label)}>{n.label}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <button type="button" disabled={busy !== null} onClick={onGems} aria-label={`Send ${f.name} gems`} title="Send gems" className="grid size-9 shrink-0 place-items-center rounded-full bg-overlay-hover disabled:opacity-60">
          <Gem className="size-[18px]" />
        </button>
        <button type="button" onClick={onRemove} aria-label={`Remove ${f.name}`} title="Remove friend" className="hover-surface grid size-9 place-items-center rounded-full text-foreground-muted">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

function TodayDot({ on, label }: { on: boolean; label: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5", on ? "bg-success-soft text-success" : "bg-overlay-hover text-foreground-muted")}>
      {on ? <Check className="size-3" weight="bold" /> : <span className="size-1.5 rounded-full bg-current opacity-60" />}
      <span className="max-w-[9ch] truncate">{label}</span>
    </span>
  );
}

function WeekBoard({ data }: { data: FriendsOverview }) {
  const { data: me } = useMe();
  const rows = [...data.friends.map((f) => ({ id: f.userId, name: f.name, xp: f.weekXp, you: false, look: f.look })), { id: "me", name: "You", xp: data.me.weekXp, you: true, look: null }].sort((a, b) => b.xp - a.xp);
  const top = Math.max(1, ...rows.map((r) => r.xp));
  const initials = initialsOf(me?.user?.name ?? "?");
  return (
    <section className="reward-glass rounded-[26px] p-4 sm:p-5">
      <h2 className="text-[18px] font-bold tracking-[-0.02em] text-foreground">This week with friends</h2>
      <p className="text-[13px] text-foreground-muted">League XP since Monday. Just for fun, no prizes.</p>
      <ol className="mt-3 flex flex-col gap-1.5">
        {rows.map((r, i) => (
          <li key={r.id} className={cn("relative flex items-center gap-3 overflow-hidden rounded-[16px] px-3 py-2", r.you && "bg-accent-soft")}>
            <span className={cn("w-5 text-center text-[13px] font-bold tabular-nums", i < 3 ? "text-amber-700 dark:text-amber-300" : "text-foreground-muted")}>{i + 1}</span>
            <RewardAvatar initials={r.you ? initials : initialsOf(r.name)} icon={r.look?.icon ?? null} frame={r.look?.frame ?? null} avatar={r.look?.avatar} className="size-8 text-[12px]" />
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate text-[14px] font-semibold", r.you ? "text-accent" : "text-foreground")} style={r.look ? nameStyle(r.look.namestyle) : undefined}>{r.name}</span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                <motion.span className="block h-full origin-left rounded-full bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: r.xp / top }} transition={{ duration: 0.6, ease: CALM_EASE }} />
              </span>
            </span>
            <span className="w-14 text-right text-[14px] font-bold tabular-nums text-foreground">{r.xp}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

type Person = { userId: string; name: string };

function AddFriend({ onAdded, goInvite, known }: { onAdded: () => void; goInvite: () => void; known: string[] }) {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  // Someone opened your invite link while already signed in: offer to add them.
  const [code] = useState<string | null>(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("add")));
  const { data: lookup } = useSWR<{ name?: string }>(code ? `/api/referrals/lookup?code=${encodeURIComponent(code)}` : null, fetcher, { revalidateOnFocus: false });
  const codeName = lookup?.name ?? null;

  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 220);
    return () => clearTimeout(t);
  }, [q]);
  const searching = term.length >= 2;
  const { data: found } = useSWR<{ people: Person[] }>(searching ? `/api/rewards/people?q=${encodeURIComponent(term)}` : null, fetcher, { keepPreviousData: true, revalidateOnFocus: false });
  // People you already know (friends, or a request either way) stay out.
  const people = searching ? (found?.people ?? []).filter((p) => !known.includes(p.userId) || sent.includes(p.userId)) : [];

  async function add(body: Record<string, unknown>, key: string, name: string) {
    setBusy(key);
    try {
      const out = await act({ action: "request", ...body });
      toast.success(out.status === "friends" ? `You and ${name} are friends` : `Request sent to ${name}`);
      setSent((s) => [...s, key]);
      onAdded();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-[24px] bg-overlay-hover p-4">
      {code && (
        <div className="mb-3 flex items-center gap-3 rounded-[16px] bg-accent-soft px-3 py-2.5">
          <UserPlus className="size-5 shrink-0 text-accent" />
          <span className="min-w-0 flex-1 text-[14px] font-semibold text-foreground">Add {codeName ?? "this person"} as a friend?</span>
          <button type="button" disabled={busy !== null || sent.includes(code)} onClick={() => void add({ code }, code, codeName ?? "them")} className="glass-tint h-9 rounded-full px-4 text-[14px] font-semibold text-accent-foreground disabled:opacity-60">
            {sent.includes(code) ? "Sent" : "Add"}
          </button>
        </div>
      )}
      <p className="text-[13px] font-semibold text-foreground-muted">Add a friend</p>
      <label className="glass-field mt-2 flex min-h-11 items-center gap-2 rounded-full px-3.5">
        <Search className="size-4 shrink-0 text-foreground-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" aria-label="Search for a friend by name" autoComplete="off" spellCheck={false} className="min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-none placeholder:text-foreground-subtle sm:text-[14px]" />
      </label>
      {people.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1">
          {people.map((p) => (
            <li key={p.userId} className="flex items-center gap-3 rounded-[14px] px-2 py-1.5">
              <RewardAvatar initials={initialsOf(p.name)} icon={null} frame={null} className="size-8 text-[12px]" />
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">{p.name}</span>
              <button type="button" disabled={busy !== null || sent.includes(p.userId)} onClick={() => void add({ userId: p.userId }, p.userId, p.name)} className="flex h-8 items-center gap-1 rounded-full bg-accent-soft px-3 text-[13px] font-semibold text-accent disabled:opacity-60">
                {sent.includes(p.userId) ? <><Check className="size-3.5" weight="bold" /> Sent</> : <><UserPlus className="size-3.5" /> Add</>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.trim().length >= 2 && people.length === 0 && <p className="mt-2 px-1 text-[13px] text-foreground-muted">No one by that name yet.</p>}
      <button type="button" onClick={goInvite} className="mt-3 text-[13px] font-semibold text-accent">Not on Docket? Send them your invite link</button>
    </div>
  );
}

/** Send a friend some of your own gems: pick how many (1 up to what's left
 * today), then confirm who gets them. The server checks it all again. */
function SendGems({ friend, onClose, onSent }: { friend: FriendCard | null; onClose: () => void; onSent: () => void }) {
  const [amount, setAmount] = useState<number>(10);
  const [step, setStep] = useState<"pick" | "confirm">("pick");
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<FriendCard | null>(null);
  if (friend && friend !== last) {
    // A new sheet starts at the first step with an amount that fits.
    setLast(friend);
    setStep("pick");
    setAmount(Math.max(GEM_GIFT.min, Math.min(10, friend.gift.left)));
  }
  const f = friend ?? last;
  const left = f?.gift.left ?? 0;
  const today = f?.gift.today ?? 0;
  const n = Math.max(GEM_GIFT.min, Math.min(left, Math.floor(amount) || GEM_GIFT.min));
  const first = f?.name.split(" ")[0] ?? "";

  async function send() {
    if (!f) return;
    setBusy(true);
    try {
      await act({ action: "gems", userId: f.userId, amount: n });
      toast.success(`${first} got ${n} gem${n === 1 ? "" : "s"} from you`);
      onSent();
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
      setStep("pick");
      onSent();
    } finally {
      setBusy(false);
    }
  }

  const step1 = (v: number) => setAmount(Math.max(GEM_GIFT.min, Math.min(left, v)));
  return (
    <Dialog open={!!friend} onOpenChange={(o) => !o && onClose()}>
      <DialogContent phone="sheet" className="max-w-[400px]">
        {f?.gift.why ? (
          <>
            <DialogTitle>Send {first} gems</DialogTitle>
            <DialogDescription>{f.gift.why}.</DialogDescription>
            <p className="mt-5 rounded-[var(--r-md)] bg-[var(--lg-fill-platter)] px-4 py-3 text-[13px] leading-snug text-foreground-muted">Everyone can send up to {GEM_GIFT.perDay} gems a day, to all their friends together. It keeps gifts fair.</p>
            <DialogFooter className="mt-6">
              <button type="button" onClick={onClose} className="glass-control h-11 rounded-full px-6 text-[15px] font-semibold text-foreground">OK</button>
            </DialogFooter>
          </>
        ) : step === "pick" ? (
          <>
            <DialogTitle>Send {first} gems</DialogTitle>
            <DialogDescription>They come from your own gems. <span className="t-num">{today}</span> left to send today.</DialogDescription>
            <div className="mt-6 flex items-center justify-center gap-4">
              <button type="button" onClick={() => step1(n - 1)} disabled={n <= GEM_GIFT.min} aria-label="One less" className="glass-control grid size-11 place-items-center rounded-full text-foreground disabled:opacity-40"><Minus className="size-5" /></button>
              <label className="flex items-center gap-2">
                <Gem className="size-7" />
                <input
                  type="number"
                  inputMode="numeric"
                  min={GEM_GIFT.min}
                  max={left}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  onBlur={() => step1(n)}
                  aria-label="How many gems"
                  className="glass-field t-title1 t-num t-rounded h-14 w-[4.5ch] rounded-[var(--r-md)] text-center text-foreground outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </label>
              <button type="button" onClick={() => step1(n + 1)} disabled={n >= left} aria-label="One more" className="glass-control grid size-11 place-items-center rounded-full text-foreground disabled:opacity-40"><Plus className="size-5" /></button>
            </div>
            <div className="mt-4 flex justify-center gap-2">
              {GEM_GIFT.amounts.map((a) => (
                <button key={a} type="button" disabled={a > left} onClick={() => setAmount(a)} aria-pressed={n === a} className={cn("t-num h-9 min-w-12 rounded-full px-3 text-[14px] font-semibold transition-[background-color,box-shadow,scale] disabled:opacity-40", n === a ? "bg-accent-soft text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]" : "glass-control text-foreground")}>{a}</button>
              ))}
            </div>
            <DialogFooter className="mt-6">
              <button type="button" onClick={onClose} className="glass-control h-11 rounded-full px-5 text-[15px] font-semibold text-foreground">Cancel</button>
              <button type="button" disabled={left <= 0} onClick={() => setStep("confirm")} className="glass-tint flex h-11 items-center gap-2 rounded-full px-6 text-[15px] font-semibold text-accent-foreground disabled:opacity-60">Continue</button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogTitle>Send {n} gem{n === 1 ? "" : "s"} to {first}?</DialogTitle>
            <DialogDescription>Gifts can&apos;t be taken back. You&apos;ll have <span className="t-num">{Math.max(0, today - n)}</span> left to send today.</DialogDescription>
            <div className="mt-5 flex items-center gap-3 rounded-[var(--r-md)] bg-[var(--lg-fill-platter)] px-4 py-3">
              {f && <RewardAvatar initials={initialsOf(f.name)} icon={f.look.icon} frame={f.look.frame} avatar={f.look.avatar} className="size-11 text-[15px]" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-foreground">{f?.name}</span>
                <span className="block text-[13px] text-foreground-muted">Level {f?.level}</span>
              </span>
              <span className="t-title2 t-num t-rounded flex items-center gap-1.5 text-foreground"><Gem className="size-5" />{n}</span>
            </div>
            <DialogFooter className="mt-6">
              <button type="button" disabled={busy} onClick={() => setStep("pick")} className="glass-control h-11 rounded-full px-5 text-[15px] font-semibold text-foreground">Back</button>
              <button type="button" disabled={busy} onClick={() => void send()} className="glass-tint flex h-11 items-center gap-2 rounded-full px-6 text-[15px] font-semibold text-accent-foreground disabled:opacity-60">
                <Gem className="size-4" /> {busy ? "Sending" : `Send ${n}`}
              </button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
