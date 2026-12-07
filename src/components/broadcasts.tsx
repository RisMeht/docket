"use client";
import { usePromptTurn } from "@/lib/prompt-queue";
import { CALM_TRANSITION } from "@/lib/motion";

import { useEffect, useRef, useState } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowRight, Bell, BookOpen, CalendarDays, Crown, Flame, Gift, Heart, Info, Lightbulb, Megaphone, PartyPopper, Star, Wrench, X, Zap } from "@/components/icons";
import { TONE_COLOR, type Mark } from "@/lib/broadcast-tones";
import type { Design } from "@/lib/broadcast-design";
import { RichText, inline, plainText } from "@/lib/rich-text";
import { DateTime } from "luxon";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { runCta } from "@/lib/cta";
import { toast } from "sonner";
import { ReviewCard } from "@/components/review-card";

export type BroadcastKind = "popup" | "banner" | "urgent" | "review" | "invite" | "rate" | "note";
export type BroadcastItem = { id: string; kind: BroadcastKind; title: string; body: string; ctaLabel: string | null; ctaUrl: string | null; dismissible: boolean; endsAt?: string | Date | null; design?: Design | null; delivered?: boolean };

const MARK_ICON: Record<Mark, typeof Megaphone> = {
  megaphone: Megaphone,
  party: PartyPopper,
  gift: Gift,
  lightbulb: Lightbulb,
  wrench: Wrench,
  calendar: CalendarDays,
  star: Star,
  heart: Heart,
  bell: Bell,
  book: BookOpen,
  flame: Flame,
  info: Info,
  alert: AlertTriangle,
};
export function MarkIcon({ mark, className }: { mark: Mark; className?: string }) {
  const I = MARK_ICON[mark] ?? Megaphone;
  return <I className={className} weight="bold" />;
}
const toneOf = (b: BroadcastItem) => TONE_COLOR[b.design?.tone ?? "docket"];

