"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { ArrowUp, Ban, Check, ChevronRight, Flag, Lock, MoreHorizontal, ShieldCheck } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { RewardAvatar } from "@/components/rewards/parts";
import { Flame } from "@/components/rewards/art";
import { nameStyle } from "@/components/rewards/item-art";
import { CHAT_MAX, REPORT_REASONS, checkMessage, type ReportReason } from "@/lib/chat-filter";
import { SPRING } from "@/lib/motion";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { ChatMessage, Thread } from "@/lib/chat";
import type { FriendCard } from "@/lib/friends";
import { initialsOf } from "@/components/app-shell/monogram";

/*
 * Friend chat: a calm, iMessage-like conversation with one friend. Friends
 * only, short messages, swears hidden and worse refused before they send,
 * and report or block one tap away in the menu.
 */

export type ChatThreads = { threads: Thread[]; unread: number; blocked: { userId: string; name: string }[] };
export const useChatThreads = () => useSWR<ChatThreads>("/api/chat", fetcher, { revalidateOnFocus: true, dedupingInterval: 15_000 });

type Convo = { messages: ChatMessage[]; canSend: boolean; why: string | null; name: string };

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const out = (await res.json().catch(() => ({}))) as { error?: string; message?: ChatMessage; masked?: boolean };
  if (!res.ok) throw new Error(out.error ?? "That didn't send");
  return out;
}

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(Date.now() - 86_400_000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  return same(d, today) ? `Today ${time(iso)}` : same(d, y) ? `Yesterday ${time(iso)}` : `${d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })} ${time(iso)}`;
}
/** A short "when" for the conversation list. */
export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (new Date(iso).toDateString() === new Date().toDateString()) return time(iso);
  if (s < 7 * 86400) return new Date(iso).toLocaleDateString([], { weekday: "short" });
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

export function ChatSheet({ friend, onClose, onProfile }: { friend: FriendCard | null; onClose: () => void; onProfile: (id: string) => void }) {
  const [last, setLast] = useState<FriendCard | null>(null);
  if (friend && friend !== last) setLast(friend);
  const f = friend ?? last;
  return (
    <Dialog open={!!friend} onOpenChange={(o) => !o && onClose()}>
      <DialogContent phone="full" showClose={false} className="flex h-[min(720px,86vh)] max-w-[460px] flex-col overflow-hidden p-0">
        {f && <Conversation key={f.userId} f={f} open={!!friend} onClose={onClose} onProfile={onProfile} />}
      </DialogContent>
    </Dialog>
  );
}

