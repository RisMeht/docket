"use client";
import { CALM_TRANSITION, MOTION, CALM_EASE } from "@/lib/motion";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, X } from "@/components/icons";
import { Crystal, Flame, Gem, LevelShield, Medal } from "@/components/rewards/art";
import { IconTile, RewardAvatar } from "@/components/rewards/parts";
import { openUi, useUiEvent } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";

const SPRING = { ...CALM_TRANSITION } as const;
const stagger = (i: number) => ({ initial: { opacity: 0, y: 14, scale: 0.985 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { ...SPRING, delay: 0.12 + i * 0.09 } });

// ---------------------------------------------------------------- visuals
function XpVisual() {
  return (
    <div className="flex flex-col items-center gap-3">
      <motion.div initial={{ scale: 0.985, rotate: -2 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...CALM_TRANSITION }}>
        <Gem className="size-24 drop-" />
      </motion.div>
      <div className="flex flex-wrap justify-center gap-2">
        {[["A class, each week", "+49"], ["Three days early", "+40%"], ["Task", "+6"], ["Clear the day", "+10"]].map(([l, x], i) => (
          <motion.span key={l} {...stagger(i)} className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-[13px] font-semibold shadow-[inset_0_0_0_1px_var(--border)]">
            <span className="text-foreground-muted">{l}</span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-accent"><Gem className="size-3.5" />{x}</span>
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
          <motion.span key={i} {...stagger(i)} className="flex size-10 items-center justify-center rounded-full bg-orange-500 text-[12px] font-semibold text-white">
            {d}
          </motion.span>
        ))}
        <motion.span {...stagger(5)} className="flex size-10 items-center justify-center rounded-full bg-sky-400/20"><Crystal className="size-5" /></motion.span>
      </div>
      <p className="text-[13px] text-foreground-subtle">Weekends are free. A freeze covers a missed weekday.</p>
    </div>
  );
}

function QuestVisual() {
  return (
    <div className="flex w-full max-w-xs flex-col gap-2.5">
      {["Finish 2 things", "Get ahead", "Do something due today"].map((q, i) => (
        <motion.div key={q} {...stagger(i)} className="flex items-center gap-3 rounded-[16px] bg-surface px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--border)]">
          <motion.span initial={{ scale: 0.985, backgroundColor: "var(--overlay-hover)" }} animate={{ scale: 1, backgroundColor: i < 2 ? "#10b981" : "var(--overlay-hover)" }} transition={{ ...CALM_TRANSITION, delay: 0.5 + i * 0.25 }} className="flex size-8 items-center justify-center rounded-full text-white">
            {i < 2 ? <Check className="size-4" weight="bold" /> : <span className="text-[12px] font-semibold text-foreground-subtle">3</span>}
          </motion.span>
          <span className="text-[14px] font-semibold text-foreground">{q}</span>
          <span className="ml-auto inline-flex items-center gap-0.5 text-[12px] font-semibold text-foreground-muted"><Gem className="size-3.5" />+10</span>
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
        {["Every class is worth about the same each week", "One big day pays the same as five small ones", "Undo a check-off and its XP goes back"].map((t, i) => (
          <motion.li key={t} {...stagger(i)} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-success" weight="bold" />
            {t}
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

const STEPS: { title: string; body: string; visual: ReactNode }[] = [
  { title: "Finish things, earn XP", body: "Every assignment and task you complete pays XP. Turn things in early and it pays more.", visual: <XpVisual /> },
  { title: "Build a streak", body: "Finish something each school day to keep your flame alive. Weekends, and days you're all caught up, never break it.", visual: <StreakVisual /> },
  { title: "Three quests a day", body: "Small daily goals with a bonus for finishing all three. They change every day.", visual: <QuestVisual /> },
  { title: "Collect awards", body: "Awards for things like your first check-off or a long streak. Each one pays gems. Find them under Progress.", visual: <BadgeVisual /> },
  { title: "Spend gems on your look", body: "Finishing work also earns gems. Spend them in the Shop on your icon, banner, background and more. Spending never lowers your level.", visual: <ShopVisual /> },
  { title: "Fair for everyone", body: "XP counts what you really finish, not how many pieces your teachers split it into. There's no way to farm it, and that's what makes it worth having.", visual: <FairVisual /> },
];

// ---------------------------------------------------------------- the tour
export function RewardsTour({ startOpen = false }: { startOpen?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);

  useUiEvent("rewards-tour", () => {
    setI(0);
    setDir(1);
    setOpen(true);
  });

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
      {/* The tutorial */}
      <AnimatePresence>
        {open && (
          <motion.div key="tour" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: MOTION.content / 1000 }} className="fixed inset-0 z-[170] flex flex-col bg-background/92 backdrop-blur-xl" role="dialog" aria-label="Rewards tutorial">
            <div aria-hidden className="tour-aurora pointer-events-none absolute inset-0" />
            <div className="relative flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))]">
              <div className="flex gap-1.5">
                {STEPS.map((_, n) => (
                  <span key={n} className="h-1.5 w-8 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <motion.span className="block h-full rounded-full bg-accent" initial={false} animate={{ width: n <= i ? "100%" : "0%" }} transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }} />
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
                  transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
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
                    <h2 className="text-[30px] font-semibold leading-tight tracking-[-0.025em] text-foreground">{step.title}</h2>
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
                  className="glass-tint h-11 rounded-full px-6 text-[15px] font-semibold text-accent-foreground"
                >
                  Open Rewards
                </button>
              ) : (
                <button onClick={() => go(i + 1)} className="glass-tint flex h-11 items-center gap-1 rounded-full px-6 text-[15px] font-semibold text-accent-foreground">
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
