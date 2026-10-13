"use client";

import { useEffect, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Bug, CalendarRange, ChevronDown, FileText, Layers, Mail, Palette, ShieldCheck, Smartphone, Sparkles, Target, Zap } from "@/components/icons";
import { BUILD, RELEASES, VERSION, type HighlightIcon, type Release } from "@/lib/changelog";
import { markUpdatesSeen } from "@/lib/use-unseen-update";
import { openUi } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";

const ICONS: Record<HighlightIcon, typeof Zap> = {
  zap: Zap,
  phone: Smartphone,
  sparkles: Sparkles,
  layers: Layers,
  mail: Mail,
  calendar: CalendarRange,
  bug: Bug,
  shield: ShieldCheck,
  target: Target,
  palette: Palette,
  bell: Bell,
  file: FileText,
};
// Each tile gets its own color so the grid reads as a set, not a wall.
const TINTS = ["#3b82f6", "#a855f7", "#ec4899", "#f59e0b", "#10b981", "#06b6d4"];
const EASE = [0.22, 1, 0.36, 1] as const;

const fmt = (iso: string, f = "LLL d, yyyy") => DateTime.fromISO(iso).toFormat(f);

/** What's new: the latest release as a feature card with tiles, and every
 * earlier one on a quiet timeline you can open. Content: src/lib/changelog.ts */
export function WhatsNew() {
  useEffect(() => markUpdatesSeen(), []);
  const [latest, ...older] = RELEASES;
  const [open, setOpen] = useState<string | null>(older[0]?.version ?? null);
  const covered = new Set(latest.highlights?.map((h) => h.title));
  void covered;

  return (
    <div className="flex flex-col gap-5">
      <Feature release={latest} />

      <section>
        <div className="mb-3 flex items-baseline justify-between px-1">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-foreground-subtle">Earlier</h2>
          <span className="text-[12px] text-foreground-subtle">{older.length} releases</span>
        </div>
        <ol className="relative flex flex-col">
          {/* the rail */}
          <span aria-hidden className="absolute bottom-3 left-[13px] top-3 w-px bg-gradient-to-b from-border-strong via-border to-transparent" />
          {older.map((r, i) => {
            const isOpen = open === r.version;
            return (
              <motion.li
                key={r.version}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: EASE, delay: 0.05 + i * 0.04 }}
                className="relative pl-10"
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute left-[7px] top-[22px] size-3.5 rounded-full border-2 transition-colors duration-300",
                    isOpen ? "border-accent bg-accent" : "border-border-strong bg-background"
                  )}
                />
                <button
                  onClick={() => setOpen(isOpen ? null : r.version)}
                  aria-expanded={isOpen}
                  className="group flex w-full items-center gap-3 rounded-[var(--radius-lg)] py-3.5 pr-2 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2.5">
                      <span className="text-[15px] font-semibold tabular-nums tracking-[-0.01em] text-foreground">v{r.version}</span>
                      <span className="text-[12.5px] text-foreground-subtle">{fmt(r.date, "LLL d")}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-[13.5px] text-foreground-muted">{r.title}</span>
                  </span>
                  <span className="hidden shrink-0 rounded-full bg-overlay-hover px-2 py-0.5 text-[11.5px] font-medium text-foreground-subtle sm:block">{r.items.length} changes</span>
                  <ChevronDown className={cn("size-4 shrink-0 text-foreground-subtle transition-transform duration-300", isOpen && "rotate-180 text-foreground")} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.38, ease: [0.32, 0.72, 0, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="glass-lite mb-3 rounded-[var(--radius-lg)] p-4" style={{ position: "relative" }}>
                        <p className="mb-3 text-[13.5px] leading-relaxed text-foreground-muted">{r.summary}</p>
                        <Items items={r.items} />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </ol>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-border px-4 py-3">
        <p className="text-[12.5px] text-foreground-subtle">
          You&apos;re on <span className="font-semibold tabular-nums text-foreground-muted">v{VERSION}</span>
          {BUILD !== "dev" && <span className="tabular-nums"> · build {BUILD}</span>}
        </p>
        <div className="flex items-center gap-2">
          <button onClick={() => openUi("bug-report")} className="glass-control h-8 rounded-full px-3.5 text-[12.5px] font-semibold text-foreground">
            Report a bug or request
          </button>
          <button onClick={() => openUi("assistant")} className="glass-control h-8 rounded-full px-3.5 text-[12.5px] font-semibold text-foreground">
            Ask the assistant
          </button>
        </div>
      </footer>
    </div>
  );
}

function Items({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5 text-[13.5px] leading-relaxed text-foreground">
          <span className="mt-[9px] size-1 shrink-0 rounded-full bg-accent" />
          {t}
        </li>
      ))}
    </ul>
  );
}

function Feature({ release: r }: { release: Release }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="glass relative overflow-hidden rounded-[var(--radius-xl)]"
      style={{ position: "relative" }}
    >
      {/* Soft color fields behind the title, like light through glass. */}
      <span aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full opacity-60 blur-3xl" style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--accent) 45%, transparent), transparent 70%)" }} />
      <span aria-hidden className="pointer-events-none absolute -bottom-28 -left-16 size-72 rounded-full opacity-40 blur-3xl" style={{ background: "radial-gradient(circle, #ec4899, transparent 70%)" }} />

      <div className="relative px-6 pb-6 pt-6 sm:px-8 sm:pt-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-[11.5px] font-bold uppercase tracking-[0.06em] text-accent-foreground">
            <Sparkles className="size-3" /> Latest
          </span>
          <span className="text-[12.5px] font-medium text-foreground-subtle">{fmt(r.date, "LLLL d, yyyy")}</span>
        </div>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-balance text-[26px] font-semibold leading-[1.08] tracking-[-0.035em] text-foreground sm:text-[34px]">{r.title}</h2>
            <p className="mt-2.5 max-w-[52ch] text-[14.5px] leading-relaxed text-foreground-muted">{r.summary}</p>
          </div>
          <span className="hidden select-none text-[64px] font-bold leading-none tracking-[-0.06em] text-foreground/[0.07] sm:block">{r.version}</span>
        </div>

        {r.highlights && (
          <ul className="mt-7 grid gap-3 sm:grid-cols-2">
            {r.highlights.map((h, i) => {
              const Icon = ICONS[h.icon];
              const tint = TINTS[i % TINTS.length];
              return (
                <motion.li
                  key={h.title}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: EASE, delay: 0.12 + i * 0.05 }}
                  className="flex items-start gap-3.5 rounded-[var(--radius-lg)] border border-border bg-surface/55 p-4"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px]" style={{ background: `color-mix(in srgb, ${tint} 16%, transparent)`, color: tint }}>
                    <Icon className="size-5" weight="duotone" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14.5px] font-semibold tracking-[-0.01em] text-foreground">{h.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-foreground-muted">{h.text}</span>
                  </span>
                </motion.li>
              );
            })}
          </ul>
        )}

        <details className="group mt-6">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-semibold text-accent [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-4 transition-transform duration-300 group-open:rotate-180" />
            All {r.items.length} changes in this release
          </summary>
          <div className="mt-3">
            <Items items={r.items} />
          </div>
        </details>
      </div>
    </motion.section>
  );
}
