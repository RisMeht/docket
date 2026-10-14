"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, Star } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useRewards } from "@/lib/use-rewards";
import { levelTitle } from "@/lib/rewards/engine";
import { useRouter } from "next/navigation";

type Chip = { id: number; xp: number; label: string; badge?: boolean };

const COLORS = ["#3b82f6", "#8b5cf6", "#f43f5e", "#f59e0b", "#22c55e", "#06b6d4"];

/**
 * Mounted once. Watches the derived XP total: when it goes up (something
 * was finished, by any path) it floats a "+N XP" chip; a new level opens
 * the level-up sheet; a new badge gets its own chip. What it has already
 * celebrated is stored, so undoing and redoing can't fire it twice.
 */
export function XpWatcher() {
  const rewards = useRewards();
  const router = useRouter();
  const { progress, state } = rewards;
  const prev = useRef<{ earned: number; at: number } | null>(null);
  const [chips, setChips] = useState<Chip[]>([]);
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const seq = useRef(0);

  const push = (chip: Omit<Chip, "id">) => {
    const id = ++seq.current;
    setChips((c) => [...c.slice(-2), { ...chip, id }]);
    setTimeout(() => setChips((c) => c.filter((x) => x.id !== id)), 2600);
  };

  // Keep the equipped check-off effect on <html> for the CSS.
  const effect = state?.equipped.effect ?? null;
  useEffect(() => {
    if (effect) document.documentElement.setAttribute("data-fx", effect);
    else document.documentElement.removeAttribute("data-fx");
  }, [effect]);

  useEffect(() => {
    if (!progress || !state) return;
    const earnedNow = progress.earned;
    const before = prev.current;
    prev.current = { earned: earnedNow, at: Date.now() };
    if (!before) return; // the first reading is the baseline, not a win
    const gained = earnedNow - before.earned;
    // Badge bonuses arrive with their own chip below.
    const newBadges = progress.badges.filter((b) => b.earned && !state.awarded.includes(b.id));
    const badgeXp = newBadges.reduce((n, b) => n + b.bonus, 0);
    const activity = gained - badgeXp;
    if (activity > 0) {
      const top = progress.events.find((e) => e.kind !== "badge" && e.kind !== "gift" && e.at > new Date(before.at - 60_000).toISOString());
      push({ xp: activity, label: top && top.xp < activity ? "Nice work" : (top?.label ?? "Nice work") });
    }
    if (newBadges.length) {
      for (const b of newBadges.slice(0, 2)) push({ xp: b.bonus, label: `Badge: ${b.name}`, badge: true });
      void rewards.celebrate({ badges: newBadges.map((b) => b.id) });
    }
    if (progress.level > state.celebratedLevel && progress.level > 1) {
      const lvl = progress.level;
      setTimeout(() => setLevelUp(lvl), 350);
      void rewards.celebrate({ level: lvl });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress?.earned, state?.celebratedLevel]);

  const pieces = useMemo(
    () => Array.from({ length: 36 }, (_, i) => ({ x: `${(i * 97) % 100}%`, dx: `${((i * 53) % 120) - 60}px`, r: `${(i * 137) % 540}deg`, d: `${(i % 12) * 60}ms`, c: COLORS[i % COLORS.length] })),
    []
  );

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 z-[120] flex flex-col items-center gap-2 bottom-[calc(var(--tabbar-clear)+84px)] md:bottom-24">
        <AnimatePresence initial={false}>
          {chips.map((c) => (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 18, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              className="xp-chip"
            >
              <span className="xp-chip-badge">{c.badge ? <Star className="size-3.5" weight="bold" /> : `+${c.xp}`}</span>
              <span className="max-w-[60vw] truncate">{c.badge ? c.label : `XP · ${c.label}`}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <Dialog open={levelUp !== null} onOpenChange={(v) => !v && setLevelUp(null)}>
        <DialogContent className="max-w-sm overflow-hidden text-center">
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            {pieces.map((p, i) => (
              <span key={i} className="confetti-piece" style={{ ["--x" as string]: p.x, ["--dx" as string]: p.dx, ["--r" as string]: p.r, ["--d" as string]: p.d, ["--c" as string]: p.c }} />
            ))}
          </div>
          <div className="relative flex flex-col items-center gap-3 pt-4">
            <span className="flex size-20 items-center justify-center rounded-full text-white shadow-lg" style={{ background: "linear-gradient(135deg, #3b82f6, #8b5cf6)" }}>
              <Sparkles className="size-9" weight="bold" />
            </span>
            <DialogTitle className="text-[26px]">Level {levelUp}</DialogTitle>
            <DialogDescription>
              You&apos;re a <b className="text-foreground">{levelUp ? levelTitle(levelUp) : ""}</b> now. Keep going.
            </DialogDescription>
            <div className="mt-2 flex w-full flex-col gap-2">
              <button
                onClick={() => {
                  setLevelUp(null);
                  router.push("/rewards");
                }}
                className="glass-tint h-11 rounded-full text-[14px] font-semibold text-accent-foreground"
              >
                See what you can unlock
              </button>
              <button onClick={() => setLevelUp(null)} className="h-10 rounded-full text-[13.5px] font-semibold text-foreground-muted hover:bg-overlay-hover">
                Keep working
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
