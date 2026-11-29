"use client";
import { useChristmas } from "@/lib/use-christmas";
import { CALM_TRANSITION } from "@/lib/motion";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { MomentStack, type Moment } from "@/components/rewards/moments";
import { LevelShield } from "@/components/rewards/art";
import { FLAME_SKINS, GLOW_LIGHTS, SHOP } from "@/lib/rewards/catalog";
import { tierFor } from "@/components/rewards/glow-light";
import { playRewardSound } from "@/lib/rewards/sounds";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useRewards } from "@/lib/use-rewards";
import { useLeague, useLeagueSync } from "@/lib/use-league";
import { levelTitle } from "@/lib/rewards/engine";
import { useRouter } from "next/navigation";
import { useLastDefined } from "@/lib/use-last-defined";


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
  const flareTimer = useRef<number | undefined>(undefined);
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const shownLevel = useLastDefined(levelUp);
  const [moments, setMoments] = useState<Moment[]>([]);
  const addMoment = (m: Moment) => setMoments((q) => (q.some((x) => x.id === m.id) ? q : [...q, m].slice(-4)));
  const dropMoment = useCallback((id: string) => setMoments((q) => q.filter((m) => m.id !== id)), []);
  const quietQuests = useRef<{ day: string; done: Set<string>; streak: number } | null>(null);

  // XP shows up quietly in the greeting card (it counts up, with a small
  // "+10" beside it); nothing pops over the page.
  const announce = (xp: number) => {
    window.dispatchEvent(new CustomEvent("docket:xp", { detail: { xp } }));
    // An equipped glow brightens for a moment when work earns XP.
    const root = document.documentElement;
    if (!root.hasAttribute("data-glow")) return;
    root.removeAttribute("data-glow-flare");
    void root.offsetWidth; // restart the flare if two land close together
    root.setAttribute("data-glow-flare", "");
    window.clearTimeout(flareTimer.current);
    flareTimer.current = window.setTimeout(() => root.removeAttribute("data-glow-flare"), 1600);
  };

  // What's equipped is applied once, on <html>, for the CSS and the art.
  const on = rewards.enabled;
  // Christmas mode: snowfall on check-off unless they wear their own effect.
  const christmas = useChristmas();
  const xmas = christmas.on;
  const effect = on ? (state?.equipped.effect ?? (xmas ? "fx-snowfall" : null)) : null;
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
    const light = glow ? GLOW_LIGHTS[glow] : null;
    if (glow && light) {
      root.setAttribute("data-glow", glow);
      root.setAttribute("data-glow-tier", tierFor(glow));
      light.forEach((c, i) => root.style.setProperty(`--gl-${i + 1}`, c));
    } else {
      root.removeAttribute("data-glow");
      root.removeAttribute("data-glow-tier");
      for (const i of [1, 2, 3]) root.style.removeProperty(`--gl-${i}`);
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
      announce(activity);
      if (!state.prefs.calm) playRewardSound(state.equipped.sound ?? (christmas.sound ? "sound-jingle" : null));
    }
    if (newBadges.length) {
      for (const b of newBadges.slice(0, 2)) setTimeout(() => addMoment({ id: `badge:${b.id}`, kind: "badge", title: b.name, sub: b.desc, xp: b.bonus, badgeId: b.id, bonus: b.bonus }), 0);
      void rewards.celebrate({ badges: newBadges.map((b) => b.id) });
    }
    if (progress.level > state.celebratedLevel && progress.level > 1) {
      const lvl = progress.level;
      setTimeout(() => setLevelUp(lvl), 350);
      void rewards.celebrate({ level: lvl });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress?.earned, state?.celebratedLevel]);

  // Quests finished and streak days: a small banner each, never a modal.
  useEffect(() => {
    if (!progress || !rewards.enabled) {
      quietQuests.current = null;
      return;
    }
    const done = new Set(progress.quests.filter((q) => q.done).map((q) => q.id));
    const before = quietQuests.current;
    quietQuests.current = { day: progress.today, done, streak: progress.streak };
    if (!before || before.day !== progress.today) return; // first reading or a new day
    const fresh = progress.quests.filter((q) => q.done && !before.done.has(q.id));
    const later = (fn: () => void) => setTimeout(fn, 0);
    if (done.size === 3 && before.done.size < 3) {
      later(() => addMoment({ id: `quests:${progress.today}`, kind: "quests", title: "All three quests", sub: "Nicely done today", xp: 30 }));
    } else {
      for (const q of fresh.slice(0, 1)) later(() => addMoment({ id: `quest:${progress.today}:${q.id}`, kind: "quest", title: q.title, sub: `${done.size} of 3 quests today`, xp: 10, done: done.size }));
    }
    if (progress.streak > before.streak && progress.streak >= 2) {
      later(() => addMoment({ id: `streak:${progress.today}:${progress.streak}`, kind: "streak", title: `${progress.streak} day streak`, sub: "Keep it going tomorrow", days: progress.streak }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress?.quests, progress?.streak, progress?.today, rewards.enabled]);

  const unlocks = useMemo(() => (shownLevel ? SHOP.filter((i) => i.minLevel === shownLevel).slice(0, 4) : []), [shownLevel]);
  const pieces = useMemo(
    () => Array.from({ length: 36 }, (_, i) => ({ x: `${(i * 97) % 100}%`, dx: `${((i * 53) % 120) - 60}px`, r: `${(i * 137) % 540}deg`, d: `${(i % 12) * 60}ms`, c: COLORS[i % COLORS.length] })),
    []
  );

  return (
    <>
      <MomentStack moments={moments} onDone={dropMoment} onOpen={() => router.push("/rewards")} />
      <Dialog open={levelUp !== null} onOpenChange={(v) => !v && setLevelUp(null)}>
        <DialogContent className="max-w-sm overflow-hidden text-center">
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            {pieces.map((p, i) => (
              <span key={i} className="confetti-piece" style={{ ["--x" as string]: p.x, ["--dx" as string]: p.dx, ["--r" as string]: p.r, ["--d" as string]: p.d, ["--c" as string]: p.c }} />
            ))}
          </div>
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-2 size-72 -translate-x-1/2 rounded-full opacity-60" style={{ background: "conic-gradient(from 0deg, transparent, rgba(99,102,241,0.35), transparent 25%, rgba(236,72,153,0.3), transparent 50%, rgba(245,158,11,0.3), transparent 75%)", animation: "frame-turn 9s linear infinite", maskImage: "radial-gradient(circle, #000 20%, transparent 70%)", WebkitMaskImage: "radial-gradient(circle, #000 20%, transparent 70%)" }} />
          <div className="relative flex flex-col items-center gap-2 pt-3">
            <motion.div initial={{ scale: 0.985, rotate: -2, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ ...CALM_TRANSITION, delay: 0.1 }}>
              <LevelShield level={shownLevel ?? 1} size={104} />
            </motion.div>
            <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="mt-2 text-[12px] font-semibold text-foreground-subtle">
              Level up
            </motion.p>
            <DialogTitle className="text-[30px]">{shownLevel ? levelTitle(shownLevel) : ""}</DialogTitle>
            <DialogDescription>You&apos;re level {shownLevel}. Nice work.</DialogDescription>
            {unlocks.length > 0 && (
              <ul className="mt-2 flex w-full flex-col gap-1.5 text-left">
                {unlocks.map((u, i) => (
                  <motion.li key={u.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.07 }} className="flex items-center justify-between rounded-[14px] bg-overlay-hover px-3.5 py-2 text-[14px]">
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
              <button onClick={() => setLevelUp(null)} className="h-10 rounded-full text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">
                Keep working
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
