"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, X } from "@/components/icons";
import { Crystal, Flame, Gem, LevelShield, Medal } from "@/components/rewards/art";
import { IconTile, RewardAvatar } from "@/components/rewards/parts";
import { markUpdatesSeen } from "@/lib/use-unseen-update";
import { openUi, useUiEvent } from "@/lib/ui-bus";
import { VERSION } from "@/lib/changelog";
import { cn } from "@/lib/utils";

const SEEN_KEY = "docket-v1-seen";
const SPRING = { type: "spring", stiffness: 380, damping: 30 } as const;
const stagger = (i: number) => ({ initial: { opacity: 0, y: 14, scale: 0.9 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { ...SPRING, delay: 0.12 + i * 0.09 } });

// ---------------------------------------------------------------- visuals
function XpVisual() {
  return (
    <div className="flex flex-col items-center gap-3">
      <motion.div initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}>
        <Gem className="size-24 drop-shadow-[0_12px_22px_rgba(99,102,241,0.5)]" />
      </motion.div>
      <div className="flex flex-wrap justify-center gap-2">
        {[["Assignment", "+10"], ["Turned in early", "+10"], ["Task", "+6"], ["Clear the day", "+15"]].map(([l, x], i) => (
          <motion.span key={l} {...stagger(i)} className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-[13px] font-semibold shadow-[inset_0_0_0_1px_var(--border)]">
            <span className="text-foreground-muted">{l}</span>
            <span className="inline-flex items-center gap-0.5 font-bold text-indigo-600 dark:text-indigo-300"><Gem className="size-3.5" />{x}</span>
          </motion.span>
        ))}
      </div>
    </div>
  );
}

function StreakVisual() {
  return (
    <div className="flex flex-col items-center gap-5">
      <Flame className="h-24 w-[72px]" />
      <div className="flex gap-2">
        {["M", "T", "W", "T", "F"].map((d, i) => (
          <motion.span key={i} {...stagger(i)} className="flex size-10 items-center justify-center rounded-full bg-gradient-to-b from-amber-400 to-orange-500 text-[12px] font-bold text-white shadow-[0_8px_14px_-8px_rgba(249,115,22,0.9)]">
            {d}
          </motion.span>
        ))}
        <motion.span {...stagger(5)} className="flex size-10 items-center justify-center rounded-full bg-sky-400/20"><Crystal className="size-5" /></motion.span>
      </div>
      <p className="text-[12.5px] text-foreground-subtle">Weekends are free. A freeze covers a missed weekday.</p>
    </div>
  );
}

function QuestVisual() {
  return (
    <div className="flex w-full max-w-xs flex-col gap-2.5">
      {["Finish 2 things", "Get ahead", "Do something due today"].map((q, i) => (
        <motion.div key={q} {...stagger(i)} className="flex items-center gap-3 rounded-[16px] bg-surface px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--border)]">
          <motion.span initial={{ scale: 0.5, backgroundColor: "var(--overlay-hover)" }} animate={{ scale: 1, backgroundColor: i < 2 ? "#10b981" : "var(--overlay-hover)" }} transition={{ delay: 0.5 + i * 0.25, type: "spring", stiffness: 400, damping: 18 }} className="flex size-8 items-center justify-center rounded-full text-white">
            {i < 2 ? <Check className="size-4" weight="bold" /> : <span className="text-[12px] font-bold text-foreground-subtle">3</span>}
          </motion.span>
          <span className="text-[14px] font-semibold text-foreground">{q}</span>
          <span className="ml-auto inline-flex items-center gap-0.5 text-[12px] font-bold text-foreground-muted"><Gem className="size-3.5" />+10</span>
        </motion.div>
      ))}
    </div>
  );
}

function BadgeVisual() {
  return (
    <div className="flex items-end gap-4">
      {[["streak-3", "bronze", 72], ["done-100", "gold", 104], ["level-10", "diamond", 72]].map(([id, tier, size], i) => (
        <motion.div key={id as string} {...stagger(i)}>
          <Medal id={id as string} tier={tier as "bronze"} earned size={size as number} />
        </motion.div>
      ))}
    </div>
  );
}

function ShopVisual() {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex gap-3">
        {["icon-flame", "icon-orbit", "icon-bloom"].map((id, i) => (
          <motion.span key={id} {...stagger(i)} className="block size-16"><IconTile id={id} /></motion.span>
        ))}
      </div>
      <div className="flex gap-3">
        {["frame-gold", "frame-aurora", "frame-prism"].map((f, i) => (
          <motion.span key={f} {...stagger(i + 3)}>
            <RewardAvatar initials="D" icon={null} frame={f} className="size-12" />
          </motion.span>
        ))}
      </div>
    </div>
  );
}