function Conversation({ f, open, onClose, onProfile }: { f: FriendCard; open: boolean; onClose: () => void; onProfile: (id: string) => void }) {
  const key = `/api/chat?with=${encodeURIComponent(f.userId)}`;
  // Polls only while this conversation is on screen (and SWR pauses it when
  // the tab is hidden), so an idle Docket never keeps the database awake.
  const { data, mutate, error } = useSWR<Convo>(open ? key : null, fetcher, { refreshInterval: 6000, revalidateOnFocus: true, dedupingInterval: 2000 });
  const { mutate: mutateAll } = useSWRConfig();
  const [view, setView] = useState<"chat" | "report" | "block">("chat");
  const [text, setText] = useState("");
  const [pending, setPending] = useState<ChatMessage[]>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [seen, setSeen] = useState<Set<string> | null>(null);
  const first = f.name.split(" ")[0];

  // Messages there when the chat opened don't animate in; new ones do.
  if (data && !seen) setSeen(new Set(data.messages.map((m) => m.id)));
  const messages = [...(data?.messages ?? []), ...pending.filter((p) => !data?.messages.some((m) => m.id === p.id))];

  // Reading a conversation clears its badge everywhere.
  const unreadOnOpen = useRef(true);
  useEffect(() => {
    if (!data || !unreadOnOpen.current) return;
    unreadOnOpen.current = false;
    void mutateAll("/api/chat");
    void mutateAll("/api/friends?count=1");
  }, [data, mutateAll]);

  // Stay pinned to the newest message.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, view]);

  // Grow the box with what's typed, up to five lines.
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [text]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    const local = checkMessage(body);
    if (!local.ok) {
      toast.error(local.reason);
      return;
    }
    const temp: ChatMessage = { id: `tmp-${Date.now()}`, mine: true, body: local.text, at: new Date().toISOString(), read: false, removed: false };
    setPending((p) => [...p, temp]);
    setText("");
    try {
      const out = await post({ action: "send", to: f.userId, body });
      if (out.masked) toast("Some words were hidden", { description: "Docket hides swears in messages." });
      await mutate((cur) => (cur && out.message ? { ...cur, messages: [...cur.messages, out.message] } : cur), { revalidate: false });
      setPending((p) => p.filter((m) => m.id !== temp.id));
      void mutateAll("/api/chat");
    } catch (e) {
      setPending((p) => p.filter((m) => m.id !== temp.id));
      setText(body);
      toast.error((e as Error).message);
    }
  }

  const lastMine = [...messages].reverse().find((m) => m.mine && !m.id.startsWith("tmp-"));
  return (
    <>
      {/* Header */}
      <header className="relative flex shrink-0 items-center gap-3 border-b border-[var(--lg-separator)] px-4 pb-3 pt-[max(12px,var(--sat))] sm:pt-3">
        <button type="button" onClick={() => onProfile(f.userId)} className="flex min-w-0 flex-1 items-center gap-3 rounded-full text-left" aria-label={`Open ${f.name}'s profile`}>
          <RewardAvatar initials={initialsOf(f.name)} icon={f.look.icon} frame={f.look.frame} avatar={f.look.avatar} className="size-10 text-[14px]" />
          <span className="min-w-0">
            <DialogTitle className="truncate text-[17px] font-semibold leading-tight tracking-[-0.02em]" style={nameStyle(f.look.namestyle)}>{f.name}</DialogTitle>
            <DialogDescription className="flex items-center gap-1 text-[12px] text-foreground-muted">
              {f.buddy.streak > 0 ? <><Flame className="h-3.5 w-2.5" /> {f.buddy.streak} day buddy streak</> : `Level ${f.level}`}
            </DialogDescription>
          </span>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="More" className="glass-control lg-hit grid size-9 place-items-center rounded-full text-foreground-muted">
              <MoreHorizontal className="size-[18px]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[200px]">
            <DropdownMenuItem onSelect={() => onProfile(f.userId)}>View profile</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setView("report")}><Flag className="size-4" /> Report {first}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setView("block")} className="text-danger"><Ban className="size-4" /> Block {first}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button type="button" onClick={onClose} className="glass-control h-9 rounded-full px-4 text-[14px] font-semibold text-foreground">Done</button>
      </header>

      {view === "report" ? (
        <ReportView f={f} onBack={() => setView("chat")} onDone={onClose} />
      ) : view === "block" ? (
        <BlockView f={f} onBack={() => setView("chat")} onDone={onClose} />
      ) : (
        <>
          {/* Messages */}
          <div ref={scroller} data-no-sheet-drag className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4">
            {error && !data ? (
              <p className="py-16 text-center text-[14px] text-foreground-muted">We couldn&apos;t open this chat.</p>
            ) : !data ? (
              <div className="flex flex-col gap-2 px-1">{[48, 64, 40].map((w, i) => <span key={i} className={cn("lg-skeleton h-9 rounded-[18px]", i % 2 ? "self-end" : "self-start")} style={{ width: `${w}%` }} />)}</div>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                <RewardAvatar initials={initialsOf(f.name)} icon={f.look.icon} frame={f.look.frame} avatar={f.look.avatar} className="size-20 text-[26px]" />
                <p className="t-title3">Say hi to {first}</p>
                <p className="max-w-[34ch] text-[13px] leading-snug text-foreground-muted">Only you two can see this chat. Keep it kind: swears are hidden, and you can report or block from the menu.</p>
                <div className="mt-1 flex flex-wrap justify-center gap-2">
                  {["Hey! 👋", "Want to study together?", "How's the homework going?"].map((s) => (
                    <button key={s} type="button" onClick={() => { setText(s); input.current?.focus(); }} className="glass-control rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-foreground">{s}</button>
                  ))}
                </div>
              </div>
            ) : (
              <ol className="flex flex-col">
                {messages.map((m, i) => {
                  const prev = messages[i - 1];
                  const next = messages[i + 1];
                  const gap = !prev || new Date(m.at).getTime() - new Date(prev.at).getTime() > 30 * 60_000;
                  const joinPrev = !gap && prev?.mine === m.mine;
                  const joinNext = !!next && next.mine === m.mine && new Date(next.at).getTime() - new Date(m.at).getTime() <= 30 * 60_000;
                  const fresh = !!seen && !seen.has(m.id);
                  const temp = m.id.startsWith("tmp-");
                  return (
                    <li key={m.id} className={cn("flex flex-col", m.mine ? "items-end" : "items-start", joinPrev ? "mt-0.5" : "mt-2")}>
                      {gap && <p className="mb-2 mt-2 w-full text-center text-[11px] font-semibold text-foreground-muted">{dayLabel(m.at)}</p>}
                      <motion.p
                        initial={fresh ? { opacity: 0, y: 8, scale: 0.96 } : false}
                        animate={{ opacity: temp ? 0.6 : 1, y: 0, scale: 1 }}
                        transition={SPRING.snappy}
                        title={time(m.at)}
                        style={{ transformOrigin: m.mine ? "100% 100%" : "0% 100%" }}
                        className={cn(
                          "max-w-[78%] whitespace-pre-wrap break-words px-3.5 py-2 text-[15px] leading-[1.35]",
                          m.removed ? "rounded-[18px] border border-dashed border-[var(--lg-hairline-strong)] italic text-foreground-muted" : m.mine ? "bg-accent text-accent-foreground" : "bg-[var(--lg-fill-platter)] text-foreground",
                          !m.removed && (m.mine ? cn("rounded-[20px]", joinPrev && "rounded-tr-[6px]", joinNext && "rounded-br-[6px]") : cn("rounded-[20px]", joinPrev && "rounded-tl-[6px]", joinNext && "rounded-bl-[6px]"))
                        )}
                      >
                        {m.removed ? "Removed by Docket" : m.body}
                      </motion.p>
                      {lastMine?.id === m.id && <span className="mt-1 px-1 text-[11px] font-medium text-foreground-muted">{m.read ? "Read" : "Delivered"}</span>}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* Composer */}
          <footer className="shrink-0 border-t border-[var(--lg-separator)] px-3 pb-[max(12px,var(--sab))] pt-2.5">
            {data && !data.canSend ? (
              <BlockedNote why={data.why} f={f} refresh={() => void mutate()} />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
                className="flex items-end gap-2"
              >
                <label className="glass-field flex min-h-10 min-w-0 flex-1 items-end rounded-[20px] px-3.5 py-2">
                  <textarea
                    ref={input}
                    value={text}
                    onChange={(e) => setText(e.target.value.slice(0, CHAT_MAX + 50))}
                    onKeyDown={(e) => {
                      const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !touch) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                    rows={1}
                    placeholder={`Message ${first}`}
                    aria-label={`Message ${first}`}
                    className="block max-h-[132px] min-w-0 flex-1 resize-none bg-transparent text-[16px] leading-[1.35] text-foreground outline-none placeholder:text-foreground-subtle sm:text-[15px]"
                  />
                  {text.length > CHAT_MAX - 80 && <span className={cn("ml-2 shrink-0 self-center text-[11px] tabular-nums", text.length > CHAT_MAX ? "text-danger" : "text-foreground-muted")}>{CHAT_MAX - text.length}</span>}
                </label>
                  <motion.button
                    type="submit"
                    aria-label="Send"
                    disabled={!text.trim() || text.length > CHAT_MAX}
                    animate={{ scale: text.trim() ? 1 : 0.9, opacity: text.trim() ? 1 : 0.5 }}
                    transition={SPRING.snappy}
                    className="glass-tint grid size-10 shrink-0 place-items-center rounded-full text-accent-foreground"
                  >
                    <ArrowUp className="size-[18px]" weight="bold" />
                  </motion.button>
              </form>
            )}
          </footer>
        </>
      )}
    </>
  );
}

function BlockedNote({ why, f, refresh }: { why: string | null; f: FriendCard; refresh: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-[var(--r-md)] bg-[var(--lg-fill-platter)] px-4 py-3 text-[13px] text-foreground-muted">
      <Lock className="size-4 shrink-0" />
      <span className="flex-1">{why ?? "You can't send messages here"}</span>
      {why === "You blocked them" && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await post({ action: "unblock", userId: f.userId });
              refresh();
            } catch (e) {
              toast.error((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
          className="font-semibold text-accent"
        >
          Unblock
        </button>
      )}
    </div>
  );
}

function ReportView({ f, onBack, onDone }: { f: FriendCard; onBack: () => void; onDone: () => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const { mutate } = useSWRConfig();
  const first = f.name.split(" ")[0];
  async function submit() {
    if (!reason) return;
    setBusy(true);
    try {
      await post({ action: "report", userId: f.userId, reason, note, block: alsoBlock });
      toast.success("Thanks for telling us", { description: alsoBlock ? `Docket will look at it. ${first} is blocked.` : "Docket will look at it." });
      void mutate("/api/friends");
      void mutate("/api/chat");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-5">
      <p className="t-title3">What&apos;s wrong?</p>
      <p className="mt-1 text-[13px] leading-snug text-foreground-muted">Docket will read this chat to check. {first} won&apos;t know you reported them.</p>
      <ul role="radiogroup" className="mt-4 flex flex-col overflow-hidden rounded-[var(--r-md)] bg-[var(--lg-fill-platter)]">
        {REPORT_REASONS.map((r, i) => (
          <li key={r.id}>
            <button type="button" role="radio" aria-checked={reason === r.id} onClick={() => setReason(r.id)} className={cn("flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] text-foreground hover:bg-overlay-hover", i > 0 && "border-t border-[var(--lg-separator)]")}>
              <span className="flex-1">{r.label}</span>
              {reason === r.id && <Check className="size-4 text-accent" weight="bold" />}
            </button>
          </li>
        ))}
      </ul>
      <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} rows={3} placeholder="Anything else we should know? (optional)" className="glass-field mt-3 resize-none rounded-[var(--r-md)] px-3.5 py-2.5 text-[16px] text-foreground outline-none placeholder:text-foreground-subtle sm:text-[14px]" />
      <label className="mt-3 flex items-center gap-2.5 text-[14px] text-foreground">
        <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} className="size-4 accent-[var(--accent)]" />
        Also block {first}
      </label>
      <p className="mt-4 flex items-start gap-2 text-[12px] leading-snug text-foreground-muted"><ShieldCheck className="mt-0.5 size-3.5 shrink-0" /> If you feel unsafe, tell a teacher, counselor or parent too. In an emergency, call 911.</p>
      <DialogFooter className="mt-auto pt-5">
        <button type="button" onClick={onBack} className="glass-control h-11 rounded-full px-5 text-[15px] font-semibold text-foreground">Back</button>
        <button type="button" disabled={!reason || busy} onClick={() => void submit()} className="glass-tint h-11 rounded-full px-6 text-[15px] font-semibold text-accent-foreground disabled:opacity-50">Send report</button>
      </DialogFooter>
    </div>
  );
}

function BlockView({ f, onBack, onDone }: { f: FriendCard; onBack: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const { mutate } = useSWRConfig();
  const first = f.name.split(" ")[0];
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center px-6 py-8 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-danger/10 text-danger"><Ban className="size-6" /></span>
      <p className="t-title3 mt-4">Block {first}?</p>
      <p className="mt-2 max-w-[34ch] text-[14px] leading-snug text-foreground-muted">You&apos;ll stop being friends, your buddy streak ends, and {first} can&apos;t message you or send you a friend request. They won&apos;t be told.</p>
      <DialogFooter className="mt-auto w-full pt-6">
        <button type="button" onClick={onBack} className="glass-control h-11 rounded-full px-5 text-[15px] font-semibold text-foreground">Cancel</button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await post({ action: "block", userId: f.userId });
              toast.success(`${first} is blocked`);
              void mutate("/api/friends");
              void mutate("/api/chat");
              onDone();
            } catch (e) {
              toast.error((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
          className="h-11 rounded-full bg-danger px-6 text-[15px] font-semibold text-white disabled:opacity-60"
        >
          Block
        </button>
      </DialogFooter>
    </div>
  );
}

/** Recent conversations, newest first, for the top of Friends. */
export function ChatList({ friends, threads, onOpen }: { friends: FriendCard[]; threads: Thread[]; onOpen: (f: FriendCard) => void }) {
  const byId = new Map(friends.map((f) => [f.userId, f]));
  const rows = threads.filter((t) => byId.has(t.userId)).slice(0, 5);
  if (!rows.length) return null;
  return (
    <section className="reward-glass rounded-[26px] p-2 sm:p-2.5">
      <h2 className="px-3 pb-1 pt-2 text-[18px] font-bold tracking-[-0.02em] text-foreground">Messages</h2>
      <ul className="flex flex-col">
        {rows.map((t) => {
          const f = byId.get(t.userId)!;
          return (
            <li key={t.userId}>
              <button type="button" onClick={() => onOpen(f)} className="flex w-full items-center gap-3 rounded-[var(--r-md)] px-3 py-2.5 text-left hover:bg-overlay-hover">
                <RewardAvatar initials={initialsOf(f.name)} icon={f.look.icon} frame={f.look.frame} avatar={f.look.avatar} className="size-11 text-[15px]" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className={cn("min-w-0 flex-1 truncate text-[15px] text-foreground", t.unread ? "font-bold" : "font-semibold")} style={nameStyle(f.look.namestyle)}>{f.name}</span>
                    <span className="shrink-0 text-[12px] tabular-nums text-foreground-muted">{ago(t.last.at)}</span>
                  </span>
                  <span className={cn("block truncate text-[13px]", t.unread ? "font-semibold text-foreground" : "text-foreground-muted")}>{t.last.removed ? "Removed by Docket" : `${t.last.mine ? "You: " : ""}${t.last.body}`}</span>
                </span>
                {t.unread > 0 ? <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">{t.unread}</span> : <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** People you blocked, with Unblock. */
export function BlockedList({ open, onClose, people, refresh }: { open: boolean; onClose: () => void; people: { userId: string; name: string }[]; refresh: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent phone="sheet" className="max-w-[400px]">
        <DialogTitle>Blocked</DialogTitle>
        <DialogDescription>They can&apos;t message you or send you a friend request.</DialogDescription>
        <ul className="mt-4 flex flex-col overflow-hidden rounded-[var(--r-md)] bg-[var(--lg-fill-platter)]">
          {people.length === 0 && <li className="px-4 py-3 text-[14px] text-foreground-muted">No one</li>}
          {people.map((p, i) => (
            <li key={p.userId} className={cn("flex items-center gap-3 px-4 py-2.5", i > 0 && "border-t border-[var(--lg-separator)]")}>
              <span className="flex-1 text-[15px] font-semibold text-foreground">{p.name}</span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await post({ action: "unblock", userId: p.userId });
                    toast.success(`${p.name} is unblocked`);
                    refresh();
                  } catch (e) {
                    toast.error((e as Error).message);
                  }
                }}
                className="glass-control h-8 rounded-full px-3.5 text-[13px] font-semibold text-foreground"
              >
                Unblock
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
