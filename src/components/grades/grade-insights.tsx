"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, ChevronRight, Target, TrendingUp, Lightbulb } from "@/components/icons";
import { Collapse } from "@/components/motion/presence";
import type { Insight } from "@/lib/grade-insights";
import { cn } from "@/lib/utils";

const TONE: Record<Insight["tone"], string> = { good: "text-success", warn: "text-warning", info: "text-accent" };
const SHOWN = 2;

function Glyph({ i }: { i: Insight }) {
  const cls = cn("size-4", TONE[i.tone]);
  if (i.id.startsWith("catch:")) return <AlertTriangle className={cls} weight="duotone" />;
  if (i.id.startsWith("up:") || i.id.startsWith("edge:")) return <Target className={cls} weight="duotone" />;
  if (i.id.startsWith("down:")) return <TrendingUp className={cn(cls, "-scale-y-100")} weight="duotone" />;
  return <TrendingUp className={cls} weight="duotone" />;
}

/**
 * "What to know": the few grade facts that matter this week, worked out
 * from your own scores (lib/grade-insights). Calm by default (3.25.4): the
 * top two, one short line each; the rest behind "See all". The longer why
 * is in the row's tooltip, and a tap opens the class, or the missing list
 * when that's the move. Quiet when there's nothing to say.
 */
export function GradeInsights({ insights, colors }: { insights: Insight[]; colors: Record<string, string> }) {
  const router = useRouter();
  const [all, setAll] = useState(false);
  if (!insights.length) return null;
  const rows = all ? insights : insights.slice(0, SHOWN);
  const more = insights.length - SHOWN;
  return (
    <section className="glass overflow-hidden rounded-[var(--radius-lg)]">
      <header className="flex items-center gap-2 px-5 pb-1 pt-4">
        <Lightbulb className="size-4 text-accent" weight="duotone" />
        <h2 className="t-title3 text-foreground">What to know</h2>
        {more > 0 && (
          <button type="button" onClick={() => setAll((v) => !v)} className="ml-auto text-[13px] font-medium text-accent hover:underline">
            {all ? "Show less" : `See all ${insights.length}`}
          </button>
        )}
      </header>
      <ul className="flex flex-col p-2">
        <AnimatePresence initial={false}>
          {rows.map((i) => (
            <Collapse key={i.id}>
              <li>
                <button
                  type="button"
                  title={i.detail}
                  onClick={() => router.push(i.action === "missing" ? "/today?tab=missing" : `/courses/${i.courseId}?tab=grades`)}
                  className="hover-surface flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left"
                >
                  <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-overlay-hover">
                    <Glyph i={i} />
                    <span aria-hidden className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-[var(--surface)]" style={{ background: colors[i.courseId] }} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{i.title}</span>
                  <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
                </button>
              </li>
            </Collapse>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
