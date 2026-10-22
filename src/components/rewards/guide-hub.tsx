"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Check, Heart, Lock, Megaphone, Send, Sparkles, Star, Users } from "@/components/icons";
import { Gem } from "@/components/rewards/art";
import { PageHeading } from "@/components/page-heading";
import { useMe } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { fetcher } from "@/lib/types";

type Data = {
  since: string;
  week: string;
  stipend: { claimed: boolean; amount: number };
  kudos: { left: number; per: number; gems: number; given: string[]; total: number; messages: string[]; group: { userId: string; name: string }[] };
  shout: string | null;
  ideas: number;
  poll: { id: string; question: string; options: string[]; open: boolean; myVote: number | null; tally: number[] | null; voters: number } | null;
};

async function act(body: unknown) {
  const res = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error ?? "That didn't work");
  return out;
}

function Card({ title, icon, hint, children, className }: { title: string; icon: React.ReactNode; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("glass relative overflow-hidden rounded-[var(--radius-xl)] p-5", className)}>
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-[12px] bg-amber-400/15 text-amber-600 dark:text-amber-300">{icon}</span>
        <div className="min-w-0">
          <h2 className="text-[15.5px] font-semibold tracking-tight text-foreground">{title}</h2>
          {hint && <p className="text-[12.5px] text-foreground-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

const PERKS = [
  "A gold star on your avatar and a Guide tag",
  "A gem stipend every week",
  "Kudos: give 3 classmates a boost each week",
  "A shout on your league's board",
  "A vote on what Docket builds next",
  "The Guide shelf: exclusive items, free",
  "A direct line for ideas and bugs, read first",
];

function NotAGuide() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-12 pt-6 md:px-8 md:pt-8">
      <PageHeading eyebrow="Docket Guides" title="The regulars" subtitle="Guides are students picked by Docket for being here day after day." />
      <section className="glass mt-4 rounded-[var(--radius-xl)] p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-[15px] bg-gradient-to-b from-amber-300 to-amber-500 text-white shadow-[0_10px_22px_-10px_rgba(245,158,11,0.9)]">
            <Star className="size-6" weight="bold" />
          </span>
          <p className="text-[14px] leading-snug text-foreground-muted">There&apos;s no application. Use Docket, keep your streak, and send ideas. Guides are picked from the most loyal students.</p>
        </div>
        <ul className="mt-5 grid gap-2 sm:grid-cols-2">
          {PERKS.map((p) => (
            <li key={p} className="flex items-start gap-2 rounded-[14px] bg-overlay-hover px-3 py-2.5 text-[13.5px] text-foreground">
              <Lock className="mt-0.5 size-3.5 shrink-0 text-foreground-subtle" />
              {p}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** The Guide dashboard: a weekly stipend, kudos to give, a league shout, the
 * Guide Council vote, the Guide shelf and a direct line for ideas. */
export function GuideHub({ embedded = false }: { embedded?: boolean }) {
  const { data: me } = useMe();
  const isGuide = !!me?.user?.isGuide;
  const { data, mutate } = useSWR<Data>(isGuide ? "/api/guide" : null, fetcher, { revalidateOnFocus: false });
  const [msg, setMsg] = useState(0);
  const [shout, setShout] = useState<string | null>(null);
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (me && !isGuide) return <NotAGuide />;
  if (!data) return <div className="mx-auto mt-8 h-72 w-full max-w-5xl animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />;

  const shoutText = shout ?? data.shout ?? "";
  async function run(key: string, body: unknown, ok: string) {
    setBusy(key);
    try {
      await act(body);
      toast.success(ok);
      await mutate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work");
    } finally {
      setBusy(null);
    }
  }
  async function sendIdea() {
    if (!idea.trim()) return;
    setBusy("idea");
    try {
      const res = await fetch("/api/bug-reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: idea.trim(), pageUrl: "/guide", kind: "idea" }) });
      if (!res.ok) throw new Error();
      toast.success("Sent straight to the top");
      setIdea("");
      await mutate();
    } catch {
      toast.error("Couldn't send that");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={embedded ? "w-full" : "mx-auto w-full max-w-5xl px-4 pb-12 pt-6 md:px-8 md:pt-8"}>
      <header className="relative overflow-hidden rounded-[var(--radius-xl)] p-6 text-white shadow-[0_24px_60px_-30px_rgba(180,83,9,0.9)] sm:p-8" style={{ background: "radial-gradient(120% 140% at 0% 0%, #fde68a 0%, #f59e0b 38%, #b45309 75%, #78350f 100%)" }}>
        <motion.span aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-56 rounded-full bg-white/25 blur-2xl" animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.9, 0.6] }} transition={{ duration: 6, repeat: Infinity }} />
        <div className="relative flex flex-wrap items-center gap-5">
          <motion.span initial={{ scale: 0.5, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className="flex size-16 items-center justify-center rounded-[20px] bg-white/25 shadow-inner backdrop-blur">
            <Star className="size-8" weight="bold" />
          </motion.span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-white/80">Docket Guide</p>
            <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.03em] sm:text-[36px]">Hey {me?.user?.name?.split(" ")[0]}, thanks for being here.</h1>
            <p className="mt-1 text-[13.5px] text-white/85">Guide since {DateTime.fromISO(data.since).toFormat("LLLL d, yyyy")}</p>
          </div>
          <div className="flex gap-2">
            {[
              [data.kudos.total, "kudos given"],
              [data.ideas, "ideas sent"],
            ].map(([n, l]) => (
              <div key={l as string} className="rounded-[16px] bg-white/20 px-4 py-2.5 text-center backdrop-blur">
                <p className="text-[22px] font-bold leading-none tabular-nums">{n}</p>
                <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-white/80">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card title="Weekly stipend" icon={<Sparkles className="size-4" />} hint="A thank-you, every Monday">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2 text-[30px] font-bold tabular-nums text-foreground">
              <Gem className="size-8" /> {data.stipend.amount}
            </span>
            <button
              disabled={data.stipend.claimed || busy === "stipend"}
              onClick={() => void run("stipend", { action: "stipend" }, `+${data.stipend.amount} gems`)}
              className={cn("ml-auto h-11 rounded-full px-6 text-[14px] font-semibold", data.stipend.claimed ? "bg-success-soft text-success" : "glass-tint text-accent-foreground")}
            >
              {data.stipend.claimed ? (
                <span className="flex items-center gap-1.5">
                  <Check className="size-4" weight="bold" /> Claimed this week
                </span>
              ) : (
                "Claim"
              )}
            </button>
          </div>
        </Card>

        <Card title="Guide Council" icon={<Users className="size-4" />} hint={data.poll ? `${data.poll.voters} Guides voted` : "Vote on what Docket builds next"}>
          {!data.poll ? (
            <p className="text-[13.5px] text-foreground-muted">No vote right now. You&apos;ll get one when there&apos;s a decision to make.</p>
          ) : (
            <div>
              <p className="text-[14.5px] font-semibold text-foreground">{data.poll.question}</p>
              <ul className="mt-3 flex flex-col gap-2">
                {data.poll.options.map((o, i) => {
                  const total = data.poll!.tally?.reduce((a, b) => a + b, 0) ?? 0;
                  const n = data.poll!.tally?.[i] ?? 0;
                  const mine = data.poll!.myVote === i;
                  return (
                    <li key={i}>
                      <button
                        disabled={!data.poll!.open || busy === "vote"}
                        onClick={() => void run("vote", { action: "vote", option: i }, "Vote saved")}
                        className={cn("relative w-full overflow-hidden rounded-[14px] px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-colors", mine ? "bg-accent-soft text-accent ring-1 ring-accent/40" : "bg-overlay-hover text-foreground hover:bg-overlay-hover-strong")}
                      >
                        {data.poll!.tally && <span className="absolute inset-y-0 left-0 bg-accent/10" style={{ width: `${total ? (n / total) * 100 : 0}%` }} />}
                        <span className="relative flex items-center gap-2">
                          {mine && <Check className="size-4" weight="bold" />}
                          <span className="flex-1">{o}</span>
                          {data.poll!.tally && <span className="tabular-nums text-foreground-muted">{n}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {!data.poll.open && <p className="mt-2 text-[12px] text-foreground-subtle">Voting is closed.</p>}
            </div>
          )}
        </Card>

        <Card title="Kudos" icon={<Heart className="size-4" />} hint={`Give ${data.kudos.per} a week, +${data.kudos.gems} gems each, to people in your league`} className="lg:col-span-2">
          <div className="mb-3 flex items-center gap-1.5">
            {Array.from({ length: data.kudos.per }, (_, i) => (
              <span key={i} className={cn("size-3 rounded-full", i < data.kudos.left ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]" : "bg-overlay-hover-strong")} />
            ))}
            <span className="ml-1 text-[12.5px] font-semibold text-foreground-muted">{data.kudos.left} left this week</span>
          </div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {data.kudos.messages.map((m, i) => (
              <button key={i} onClick={() => setMsg(i)} className={cn("rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors", msg === i ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
                {m}
              </button>
            ))}
          </div>
          {data.kudos.group.length === 0 ? (
            <p className="text-[13.5px] text-foreground-muted">You&apos;re not in a league group yet. Open Rewards, then League.</p>
          ) : (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {data.kudos.group.slice(0, 40).map((m) => {
                const sent = data.kudos.given.includes(m.userId);
                return (
                  <li key={m.userId} className="flex items-center gap-3 rounded-[14px] bg-overlay-hover px-3 py-2">
                    <span className="flex size-8 items-center justify-center rounded-full bg-surface text-[12px] font-bold text-foreground-muted">{m.name.slice(0, 1)}</span>
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-foreground">{m.name}</span>
                    <button
                      disabled={sent || data.kudos.left === 0 || busy === m.userId}
                      onClick={() => void run(m.userId, { action: "kudos", to: m.userId, message: msg }, `Kudos sent to ${m.name}`)}
                      className={cn("h-8 rounded-full px-3 text-[12.5px] font-semibold", sent ? "bg-success-soft text-success" : "bg-amber-400/20 text-amber-700 hover:brightness-95 disabled:opacity-50 dark:text-amber-300")}
                    >
                      {sent ? "Sent" : "Give"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="League shout" icon={<Megaphone className="size-4" />} hint="One line on your league's board this week">
          <textarea
            value={shoutText}
            onChange={(e) => setShout(e.target.value.slice(0, 90))}
            rows={2}
            placeholder="Midterms this week. You've got this!"
            className="glass-field w-full resize-none rounded-[14px] px-3.5 py-2.5 text-[14px] outline-none placeholder:text-foreground-subtle"
          />
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[12px] tabular-nums text-foreground-subtle">{shoutText.length}/90</span>
            {data.shout && (
              <button onClick={() => { setShout(""); void run("shout", { action: "shout", text: "" }, "Shout removed"); }} className="ml-auto rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-foreground-muted hover:bg-overlay-hover">
                Remove
              </button>
            )}
            <button
              disabled={!shoutText.trim() || busy === "shout"}
              onClick={() => void run("shout", { action: "shout", text: shoutText }, "Your shout is up")}
              className={cn("glass-tint h-9 rounded-full px-4 text-[13px] font-semibold text-accent-foreground disabled:opacity-50", !data.shout && "ml-auto")}
            >
              Post
            </button>
          </div>
          <p className="mt-2 text-[11.5px] text-foreground-subtle">Friendly only. No links, handles or numbers. Docket can take a shout down.</p>
        </Card>

        <Card title="Direct line" icon={<Send className="size-4" />} hint="Ideas and bugs from Guides are read first">
          <textarea value={idea} onChange={(e) => setIdea(e.target.value)} rows={3} maxLength={2000} placeholder="What would make Docket better?" className="glass-field w-full resize-none rounded-[14px] px-3.5 py-2.5 text-[14px] outline-none placeholder:text-foreground-subtle" />
          <div className="mt-2 flex justify-end">
            <button disabled={!idea.trim() || busy === "idea"} onClick={() => void sendIdea()} className="glass-tint h-9 rounded-full px-4 text-[13px] font-semibold text-accent-foreground disabled:opacity-50">
              Send idea
            </button>
          </div>
        </Card>

        <Card title="Guide shelf" icon={<Sparkles className="size-4" />} hint="Exclusive items, free for you" className="lg:col-span-2">
          <div className="flex flex-wrap items-center gap-3">
            <p className="min-w-0 flex-1 text-[13.5px] text-foreground-muted">A gold halo frame, the Guide flame, a Guide star icon, a Guide burst, a fanfare sound, the Guide light glow and the Docket Guide title. Nobody else can get them.</p>
            <Link href="/rewards?tab=shop" className="glass-tint flex h-10 items-center gap-2 rounded-full px-5 text-[13.5px] font-semibold text-accent-foreground">
              <Star className="size-4" weight="bold" /> Open the shelf
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
