"use client";

import { useState } from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import useSWR from "swr";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Check, Crown, Heart, Lock, Megaphone, Send, Sparkles, Star, Users } from "@/components/icons";
import { GUIDE_TIERS, OG_SEATS, TIERS, perksFor, type GuideTier } from "@/lib/guide-tiers";
import { TIER_LOOK } from "@/components/rewards/guide-mark";
import { Gem } from "@/components/rewards/art";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import { useMe } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { fetcher } from "@/lib/types";

type Data = {
  since: string;
  tier: GuideTier;
  tierSince: string;
  canShout: boolean;
  canVote: boolean;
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
        <span className="flex size-9 items-center justify-center rounded-[12px] text-amber-700 dark:text-amber-300">{icon}</span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold tracking-tight text-foreground">{title}</h2>
          {hint && <p className="text-[13px] text-foreground-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** The three tiers side by side, with what each one gets. */
function TierLadder({ current }: { current: GuideTier | null }) {
  return (
    <ol className="grid gap-3 md:grid-cols-3">
      {GUIDE_TIERS.map((t) => {
        const look = TIER_LOOK[t];
        const mine = current === t;
        return (
          <li key={t} className={cn("glass relative flex flex-col rounded-[var(--radius-xl)] p-5", mine && "ring-2 ring-accent/50")}>
            <div className="flex items-center gap-3">
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-[13px] text-white", look.dot)}>
                <look.Icon className="size-5" weight="bold" />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
                  {TIERS[t].name}
                  {mine && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">You</span>}
                </p>
                <p className="text-[13px] leading-snug text-foreground-muted">{TIERS[t].who}</p>
              </div>
            </div>
            <ul className="mt-4 flex flex-col gap-1.5">
              {perksFor(t).map((p) => (
                <li key={p} className="flex gap-2 text-[13px] leading-snug text-foreground">
                  {current && GUIDE_TIERS.indexOf(current) >= GUIDE_TIERS.indexOf(t) ? <Check className="mt-0.5 size-3.5 shrink-0 text-success" weight="bold" /> : <Lock className="mt-0.5 size-3.5 shrink-0 text-foreground-subtle" />}
                  {p}
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

/** Rishaan and the OG Guides. Everyone can see who holds the 3 seats. */
function OgWall() {
  const { data } = useSWR<{ founder: string; og: string[] }>("/api/guide/wall", fetcher, { revalidateOnFocus: false });
  const look = TIER_LOOK.og;
  const seats = Array.from({ length: OG_SEATS }, (_, i) => data?.og[i] ?? null);
  return (
    <section className="glass relative rounded-[var(--radius-xl)] p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span className={cn("flex size-9 items-center justify-center rounded-[12px]", look.text)}>
          <Crown className="size-4" weight="bold" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold tracking-tight text-foreground">The OGs</h2>
          <p className="text-[13px] text-foreground-muted">{OG_SEATS} seats, next to the person who made Docket</p>
        </div>
      </div>
      <ul className="grid gap-2 sm:grid-cols-4">
        <li className="flex items-center gap-2.5 rounded-[14px] bg-overlay-hover px-3 py-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-[13px] font-semibold text-background">{(data?.founder ?? "R").slice(0, 1)}</span>
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-semibold text-foreground">{data?.founder ?? "Rishaan"}</span>
            <span className="block text-[12px] text-foreground-muted">Made Docket</span>
          </span>
        </li>
        {seats.map((name, i) => (
          <li key={i} className={cn("flex items-center gap-2.5 rounded-[14px] px-3 py-2.5", name ? "bg-overlay-hover" : "border border-dashed border-border")}>
            <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold", name ? cn(look.dot, "text-white") : "text-foreground-subtle")}>
              {name ? name.slice(0, 1) : <Crown className="size-4" />}
            </span>
            <span className="min-w-0">
              <span className={cn("block truncate text-[14px] font-semibold", name ? "text-foreground" : "text-foreground-subtle")}>{name ?? "Open seat"}</span>
              <span className="block text-[12px] text-foreground-muted">{name ? "OG Guide" : "Picked by Docket"}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NotAGuide({ embedded }: { embedded: boolean }) {
  return (
    <div className={embedded ? "w-full" : "mx-auto w-full max-w-[1080px] px-4 pb-12 pt-6 md:px-8 md:pt-8"}>
      <PageHeading level={embedded ? 2 : 1} eyebrow="Docket Guides" title="The regulars" subtitle="There's no application. Use Docket, keep your streak and send ideas. Guides are picked by Docket." />
      <div className="mt-4 flex flex-col gap-4">
        <TierLadder current={null} />
        <OgWall />
      </div>
    </div>
  );
}

/** The Guide dashboard: a weekly stipend, kudos to give, a league shout, the
 * Guide Council vote, the Guide shelf and a direct line for ideas. */
export function GuideHub({ embedded = false }: { embedded?: boolean }) {
  const { data: me } = useMe();
  const isGuide = !!me?.user?.isGuide;
  const { data, error, mutate } = useSWR<Data>(isGuide ? "/api/guide" : null, fetcher, { revalidateOnFocus: false });
  const [msg, setMsg] = useState(0);
  const [shout, setShout] = useState<string | null>(null);
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (me && !isGuide) return <NotAGuide embedded={embedded} />;
  if (error && !data) return <div className={embedded ? "" : "px-4 py-6"}><LoadError title="Docket Guides" retry={mutate} embedded={embedded} /></div>;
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
      <PageHeading
        level={embedded ? 2 : 1}
        eyebrow={TIERS[data.tier].name}
        title={`Thanks for being here, ${me?.user?.name?.split(" ")[0] ?? "friend"}.`}
        subtitle={`${TIERS[data.tier].name} since ${DateTime.fromISO(data.tierSince).toFormat("LLLL d, yyyy")}`}
        actions={<div className="flex flex-wrap gap-5 text-[13px] text-foreground-muted"><span><b className="text-foreground">{data.kudos.total}</b> kudos given</span><span><b className="text-foreground">{data.ideas}</b> ideas sent</span></div>}
      />

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card title="Weekly stipend" icon={<Sparkles className="size-4" />} hint="A thank-you, every Monday">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2 text-[30px] font-semibold tabular-nums text-foreground">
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

        <Card title="Guide Council" icon={<Users className="size-4" />} hint={data.canVote && data.poll ? `${data.poll.voters} Guides voted` : "Vote on what Docket builds next"}>
          {!data.canVote ? (
            <Locked>Council votes unlock when you become a Docket Guide.</Locked>
          ) : !data.poll ? (
            <p className="text-[14px] text-foreground-muted">No vote right now. You&apos;ll get one when there&apos;s a decision to make.</p>
          ) : (
            <div>
              <p className="text-[15px] font-semibold text-foreground">{data.poll.question}</p>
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
                        className={cn("relative w-full overflow-hidden rounded-[14px] px-3.5 py-2.5 text-left text-[14px] font-medium transition-colors", mine ? "bg-accent-soft text-accent ring-1 ring-accent/40" : "bg-overlay-hover text-foreground hover:bg-overlay-hover-strong")}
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

        <Card title="Kudos" icon={<Heart className="size-4" />} hint={`Give ${data.kudos.per} a week, +${data.kudos.gems} gems ${data.kudos.per === 1 ? "" : "each "}to people in your league`} className="lg:col-span-2">
          <div className="mb-3 flex items-center gap-1.5">
            {Array.from({ length: data.kudos.per }, (_, i) => (
              <span key={i} className={cn("size-3 rounded-full", i < data.kudos.left ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]" : "bg-overlay-hover-strong")} />
            ))}
            <span className="ml-1 text-[13px] font-semibold text-foreground-muted">{data.kudos.left} left this week</span>
          </div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {data.kudos.messages.map((m, i) => (
              <button key={i} onClick={() => setMsg(i)} className={cn("rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors", msg === i ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
                {m}
              </button>
            ))}
          </div>
          {data.kudos.group.length === 0 ? (
            <p className="text-[14px] text-foreground-muted">You&apos;re not in a league group yet. Open Rewards, then League.</p>
          ) : (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {data.kudos.group.slice(0, 40).map((m) => {
                const sent = data.kudos.given.includes(m.userId);
                return (
                  <li key={m.userId} className="flex items-center gap-3 rounded-[14px] bg-overlay-hover px-3 py-2">
                    <span className="flex size-8 items-center justify-center rounded-full bg-surface text-[12px] font-semibold text-foreground-muted">{m.name.slice(0, 1)}</span>
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{m.name}</span>
                    <button
                      disabled={sent || data.kudos.left === 0 || busy === m.userId}
                      onClick={() => void run(m.userId, { action: "kudos", to: m.userId, message: msg }, `Kudos sent to ${m.name}`)}
                      className={cn("h-8 rounded-full px-3 text-[13px] font-semibold", sent ? "bg-success-soft text-success" : "bg-foreground text-background transition-[opacity,scale] hover:opacity-90 active:scale-[0.97] disabled:bg-overlay-hover-strong disabled:text-foreground-muted")}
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
          {!data.canShout ? (
            <Locked>League shouts unlock when you become a Docket Guide.</Locked>
          ) : (
          <>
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
              <button onClick={() => { setShout(""); void run("shout", { action: "shout", text: "" }, "Shout removed"); }} className="ml-auto rounded-full px-3 py-1.5 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover">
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
          <p className="mt-2 text-[12px] text-foreground-subtle">Friendly only. No links, handles or numbers. Docket can take a shout down.</p>
          </>
          )}
        </Card>

        <Card title="Direct line" icon={<Send className="size-4" />} hint="Ideas and bugs from Guides are read first">
          <textarea value={idea} onChange={(e) => setIdea(e.target.value)} rows={3} maxLength={2000} placeholder="What would make Docket better?" className="glass-field w-full resize-none rounded-[14px] px-3.5 py-2.5 text-[14px] outline-none placeholder:text-foreground-subtle" />
          <div className="mt-2 flex justify-end">
            <button disabled={!idea.trim() || busy === "idea"} onClick={() => void sendIdea()} className="glass-tint h-9 rounded-full px-4 text-[13px] font-semibold text-accent-foreground disabled:opacity-50">
              Send idea
            </button>
          </div>
        </Card>

        <Card title="Guide shelf" icon={<Sparkles className="size-4" />} hint={data.tier === "rising" ? "Your title is free. The rest unlocks at Docket Guide." : "Exclusive items, free for you"} className="lg:col-span-2">
          <div className="flex flex-wrap items-center gap-3">
            <p className="min-w-0 flex-1 text-[14px] text-foreground-muted">{SHELF[data.tier]}</p>
            <Link href="/rewards?tab=shop" className="glass-tint flex h-10 items-center gap-2 rounded-full px-5 text-[14px] font-semibold text-accent-foreground">
              <Star className="size-4" weight="bold" /> Open the shelf
            </Link>
          </div>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 text-[18px] font-semibold tracking-tight text-foreground">Guide tiers</h2>
      <div className="flex flex-col gap-4">
        <TierLadder current={data.tier} />
        <OgWall />
      </div>
    </div>
  );
}

const SHELF: Record<GuideTier, string> = {
  rising: "The Rising Guide title is yours. The gold halo, Guide flame, Guide star and the rest of the shelf unlock when you become a Docket Guide.",
  guide: "A gold halo frame, the Guide flame, a Guide star icon, a Guide burst, a fanfare sound, the Guide light glow and the Docket Guide title. Nobody else can get them.",
  og: "The whole Guide shelf, plus the OG title, the Royal frame and the Cosmic flame. Only 3 people have these.",
};

function Locked({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-[14px] bg-overlay-hover px-3.5 py-3 text-[14px] text-foreground-muted">
      <Lock className="mt-0.5 size-4 shrink-0 text-foreground-subtle" />
      {children}
    </p>
  );
}
