"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Check } from "@/components/icons";
import { GuideCrest, CREST_COLORS } from "@/components/rewards/guide-crest";
import { useMe } from "@/lib/hooks";
import { TIERS, perksFor, type GuideTier } from "@/lib/guide-tiers";
import { playFx } from "@/lib/rewards/fx";

const LINE: Record<GuideTier, string> = {
  rising: "You're off to a really strong start, so Docket wants to say thanks.",
  guide: "You've been here week after week. You're one of the regulars now.",
  og: "You're one of the 3 most dedicated people on Docket. Welcome to the OG wall.",
};

const EASE = [0.32, 0.72, 0, 1] as const;
const noop = () => () => {};

/** The first time someone sees a new Guide tier: a full-screen moment with
 * their crest, a burst in their tier's colours and what they now get. */
export function GuideCeremony() {
  const { data: me, mutate } = useMe();
  const router = useRouter();
  const reduce = useReducedMotion();
  const crestRef = useRef<HTMLDivElement>(null);
  const [closed, setClosed] = useState(false);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const tier = me?.user?.guideTier ?? null;
  const open = !!me?.user?.guideCelebrate && !!tier && !closed;

  useEffect(() => {
    if (!open || reduce) return;
    const t = setTimeout(() => {
      const r = crestRef.current?.getBoundingClientRect();
      if (r) playFx(tier === "og" ? "fx-og" : tier === "rising" ? "fx-rising" : "fx-guide", r.left + r.width / 2, r.top + r.height / 2);
    }, 520);
    return () => clearTimeout(t);
  }, [open, reduce, tier]);

  function finish(go?: boolean) {
    setClosed(true);
    void fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "celebrated" }) }).then(() => mutate());
    if (go) router.push("/rewards?tab=guide");
  }

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && tier && (
        <motion.div
          key="guide-ceremony"
          role="dialog"
          aria-modal="true"
          aria-label={`You're ${tier === "og" ? "an" : "a"} ${TIERS[tier].name}`}
          initial={{ "--lg-fade": 0 }}
          animate={{ "--lg-fade": 1 }}
          exit={{ "--lg-fade": 0 }}
          transition={{ duration: 0.28 }}
          className="lg-fade fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto px-4 pb-[calc(var(--sab)+1rem)] pt-[calc(var(--sat)+1rem)]"
          onKeyDown={(e) => e.key === "Escape" && finish()}
        >
          {/* The dim behind, as its own layer so it can fade without
              turning off the blur of the card. */}
          <span aria-hidden className="pointer-events-none fixed inset-0 bg-black/55 backdrop-blur-md" />
          {/* A slow ray of the tier's colour behind everything. */}
          <span
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 size-[44rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-50"
            style={{
              background: `conic-gradient(from 0deg, transparent, ${CREST_COLORS[tier].mid}66, transparent 22%, ${CREST_COLORS[tier].rim}55, transparent 48%, ${CREST_COLORS[tier].mid}55, transparent 74%)`,
              animation: reduce ? undefined : "frame-turn 18s linear infinite",
              maskImage: "radial-gradient(circle, #000 15%, transparent 65%)",
              WebkitMaskImage: "radial-gradient(circle, #000 15%, transparent 65%)",
            }}
          />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="glass relative w-full max-w-md rounded-[28px] p-6 text-center sm:p-8"
          >
            <motion.div
              ref={crestRef}
              className="mx-auto w-fit"
              initial={reduce ? false : { scale: 0.4, rotate: -12, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 16, delay: 0.25 }}
            >
              <GuideCrest tier={tier} size={112} />
            </motion.div>
            <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55, duration: 0.4, ease: EASE }} className="mt-5 text-[14px] font-semibold text-foreground-muted">
              You&apos;re {tier === "og" ? "an" : "a"}
            </motion.p>
            <motion.h2 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.62, duration: 0.45, ease: EASE }} className="text-[32px] font-semibold leading-tight tracking-tight text-foreground">
              {TIERS[tier].name}
            </motion.h2>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.72, duration: 0.4 }} className="mx-auto mt-2 max-w-[34ch] text-[15px] leading-snug text-foreground-muted">
              {LINE[tier]}
            </motion.p>
            <ul className="mt-5 flex flex-col gap-1.5 text-left">
              {perksFor(tier).map((p, i) => (
                <motion.li
                  key={p}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.85 + i * 0.06, duration: 0.35, ease: EASE }}
                  className="flex gap-2.5 rounded-[14px] bg-overlay-hover px-3.5 py-2 text-[14px] leading-snug text-foreground"
                >
                  <Check className="mt-0.5 size-4 shrink-0 text-success" weight="bold" />
                  {p}
                </motion.li>
              ))}
            </ul>
            <div className="mt-6 flex flex-col gap-2">
              <button autoFocus onClick={() => finish(true)} className="glass-tint h-12 rounded-full text-[15px] font-semibold text-accent-foreground">
                Open my Guide dashboard
              </button>
              <button onClick={() => finish()} className="h-10 rounded-full text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">
                Later
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