function FairVisual() {
  return (
    <div className="flex flex-col items-center gap-4">
      <LevelShield level={1} size={92} />
      <ul className="flex max-w-xs flex-col gap-1.5 text-left text-[13px] text-foreground-muted">
        {["Undo a check-off and its XP goes back", "Daily limits keep it fair", "Early bonuses need a real turn-in"].map((t, i) => (
          <motion.li key={t} {...stagger(i)} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" weight="bold" />
            {t}
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

const STEPS: { title: string; body: string; visual: ReactNode }[] = [
  { title: "Finish things, earn XP", body: "Every assignment and task you complete pays XP. Turn things in early and it pays more.", visual: <XpVisual /> },
  { title: "Build a streak", body: "Do at least one thing a day to keep your flame alive. Weekends never break it.", visual: <StreakVisual /> },
  { title: "Three quests a day", body: "Small daily goals with a bonus for finishing all three. They change every day.", visual: <QuestVisual /> },
  { title: "Collect badges", body: "24 badges to earn, from your first check-off to a 60 day streak. Each pays a little XP.", visual: <BadgeVisual /> },
  { title: "Spend XP on style", body: "Profile icons, avatar frames, check-off effects and cinematic themes. Spending never lowers your level.", visual: <ShopVisual /> },
  { title: "Fair for everyone", body: "XP counts what you really finish. There's no way to farm it, and that's what makes it worth having.", visual: <FairVisual /> },
];

// ---------------------------------------------------------------- the tour
export function RewardsTour() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);

  useUiEvent("rewards-tour", () => {
    setI(0);
    setDir(1);
    setOpen(true);
  });

  // Docket 1.0: say hello once, then offer the tutorial.
  useEffect(() => {
    if (pathname?.startsWith("/onboarding")) return;
    let seen = true;
    try {
      seen = localStorage.getItem(SEEN_KEY) === "1";
    } catch {}
    if (seen) return;
    const t = setTimeout(() => setWelcome(true), 1600);
    return () => clearTimeout(t);
  }, [pathname]);

  const closeWelcome = useCallback(() => {
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {}
    markUpdatesSeen();
    setWelcome(false);
  }, []);

  const go = useCallback((n: number) => {
    setDir(n > i ? 1 : -1);
    setI(Math.max(0, Math.min(STEPS.length - 1, n)));
  }, [i]);

  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
      else if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [open, i, go]);

  const last = i === STEPS.length - 1;
  const step = STEPS[i];

  return (
    <>
      {/* Welcome to Docket 1.0 */}
      <AnimatePresence>
        {welcome && (
          <motion.div key="welcome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="fixed inset-0 z-[160] flex items-center justify-center bg-black/45 p-4 backdrop-blur-md">
            <motion.div initial={{ opacity: 0, y: 24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97 }} transition={SPRING} className="relative w-full max-w-sm overflow-hidden rounded-[32px] bg-background p-7 text-center shadow-2xl">
              <div aria-hidden className="tour-aurora absolute inset-0" />
              <div className="relative flex flex-col items-center">
                <motion.div initial={{ scale: 0.5, rotate: -10, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 240, damping: 14, delay: 0.15 }}>
                  <LevelShield level={1} size={92} />
                </motion.div>
                <p className="mt-4 text-[12px] font-bold uppercase tracking-[0.16em] text-foreground-subtle">Version {VERSION}</p>
                <h2 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.04em] text-foreground">Welcome to Docket 1.0</h2>
                <p className="mt-2 text-[14.5px] leading-relaxed text-foreground-muted">Finishing your work now earns XP, streaks, badges and things you can unlock. Take a 1 minute look.</p>
                <button
                  onClick={() => {
                    closeWelcome();
                    setI(0);
                    setDir(1);
                    setOpen(true);
                  }}
                  className="glass-tint mt-6 h-12 w-full rounded-full text-[15px] font-semibold text-accent-foreground"
                >
                  Show me around
                </button>
                <button onClick={closeWelcome} className="mt-2 h-10 w-full rounded-full text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">
                  Maybe later
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The tutorial */}
      <AnimatePresence>
        {open && (
          <motion.div key="tour" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="fixed inset-0 z-[170] flex flex-col bg-background/92 backdrop-blur-xl" role="dialog" aria-label="Rewards tutorial">
            <div aria-hidden className="tour-aurora pointer-events-none absolute inset-0" />
            <div className="relative flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))]">
              <div className="flex gap-1.5">
                {STEPS.map((_, n) => (
                  <span key={n} className="h-1.5 w-8 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <motion.span className="block h-full rounded-full bg-accent" initial={false} animate={{ width: n <= i ? "100%" : "0%" }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} />
                  </span>
                ))}
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close" className="glass-control flex size-9 items-center justify-center rounded-full text-foreground-muted">
                <X className="size-4" />
              </button>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-hidden px-6">
              <AnimatePresence mode="wait" custom={dir} initial={false}>
                <motion.div
                  key={i}
                  custom={dir}
                  initial={{ opacity: 0, x: 40 * dir }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -40 * dir }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.15}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -60) go(i + 1);
                    else if (info.offset.x > 60) go(i - 1);
                  }}
                  className="flex w-full max-w-md flex-col items-center gap-8 text-center"
                >
                  <div className="flex min-h-[220px] items-center justify-center">{step.visual}</div>
                  <div>
                    <h2 className="text-[30px] font-semibold leading-tight tracking-[-0.04em] text-foreground">{step.title}</h2>
                    <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-foreground-muted">{step.body}</p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="relative flex items-center justify-between gap-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <button onClick={() => go(i - 1)} disabled={i === 0} className={cn("flex h-11 items-center gap-1 rounded-full px-4 text-[14px] font-semibold text-foreground-muted transition-opacity hover:bg-overlay-hover", i === 0 && "pointer-events-none opacity-0")}>
                <ChevronLeft className="size-4" /> Back
              </button>
              {last ? (
                <button
                  onClick={() => {
                    setOpen(false);
                    router.push("/rewards");
                  }}
                  className="glass-tint h-11 rounded-full px-6 text-[14.5px] font-semibold text-accent-foreground"
                >
                  Open Rewards
                </button>
              ) : (
                <button onClick={() => go(i + 1)} className="glass-tint flex h-11 items-center gap-1 rounded-full px-6 text-[14.5px] font-semibold text-accent-foreground">
                  Next <ChevronRight className="size-4" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** For buttons elsewhere (Settings). */
export const openRewardsTour = () => openUi("rewards-tour");
