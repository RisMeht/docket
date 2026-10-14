"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Star } from "@/components/icons";
import { Gem, LevelShield } from "@/components/rewards/art";
import { FLAME_SKINS, GLOWS, SHOP } from "@/lib/rewards/catalog";
import { playRewardSound } from "@/lib/rewards/sounds";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useRewards } from "@/lib/use-rewards";
import { useLeague, useLeagueSync } from "@/lib/use-league";
import { levelTitle } from "@/lib/rewards/engine";
import { useRouter } from "next/navigation";

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 520);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <span className="tabular-nums">{n}</span>;
}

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
  const league = useLeague(rewards.enabled && !rewards.shared);
  useLeagueSync(progress?.earned, !!league.league?.joined, league.sync);
  const prev = useRef<{ earned: number; at: number } | null>(null);
  const [chips, setChips] = useState<Chip[]>([]);
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const seq = useRef(0);

  const push = (chip: Omit<Chip, "id">) => {
    const id = ++seq.current;
    setChips((c) => [...c.slice(-2), { ...chip, id }]);
    setTimeout(() => setChips((c) => c.filter((x) => x.id !== id)), 2600);
  };

  // What's equipped is applied once, on <html>, for the CSS and the art.
  const on = rewards.enabled;
  const effect = on ? (state?.equipped.effect ?? null) : null;
  const flame = on ? (state?.equipped.flame ?? null) : null;
  const glow = on ? (state?.equipped.glow ?? null) : null;
  const calm = on && !!state?.prefs.calm;
  useEffect(() => {
    const root = document.documentElement;
    if (effect) root.setAttribute("data-fx", effect);
    else root.removeAttribute("data-fx");
    const skin = flame ? FLAME_SKINS[flame] : null;
    for (const [k, v] of Object.entries({ "--fl-c": skin?.c, "--fl-b": skin?.b, "--fl-a": skin?.a, "--fl-end": skin?.end })) {
      if (v) root.style.setProperty(k, v);
      else root.style.removeProperty(k);
    }
    if (glow && GLOWS[glow]) {
      root.setAttribute("data-glow", glow);
      root.style.setProperty("--glow-bg", GLOWS[glow]);
    } else {
      root.removeAttribute("data-glow");
      root.style.removeProperty("--glow-bg");
    }
    if (calm) root.setAttribute("data-calm", "");
    else root.removeAttribute("data-calm");
  }, [effect, flame, glow, calm]);

  useEffect(() => {
    if (!progress || !state || !rewards.enabled) {
      prev.current = null;
      return;
    }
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
      if (!state.prefs.calm) playRewardSound(state.equipped.sound);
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

  const unlocks = useMemo(() => (levelUp ? SHOP.filter((i) => i.minLevel === levelUp).slice(0, 4) : []), [levelUp]);
  const pieces = useMemo(
    () => Array.from({ length: 36 }, (_, i) => ({ x: `${(i * 97) % 100}%`, dx: `${((i * 53) % 120) - 60}px`, r: `${(i * 137) % 540}deg`, d: `${(i % 12) * 60}ms`, c: COLORS[i % COLORS.length] })),
    []
  );

  return (
    <>
      {/* A glass toast that drops in under the top bar: gem pops, sparks fly,
          the number counts up. */}
      <div className="pointer-events-none fixed inset-x-0 z-[120] flex flex-col items-center gap-2 top-[calc(env(safe-area-inset-top)+4.9rem)]">
        <AnimatePresence initial={false}>
          {chips.map((c) => (
            <motion.div
              key={c.id}
              layout
              initial={{ opacity: 0, y: -22, scale: 0.86, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -10, scale: 0.94, filter: "blur(4px)" }}
              transition={{ type: "spring", stiffness: 460, damping: 32 }}
              className="xp-toast"
            >
              <span className="xp-toast-icon">
                <span aria-hidden className="xp-toast-ring" />
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i} aria-hidden className="xp-toast-spark" style={{ ["--a" as string]: `${i * 45}deg` }} />
                ))}
                {c.badge ? <Star className="relative size-[18px] text-amber-500" weight="bold" /> : <Gem className="xp-toast-gem relative size-[22px]" />}
              </span>
              <span className="min-w-0">
                <span className="xp-toast-amount">
                  {c.badge ? "New badge" : <>+<CountUp to={c.xp} /> XP</>}
                </span>
                <span className="xp-toast-label">{c.badge ? `${c.label.replace("Badge: ", "")} · +${c.xp} XP` : c.label}</span>
              </span>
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
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-2 size-72 -translate-x-1/2 rounded-full opacity-60" style={{ background: "conic-gradient(from 0deg, transparent, rgba(99,102,241,0.35), transparent 25%, rgba(236,72,153,0.3), transparent 50%, rgba(245,158,11,0.3), transparent 75%)", animation: "frame-turn 9s linear infinite", maskImage: "radial-gradient(circle, #000 20%, transparent 70%)", WebkitMaskImage: "radial-gradient(circle, #000 20%, transparent 70%)" }} />
          <div className="relative flex flex-col items-center gap-2 pt-3">
            <motion.div initial={{ scale: 0.4, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 15, delay: 0.1 }}>
              <LevelShield level={levelUp ?? 1} size={104} />
            </motion.div>
            <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="mt-2 text-[11.5px] font-bold uppercase tracking-[0.14em] text-foreground-subtle">
              Level up
            </motion.p>
            <DialogTitle className="text-[28px]">{levelUp ? levelTitle(levelUp) : ""}</DialogTitle>
            <DialogDescription>You&apos;re level {levelUp}. Nice work.</DialogDescription>
            {unlocks.length > 0 && (
              <ul className="mt-2 flex w-full flex-col gap-1.5 text-left">
                {unlocks.map((u, i) => (
                  <motion.li key={u.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.07 }} className="flex items-center justify-between rounded-[14px] bg-overlay-hover px-3.5 py-2 text-[13.5px]">
                    <span className="font-semibold text-foreground">{u.name}</span>
                    <span className="text-[12px] text-foreground-muted">now available</span>
                  </motion.li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex w-full flex-col gap-2">
              <button
                onClick={() => {
                  setLevelUp(null);
                  router.push("/rewards");
                }}
                className="glass-tint h-11 rounded-full text-[14px] font-semibold text-accent-foreground"
              >
                See the shop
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
