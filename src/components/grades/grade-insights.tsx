"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronRight, Sparkles, Target, TrendingUp } from "@/components/icons";
import type { Insight } from "@/lib/grade-insights";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

const TONE: Record<Insight["tone"], string> = { good: "text-success", warn: "text-warning", info: "text-accent" };

function Glyph({ i }: { i: Insight }) {
  const cls = cn("size-[18px]", TONE[i.tone]);
  if (i.id.startsWith("catch:")) return <AlertTriangle className={cls} weight="duotone" />;
  if (i.id.startsWith("up:")) return <Target className={cls} weight="duotone" />;
  if (i.id.startsWith("edge:")) return <Target className={cls} weight="duotone" />;
  if (i.id.startsWith("down:")) return <TrendingUp className={cn(cls, "-scale-y-100")} weight="duotone" />;
  return <TrendingUp className={cls} weight="duotone" />;
}

/**
 * "What to know": the few grade facts that matter this week, worked out
 * from your own scores (lib/grade-insights). Each opens the class, or the
 * missing list when that's the move. Quiet when there's nothing to say.
 */
export function GradeInsights({ insights, colors }: { insights: Insight[]; colors: Record<string, string> }) {
  const router = useRouter();
  if (!insights.length) return null;
  return (
    <section className="glass overflow-hidden rounded-[var(--radius-lg)]">
      <header className="flex items-center gap-2 px-5 pb-1 pt-4">
        <Sparkles className="size-4 text-accent" weight="duotone" />
        <h2 className="text-[17px] font-bold tracking-[-0.01em] text-foreground">What to know</h2>
        <span className="ml-auto text-[12px] text-foreground-subtle">From your scores</span>
      </header>
      <ul className="grid gap-1 p-2 md:grid-cols-2">
        {insights.map((i, n) => (
          <motion.li key={i.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: n * 0.04, ease: CALM_EASE }}>
            <button
              type="button"
              onClick={() => router.push(i.action === "missing" ? "/today?tab=missing" : `/courses/${i.courseId}?tab=grades`)}
              className="hover-surface flex h-full w-full items-start gap-3 rounded-[16px] px-3 py-3 text-left"
            >
              <span className="relative mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-overlay-hover">
                <Glyph i={i} />
                <span aria-hidden className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-[var(--surface)]" style={{ background: colors[i.courseId] }} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold leading-snug text-foreground">{i.title}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-foreground-muted">{i.detail}</span>
              </span>
              <ChevronRight className="mt-1.5 size-4 shrink-0 text-foreground-subtle" />
            </button>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