function track(id: string, event: "seen" | "dismissed" | "clicked") {
  if (id.startsWith("preview")) return;
  void fetch("/api/broadcasts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, event }) }).catch(() => {});
}

const EASE = [0.32, 0.72, 0, 1] as const;

/** "Ends in 3 hours" for things that end today, else the day. */
function endsLabel(endsAt?: string | Date | null) {
  if (!endsAt) return null;
  const d = DateTime.fromJSDate(new Date(endsAt));
  if (!d.isValid) return null;
  return d.diffNow("hours").hours < 20 ? `Ends ${d.toRelative()}` : `Until ${d.toFormat("ccc, LLL d")}`;
}

/** The strip shown under the top bar: a calm glass banner tinted by its
 * tone, or a red urgent one with a slow pulse. Exported so the admin
 * composer can preview it. */
export function BannerStrip({ b, onClose, onCta }: { b: BroadcastItem; onClose?: () => void; onCta?: () => void }) {
  const urgent = b.kind === "urgent";
  const ends = urgent ? endsLabel(b.endsAt) : null;
  const c = toneOf(b);
  const mark = b.design?.mark ?? (urgent ? "alert" : "megaphone");
  return (
    <div
      className={cn("relative flex items-center gap-3 overflow-hidden rounded-[20px] py-2.5 pl-2.5 pr-2.5 shadow-[var(--lg-shadow-3)]", urgent ? "broadcast-urgent text-white" : "glass")}
      style={urgent ? undefined : ({ "--bc": c } as React.CSSProperties)}
    >
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-[13px]", urgent ? "bg-white/20" : "broadcast-mark")}>
        <MarkIcon mark={mark} className="size-[19px]" />
      </span>
      <div className="min-w-0 flex-1 py-0.5">
        {b.design?.eyebrow && <p className={cn("text-[11px] font-semibold", urgent ? "text-white/80" : "broadcast-ink")}>{b.design.eyebrow}</p>}
        <p className={cn("text-[14px] font-semibold leading-snug", urgent ? "text-white" : "text-foreground")}>{b.title}</p>
        {(b.body || ends) && (
          <p className={cn("line-clamp-2 text-[13px] leading-snug", urgent ? "text-white/85" : "text-foreground-muted")}>
            {inline(plainText(b.body).replace(/\n/g, " "))}
            {ends && <span className="ml-1 font-semibold">{b.body ? "· " : ""}{ends}</span>}
          </p>
        )}
      </div>
      {b.ctaLabel && b.ctaUrl && (
        <button onClick={onCta} className={cn("shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold transition-[opacity,scale] active:scale-[0.96]", urgent ? "bg-white text-danger" : "broadcast-cta")}>
          {b.ctaLabel}
        </button>
      )}
      {b.dismissible && onClose && (
        <button onClick={onClose} aria-label="Dismiss" className={cn("lg-hit grid size-8 shrink-0 place-items-center rounded-full", urgent ? "text-white/80 hover:bg-white/15" : "text-foreground-subtle hover:bg-overlay-hover")}>
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

/** The coloured top of a pop-up: a soft gradient with the big icon. */
function Hero({ tone, icon, ribbon }: { tone: "accent" | "invite"; icon: React.ReactNode; ribbon?: React.ReactNode }) {
  return (
    <div className={cn("broadcast-hero relative grid h-32 place-items-center overflow-hidden rounded-[22px]", tone === "invite" ? "broadcast-hero-invite" : "broadcast-hero-accent")}>
      <span aria-hidden className="broadcast-hero-rays absolute inset-0" />
      <motion.span initial={{ scale: 0.6, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.08 }} className="relative grid size-16 place-items-center rounded-[22px] bg-white/25 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] backdrop-blur-sm">
        {icon}
      </motion.span>
      {ribbon && <span className="absolute left-3 top-3">{ribbon}</span>}
    </div>
  );
}

/** The popup's content (also used by the admin preview). Two layouts: a
 * tinted picture with the mark on top, or a compact card that reads like a
 * note. The tone colours the mark, the eyebrow and the button. */
export function PopupCard({ b, onClose, onCta, Title = "h2" }: { b: BroadcastItem; onClose?: () => void; onCta?: () => void; Title?: "h2" | typeof DialogTitle }) {
  const T = Title as React.ElementType;
  if (b.kind === "invite") return <InviteCard b={b} onClose={onClose} onCta={onCta} Title={Title} />;
  const d = b.design;
  const simple = d?.layout === "simple";
  const style = { "--bc": toneOf(b) } as React.CSSProperties;
  const actions = (
    <div className={cn("flex w-full gap-2", simple ? "flex-row-reverse" : "flex-col")}>
      {b.ctaLabel && b.ctaUrl && (
        <button onClick={onCta} className={cn("broadcast-cta flex items-center justify-center gap-2 rounded-full font-semibold transition-[opacity,scale] active:scale-[0.97]", simple ? "h-10 flex-1 px-4 text-[14px]" : "h-12 text-[15px]")}>
          {b.ctaLabel} {!simple && <ArrowRight className="size-4" />}
        </button>
      )}
      <button onClick={onClose} className={cn("rounded-full font-semibold text-foreground-muted hover:bg-overlay-hover", simple ? "h-10 flex-1 bg-overlay-hover px-4 text-[14px]" : "h-10 text-[14px]")}>
        {b.ctaLabel ? "Not now" : "Got it"}
      </button>
    </div>
  );
  if (simple)
    return (
      <div className="flex flex-col gap-4" style={style}>
        <div className="flex items-start gap-3 pr-8">
          <span className="broadcast-mark grid size-11 shrink-0 place-items-center rounded-[14px]">
            <MarkIcon mark={d?.mark ?? "megaphone"} className="size-5" />
          </span>
          <div className="min-w-0 pt-0.5">
            {d?.eyebrow && <p className="broadcast-ink text-[12px] font-semibold">{d.eyebrow}</p>}
            <T className="text-[19px] font-semibold leading-tight tracking-[-0.01em] text-foreground">{b.title}</T>
          </div>
        </div>
        {b.body && <RichText text={b.body} className="text-[15px] leading-relaxed text-foreground-muted" />}
        {d?.signature && <p className="text-[13px] font-medium text-foreground-subtle">{d.signature}</p>}
        {actions}
      </div>
    );
  return (
    <div className="flex flex-col gap-4" style={style}>
      <div className="broadcast-hero-tone relative grid h-28 place-items-center overflow-hidden rounded-[22px]">
        <motion.span initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 22, delay: 0.06 }} className="broadcast-mark-solid grid size-16 place-items-center rounded-[22px]">
          <MarkIcon mark={d?.mark ?? "megaphone"} className="size-8" />
        </motion.span>
      </div>
      <div className="px-1 text-center">
        {d?.eyebrow && <p className="broadcast-ink mb-1 text-[13px] font-semibold">{d.eyebrow}</p>}
        <T className="text-[22px] font-semibold leading-tight tracking-[-0.015em] text-foreground">{b.title}</T>
        {b.body && <RichText text={b.body} center className="mt-2 text-[15px] leading-relaxed text-foreground-muted" />}
        {d?.signature && <p className="mt-3 text-[13px] font-medium text-foreground-subtle">{d.signature}</p>}
      </div>
      {actions}
    </div>
  );
}

/** How a notification reads in the bell and in the admin preview. */
export function NoteRow({ b }: { b: BroadcastItem }) {
  return (
    <div className="flex items-start gap-3 rounded-[16px] px-3 py-2.5" style={{ "--bc": toneOf(b) } as React.CSSProperties}>
      <span className="broadcast-mark mt-0.5 grid size-9 shrink-0 place-items-center rounded-full">
        <MarkIcon mark={b.design?.mark ?? "bell"} className="size-[17px]" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <p className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">{b.title}</p>
          <span className="shrink-0 text-[12px] text-foreground-subtle">now</span>
        </div>
        {b.body && <p className="line-clamp-3 whitespace-pre-line text-[13px] leading-snug text-foreground-muted">{plainText(b.body)}</p>}
      </div>
      <span className="mt-2 size-2 shrink-0 rounded-full bg-accent" />
    </div>
  );
}

type Board = { month: { name: string; n: number; you: boolean }[]; allTime: { name: string; n: number; you: boolean }[]; lastMonth: { month: string; winners: { name: string; n: number }[] } | null; campaign: { multiplier: number; endsAt: string } | null; gems: number; prizes: number[] };

/** An invite push: what you get, the live leaderboard, and a thank-you to
 * the people at the top of it. */
function InviteCard({ b, onClose, onCta, Title }: { b: BroadcastItem; onClose?: () => void; onCta?: () => void; Title: "h2" | typeof DialogTitle }) {
  const T = Title as React.ElementType;
  const { data } = useSWR<Board>("/api/referrals/board", fetcher, { revalidateOnFocus: false });
  const mult = data?.campaign?.multiplier ?? 1;
  const rows = data ? (data.month.length ? data.month : data.allTime) : [];
  const winners = data?.lastMonth?.winners ?? [];
  return (
    <div className="flex flex-col gap-4">
      <Hero
        tone="invite"
        icon={<Gift className="size-8" weight="bold" />}
        ribbon={mult > 1 ? <span className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-rose-600 shadow-sm"><Zap className="size-3.5" weight="bold" /> {mult}x gems</span> : undefined}
      />
      <div className="px-1 text-center">
        <T className="text-[22px] font-semibold leading-tight tracking-tight text-foreground">{b.title}</T>
        {b.body && <p className="mt-2 whitespace-pre-line break-words text-[15px] leading-relaxed text-foreground-muted">{b.body}</p>}
        {data?.campaign && <p className="mt-2 text-[13px] font-semibold text-rose-600 dark:text-rose-300">{mult}x gems on every invite · {endsLabel(data.campaign.endsAt)}</p>}
      </div>
      <div className="rounded-[20px] bg-overlay-hover p-3">
        <p className="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-semibold text-foreground">
          <Heart className="size-4 text-rose-500" weight="bold" />
          {data?.month.length ? "Thank you to this month's top inviters" : data?.allTime.length ? "Thank you to our top inviters" : "Be the first on the board"}
        </p>
        {!data ? (
          <div className="h-24 animate-pulse rounded-[14px] bg-overlay-hover" />
        ) : rows.length === 0 ? (
          <p className="px-1 pb-1 text-[13px] text-foreground-muted">Nobody&apos;s on the board yet. One friend puts you at the top, and the top 3 each month win {data.prizes.join(", ")} gems.</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {rows.slice(0, 5).map((r, i) => (
              <motion.li key={`${r.name}-${i}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: EASE, delay: 0.15 + i * 0.05 }} className={cn("flex items-center gap-2.5 rounded-[12px] px-2.5 py-1.5", r.you ? "bg-accent-soft" : "bg-surface/70")}>
                <span className="grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white" style={{ background: ["#f59e0b", "#94a3b8", "#c2763b"][i] ?? "var(--foreground-subtle)" }}>{i + 1}</span>
                <span className={cn("min-w-0 flex-1 truncate text-left text-[14px] font-semibold", r.you ? "text-accent" : "text-foreground")}>{r.name}{r.you ? " (you)" : ""}</span>
                <span className="text-[12px] font-semibold tabular-nums text-foreground-muted">{r.n} {r.n === 1 ? "friend" : "friends"}</span>
              </motion.li>
            ))}
          </ol>
        )}
        {winners.length > 0 && (
          <p className="mt-2 flex items-center gap-1.5 px-1 text-[12px] text-foreground-muted">
            <Crown className="size-3.5 text-amber-500" weight="bold" /> Last month: {winners.map((w) => w.name).join(", ")}
          </p>
        )}
      </div>
      <div className="flex w-full flex-col gap-2">
        <button onClick={onCta} className="flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(225,29,72,0.7)] transition-[opacity,scale] hover:opacity-95 active:scale-[0.98]" style={{ background: "linear-gradient(120deg, #e11d48, #f59e0b)" }}>
          {b.ctaLabel || "Invite friends"} <ArrowRight className="size-4" />
        </button>
        <button onClick={onClose} className="h-10 rounded-full text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">
          Not now
        </button>
      </div>
    </div>
  );
}

/** Mounted once in the app layout: shows whatever the admin is
 * broadcasting to this student, and reports seen / dismissed / clicked. */
export function Broadcasts() {
  const router = useRouter();
  const { data, mutate } = useSWR<{ broadcasts: BroadcastItem[] }>("/api/broadcasts", fetcher, { refreshInterval: 15 * 60_000, revalidateOnFocus: true });
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const seen = useRef(new Set<string>());
  const list = (data?.broadcasts ?? []).filter((b) => !closed.has(b.id));
  // The rating check-in goes first: it can't be skipped, so get it done.
  const popup = list.find((b) => b.kind === "rate") ?? list.find((b) => b.kind === "popup" || b.kind === "review" || b.kind === "invite");
  const popupTurn = usePromptTurn("broadcast", !!popup, "urgent");
  const strips = list.filter((b) => b.kind === "banner" || b.kind === "urgent").sort((a, b) => (a.kind === "urgent" ? -1 : 0) - (b.kind === "urgent" ? -1 : 0));


  function close(b: BroadcastItem) {
    setClosed((c) => new Set(c).add(b.id));
    track(b.id, "dismissed");
    void mutate();
  }
  async function review(b: BroadcastItem, stars: number, comment: string, wish?: string) {
    const res = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stars, comment, wish, broadcastId: b.id }) }).catch(() => null);
    if (!res?.ok) {
      const d = await res?.json().catch(() => null);
      toast.error(d?.error ?? "Couldn't send that. Try again in a moment.");
      return false;
    }
    // No refetch here: the server now hides this request, and refetching
    // would close the window before the thank-you shows.
    return true;
  }
  function closeReview(b: BroadcastItem) {
    setClosed((c) => new Set(c).add(b.id));
    // The check-in is closed by answering it; the answer already counts.
    if (b.kind !== "rate") track(b.id, "dismissed");
  }
  const [answered, setAnswered] = useState<Set<string>>(new Set());
  const locked = popup?.kind === "rate" && !answered.has(popup.id);
  function cta(b: BroadcastItem) {
    track(b.id, "clicked");
    if (b.kind === "popup" || b.kind === "invite" || b.kind === "note") setClosed((c) => new Set(c).add(b.id));
    const url = b.ctaUrl || (b.kind === "invite" ? "/rewards?tab=refer" : null);
    if (!url) return;
    runCta(url, (path) => router.push(path));
  }

  useEffect(() => {
    let delivered = false;
    for (const b of list) {
      if (seen.current.has(b.id)) continue;
      seen.current.add(b.id);
      if (b.kind === "note") {
        // Just landed in the bell: say so once, quietly, and refresh it.
        delivered = true;
        toast(b.title, {
          description: plainText(b.body).split("\n")[0]?.slice(0, 120) || undefined,
          action: b.ctaLabel && b.ctaUrl ? { label: b.ctaLabel, onClick: () => cta(b) } : undefined,
        });
      } else track(b.id, "seen");
    }
    if (delivered) void globalMutate("/api/notifications");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list]);

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.6rem)] z-[60] flex flex-col items-center gap-2 px-3 md:left-[17rem] md:right-4">
        <AnimatePresence initial={false}>
          {strips.map((b) => (
            <motion.div
              key={b.id}
              initial={{ y: -16, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -12, opacity: 0, scale: 0.98 }}
              transition={{ ...CALM_TRANSITION }}
              className="pointer-events-auto w-full max-w-[760px]"
            >
              <BannerStrip b={b} onClose={() => close(b)} onCta={() => cta(b)} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <Dialog open={popupTurn} onOpenChange={(v) => !v && popup && !locked && (popup.kind === "review" || popup.kind === "rate" ? closeReview(popup) : close(popup))}>
        <DialogContent
          className="max-w-[400px] p-4 sm:p-5"
          showClose={!locked}
          onEscapeKeyDown={(e) => locked && e.preventDefault()}
          onInteractOutside={(e) => locked && e.preventDefault()}
        >
          {popup?.kind === "review" || popup?.kind === "rate" ? (
            <ReviewCard
              key={popup.id}
              title={popup.title}
              body={popup.body}
              Title={DialogTitle}
              required={popup.kind === "rate"}
              onSubmit={async (s, c, w) => {
                const ok = await review(popup, s, c, w);
                if (ok) setAnswered((a) => new Set(a).add(popup.id));
                return ok;
              }}
              onClose={() => closeReview(popup)}
            />
          ) : (
            popup && <PopupCard b={popup} onClose={() => close(popup)} onCta={() => cta(popup)} Title={DialogTitle} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
