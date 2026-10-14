"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "@/components/icons";
import { Flame, Medal, tierFor } from "@/components/rewards/art";
import { cn } from "@/lib/utils";

/** A small moment worth noticing: a badge, a quest, a streak day. */
export type Moment =
  | { id: string; kind: "badge"; title: string; sub: string; xp: number; badgeId: string; bonus: number }
  | { id: string; kind: "quest"; title: string; sub: string; xp: number; done: number }
  | { id: string; kind: "quests"; title: string; sub: string; xp: number }
  | { id: string; kind: "streak"; title: string; sub: string; days: number };

const SHOW_MS = 4200;

function Art({ m }: { m: Moment }) {
  if (m.kind === "badge") return <Medal id={m.badgeId} tier={tierFor(m.bonus)} earned size={52} />;
  if (m.kind === "streak") return <Flame className="h-11 w-[34px]" />;
  return (
    <span className="relative grid size-[52px] place-items-center">
      <svg viewBox="0 0 52 52" className="absolute inset-0 -rotate-90">
        <circle cx="26" cy="26" r="22" fill="none" stroke="#10b981" strokeOpacity="0.2" strokeWidth="4" />
        <motion.circle
          cx="26"
          cy="26"
          r="22"
          fill="none"
          stroke="#10b981"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={138.2}
          initial={{ strokeDashoffset: 138.2 }}
          animate={{ strokeDashoffset: m.kind === "quest" ? 138.2 * (1 - m.done / 3) : 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        />
      </svg>
      <motion.span initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.25 }} className="grid size-8 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_6px_12px_-6px_rgba(16,185,129,0.9)]">
        <Check className="size-[18px]" weight="bold" />
      </motion.span>
    </span>
  );
}

const LABEL: Record<Moment["kind"], string> = { badge: "Badge earned", quest: "Quest complete", quests: "All quests done", streak: "Streak" };
const TINT: Record<Moment["kind"], string> = { badge: "text-amber-600 dark:text-amber-300", quest: "text-emerald-600 dark:text-emerald-400", quests: "text-emerald-600 dark:text-emerald-400", streak: "text-orange-600 dark:text-orange-300" };

/** One notification at a time, dropping in under the top bar like an iOS
 * banner: glass, compact, with a hairline timer. Tap to dismiss. */
export function MomentStack({ moments, onDone, onOpen }: { moments: Moment[]; onDone: (id: string) => void; onOpen: () => void }) {
  const current = moments[0];
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => onDone(current.id), SHOW_MS);
    return () => clearTimeout(t);
  }, [current, onDone]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.6rem)] z-[130] flex justify-center px-3">
      <AnimatePresence mode="wait">
        {current && (
          <motion.div
            key={current.id}
            role="status"
            initial={{ opacity: 0, y: -28, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            drag="y"
            dragConstraints={{ top: -40, bottom: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, i) => i.offset.y < -24 && onDone(current.id)}
            className="pointer-events-auto relative w-full max-w-[380px] overflow-hidden rounded-[26px] bg-[color-mix(in_srgb,var(--surface)_88%,transparent)] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),inset_0_0_0_0.5px_var(--border-strong),0_24px_48px_-20px_rgba(15,23,42,0.55),0_4px_10px_rgba(15,23,42,0.1)] backdrop-blur-2xl"
          >
            <button
              onClick={() => {
                onDone(current.id);
                if (current.kind !== "streak") onOpen();
              }}
              className="flex w-full items-center gap-3.5 px-3.5 py-3 text-left"
            >
              <Art m={current} />
              <span className="min-w-0 flex-1">
                <span className={cn("block text-[11px] font-bold uppercase tracking-[0.1em]", TINT[current.kind])}>{LABEL[current.kind]}</span>
                <span className="block truncate text-[16px] font-semibold leading-tight tracking-[-0.02em] text-foreground">{current.title}</span>
                <span className="block truncate text-[12.5px] text-foreground-muted">{current.sub}</span>
              </span>
              {"xp" in current && current.xp > 0 && <span className="shrink-0 rounded-full bg-indigo-500/12 px-2.5 py-1 text-[12.5px] font-bold tabular-nums text-indigo-600 dark:text-indigo-300">+{current.xp} XP</span>}
            </button>
            <button
              aria-label="Dismiss"
              onClick={() => onDone(current.id)}
              className="absolute right-2 top-2 grid size-5 place-items-center rounded-full text-foreground-subtle opacity-0 transition-opacity hover:bg-overlay-hover group-hover:opacity-100 focus-visible:opacity-100"
            >
              <X className="size-3" />
            </button>
            <motion.span aria-hidden className="absolute bottom-0 left-0 h-[2.5px] bg-gradient-to-r from-indigo-400 to-fuchsia-400 opacity-70" initial={{ width: "100%" }} animate={{ width: 0 }} transition={{ duration: SHOW_MS / 1000, ease: "linear" }} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
