"use client";
import { CALM_TRANSITION } from "@/lib/motion";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Megaphone, X } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { runCta } from "@/lib/cta";
import { toast } from "sonner";
import { ReviewCard } from "@/components/review-card";

export type BroadcastItem = { id: string; kind: "popup" | "banner" | "urgent" | "review"; title: string; body: string; ctaLabel: string | null; ctaUrl: string | null; dismissible: boolean };

function track(id: string, event: "seen" | "dismissed" | "clicked") {
  if (id.startsWith("preview")) return;
  void fetch("/api/broadcasts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, event }) }).catch(() => {});
}

/** The strip shown under the top bar: a calm glass banner, or a red urgent
 * one with a slow pulse. Exported so the admin composer can preview it. */
export function BannerStrip({ b, onClose, onCta }: { b: BroadcastItem; onClose?: () => void; onCta?: () => void }) {
  const urgent = b.kind === "urgent";
  return (
    <div
      className={cn(
        "relative flex items-center gap-3 overflow-hidden rounded-[18px] px-4 py-2.5 shadow-[var(--shadow-sm)]",
        urgent ? "broadcast-urgent text-white" : "glass border border-accent/25"
      )}
    >
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", urgent ? "bg-white/20" : "bg-accent-soft text-accent")}>
        {urgent ? <AlertTriangle className="size-4" /> : <Megaphone className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[14px] font-semibold", urgent ? "text-white" : "text-foreground")}>{b.title}</p>
        {b.body && <p className={cn("text-[13px] leading-snug", urgent ? "text-white/85" : "text-foreground-muted")}>{b.body}</p>}
      </div>
      {b.ctaLabel && b.ctaUrl && (
        <button onClick={onCta} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold", urgent ? "bg-white text-danger" : "bg-accent text-accent-foreground")}>
          {b.ctaLabel}
        </button>
      )}
      {b.dismissible && onClose && (
        <button onClick={onClose} aria-label="Dismiss" className={cn("shrink-0 rounded-full p-1", urgent ? "text-white/80 hover:bg-white/15" : "text-foreground-subtle hover:bg-overlay-hover")}>
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

/** The popup's content (also used by the admin preview). */
export function PopupCard({ b, onClose, onCta, Title = "h2" }: { b: BroadcastItem; onClose?: () => void; onCta?: () => void; Title?: "h2" | typeof DialogTitle }) {
  const T = Title as React.ElementType;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span className="broadcast-orb flex size-14 items-center justify-center rounded-full text-white">
        <Megaphone className="size-6" />
      </span>
      <T className="text-[20px] font-semibold tracking-tight text-foreground">{b.title}</T>
      {b.body && <p className="whitespace-pre-line break-words text-[14px] leading-relaxed text-foreground-muted">{b.body}</p>}
      <div className="mt-2 flex w-full flex-col gap-2">
        {b.ctaLabel && b.ctaUrl && (
          <button onClick={onCta} className="glass-tint h-11 rounded-full text-[14px] font-semibold text-accent-foreground">
            {b.ctaLabel}
          </button>
        )}
        <button onClick={onClose} className="h-10 rounded-full text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">
          {b.ctaLabel ? "Not now" : "Got it"}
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
  const popup = list.find((b) => b.kind === "popup" || b.kind === "review");
  const strips = list.filter((b) => b.kind === "banner" || b.kind === "urgent").sort((a, b) => (a.kind === "urgent" ? -1 : 0) - (b.kind === "urgent" ? -1 : 0));

  useEffect(() => {
    for (const b of list) {
      if (!seen.current.has(b.id)) {
        seen.current.add(b.id);
        track(b.id, "seen");
      }
    }
  }, [list]);

  function close(b: BroadcastItem) {
    setClosed((c) => new Set(c).add(b.id));
    track(b.id, "dismissed");
    void mutate();
  }
  async function review(b: BroadcastItem, stars: number, comment: string) {
    const res = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stars, comment, broadcastId: b.id }) }).catch(() => null);
    if (!res?.ok) {
      toast.error("Couldn't send that. Try again in a moment.");
      return false;
    }
    // No refetch here: the server now hides this request, and refetching
    // would close the window before the thank-you shows.
    return true;
  }
  function closeReview(b: BroadcastItem) {
    setClosed((c) => new Set(c).add(b.id));
    track(b.id, "dismissed");
  }
  function cta(b: BroadcastItem) {
    track(b.id, "clicked");
    if (b.kind === "popup") setClosed((c) => new Set(c).add(b.id));
    if (!b.ctaUrl) return;
    runCta(b.ctaUrl, (path) => router.push(path));
  }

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
      <Dialog open={!!popup} onOpenChange={(v) => !v && popup && (popup.kind === "review" ? closeReview(popup) : close(popup))}>
        <DialogContent className="max-w-sm">
          {popup?.kind === "review" ? (
            <ReviewCard key={popup.id} title={popup.title} body={popup.body} Title={DialogTitle} onSubmit={(s, c) => review(popup, s, c)} onClose={() => closeReview(popup)} />
          ) : (
            popup && <PopupCard b={popup} onClose={() => close(popup)} onCta={() => cta(popup)} Title={DialogTitle} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
