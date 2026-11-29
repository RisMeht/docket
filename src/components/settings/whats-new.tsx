"use client";
import { CALM_EASE, MOTION } from "@/lib/motion";

import { useEffect, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bell, BookOpen, Bug, CalendarRange, ChevronDown, FileText, Flame, GraduationCap, Heart, Layers, Mail, MessageSquare, Palette, Search, ShieldCheck, Smartphone, Sun, Target, Waves, Wrench, Zap, Gift } from "@/components/icons";
import { IconTile } from "@/components/ui/grouped-list";
import { BUILD, RELEASES, VERSION, type ChangeTag, type HighlightIcon, type Release, type ReleaseArea } from "@/lib/changelog";
import { markUpdatesSeen } from "@/lib/use-unseen-update";
import { openUi } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";

const ICONS: Record<HighlightIcon, typeof Zap> = {
  zap: Zap,
  phone: Smartphone,
  sparkles: Gift,
  layers: Layers,
  mail: Mail,
  calendar: CalendarRange,
  bug: Bug,
  shield: ShieldCheck,
  target: Target,
  palette: Palette,
  bell: Bell,
  file: FileText,
  today: Sun,
  companion: Heart,
  search: Search,
  grades: GraduationCap,
  classes: BookOpen,
  rewards: Flame,
  motion: Waves,
  feedback: MessageSquare,
  fix: Wrench,
};
// Each tile gets its own color so the grid reads as a set, not a wall.
const TINTS = ["#3b82f6", "#a855f7", "#ec4899", "#f59e0b", "#10b981", "#06b6d4"];
const EASE = CALM_EASE;

const fmt = (iso: string, f = "LLL d, yyyy") => DateTime.fromISO(iso).toFormat(f);

/** What's new: the latest release as a feature card with tiles, and every
 * earlier one on a quiet timeline you can open. Content: src/lib/changelog.ts */
export function WhatsNew() {
  useEffect(() => markUpdatesSeen(), []);
  const [latest, ...older] = RELEASES;
  const [open, setOpen] = useState<string | null>(older[0]?.version ?? null);

  return (
    <div className="flex flex-col gap-5">
      {latest.areas ? <Overhaul release={latest} areas={latest.areas} /> : <Feature release={latest} />}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="glass-text text-[12px] font-semibold text-foreground-muted">Earlier</h2>
          <span className="glass-text text-[12px] font-medium text-foreground-muted">{older.length} releases</span>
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
                transition={{ duration: MOTION.content / 1000, ease: EASE, delay: 0.05 + i * 0.04 }}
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
                  className="group glass-note flex w-full items-center gap-3 !rounded-[20px] !px-4 py-3.5 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2.5">
                      <span className="text-[15px] font-semibold tabular-nums tracking-[-0.01em] text-foreground">v{r.version}</span>
                      <span className="text-[13px] text-foreground-subtle">{fmt(r.date, "LLL d")}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-[14px] text-foreground-muted">{r.title}</span>
                  </span>
                  <span className="hidden shrink-0 rounded-full bg-overlay-hover px-2 py-0.5 text-[12px] font-medium text-foreground-subtle sm:block">{r.items.length} changes</span>
                  <ChevronDown className={cn("size-4 shrink-0 text-foreground-subtle transition-transform duration-300", isOpen && "rotate-180 text-foreground")} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="glass-lite mb-3 rounded-[var(--radius-lg)] p-4" style={{ position: "relative" }}>
                        <p className="mb-3 text-[14px] leading-relaxed text-foreground-muted">{r.summary}</p>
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

      <footer className="glass-note flex flex-wrap items-center justify-between gap-3 !rounded-[20px]">
        <p className="text-[13px] text-foreground-muted">
          You&apos;re on <span className="font-semibold tabular-nums text-foreground-muted">v{VERSION}</span>
          {BUILD !== "dev" && <span className="tabular-nums"> · build {BUILD}</span>}
        </p>
        <div className="flex items-center gap-2">
          <button onClick={() => openUi("bug-report")} className="glass-control h-8 rounded-full px-3.5 text-[13px] font-semibold text-foreground">
            Send feedback
          </button>
          <button onClick={() => openUi("assistant")} className="glass-control h-8 rounded-full px-3.5 text-[13px] font-semibold text-foreground">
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
        <li key={t} className="flex gap-2.5 text-[14px] leading-relaxed text-foreground">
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
      transition={{ duration: MOTION.content / 1000, ease: EASE }}
      className="glass relative overflow-hidden rounded-[var(--radius-xl)]"
      style={{ position: "relative" }}
    >
      {/* Soft color fields behind the title, like light through glass. */}
      <span aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full opacity-60 blur-3xl" style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--accent) 45%, transparent), transparent 70%)" }} />
      <span aria-hidden className="pointer-events-none absolute -bottom-28 -left-16 size-72 rounded-full opacity-40 blur-3xl" style={{ background: "radial-gradient(circle, #ec4899, transparent 70%)" }} />

      <div className="relative px-6 pb-6 pt-6 sm:px-8 sm:pt-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-[12px] font-semibold text-accent-foreground">
            Latest
          </span>
          <span className="text-[13px] font-medium text-foreground-subtle">{fmt(r.date, "LLLL d, yyyy")}</span>
        </div>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-balance text-[24px] font-semibold leading-[1.08] tracking-[-0.035em] text-foreground sm:text-[32px]">{r.title}</h2>
            <p className="mt-2.5 max-w-[52ch] text-[15px] leading-relaxed text-foreground-muted">{r.summary}</p>
          </div>
          <span className="hidden select-none text-[64px] font-semibold leading-none tracking-[-0.025em] text-foreground/[0.07] sm:block">{r.version}</span>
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
                  transition={{ duration: MOTION.content / 1000, ease: EASE, delay: 0.12 + i * 0.05 }}
                  className="flex items-start gap-3.5 rounded-[var(--radius-lg)] border border-border bg-surface/55 p-4"
                >
                  <Icon className="mt-0.5 size-5 shrink-0" style={{ color: tint }} />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold tracking-[-0.01em] text-foreground">{h.title}</span>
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

/** The UPDATED / NEW mark. One size and one shape everywhere it appears. */
function Tag({ tag = "updated" }: { tag?: ChangeTag }) {
  const isNew = tag === "new";
  return (
    <span
      className="inline-flex h-[18px] shrink-0 items-center rounded-full px-[7px] text-[10px] font-bold leading-none tracking-[0.06em]"
      style={{
        background: `color-mix(in srgb, ${isNew ? "#30d158" : "var(--accent)"} 16%, transparent)`,
        color: isNew ? "color-mix(in srgb, #30d158 72%, var(--foreground))" : "var(--accent)",
      }}
    >
      {isNew ? "NEW" : "UPDATED"}
    </span>
  );
}

/** A big release: a hero with the scale of it, the headline tiles, then
 * every area that changed as an inset list you can open one by one. */
function Overhaul({ release: r, areas }: { release: Release; areas: ReleaseArea[] }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const changes = areas.reduce((n, a) => n + a.changes.length, 0);
  const firsts = areas.reduce((n, a) => n + a.changes.filter((c) => c.tag === "new").length, 0);
  const allOpen = open.size === areas.length;
  const rise = (y: number) => (reduce ? {} : { y });
  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <>
      <motion.section
        initial={{ opacity: 0, ...rise(12) }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: MOTION.content / 1000, ease: EASE }}
        className="glass relative overflow-hidden rounded-[var(--r-xl)]"
        style={{ position: "relative" }}
      >
        <span aria-hidden className="pointer-events-none absolute -right-24 -top-28 size-96 rounded-full opacity-60 blur-3xl" style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--accent) 50%, transparent), transparent 70%)" }} />
        <span aria-hidden className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full opacity-40 blur-3xl" style={{ background: "radial-gradient(circle, #bf5af2, transparent 70%)" }} />

        <div className="relative px-5 pb-5 pt-6 sm:px-8 sm:pb-7 sm:pt-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent px-2.5 py-1 text-[12px] font-semibold text-accent-foreground">Major update</span>
            <span className="text-[13px] font-medium text-foreground-subtle">{fmt(r.date, "LLLL d, yyyy")}</span>
          </div>

          <h2 className="mt-5 text-[40px] font-bold leading-none tracking-[-0.04em] text-foreground sm:text-[56px]">{r.name ?? `Docket ${r.version}`}</h2>
          <p className="mt-2 text-[19px] font-semibold tracking-[-0.02em] text-foreground sm:text-[21px]">{r.title}</p>
          <p className="mt-3 max-w-[60ch] text-pretty text-[15px] leading-relaxed text-foreground-muted">{r.intro ?? r.summary}</p>

          <dl className="mt-6 grid grid-cols-3 gap-2 sm:max-w-[440px]">
            {[
              [areas.length, "areas"],
              [changes, "changes"],
              [firsts, "brand new"],
            ].map(([n, label]) => (
              <div key={label} className="rounded-[var(--r-md)] bg-[var(--lg-fill-platter)] px-3 py-2.5">
                <dt className="sr-only">{label}</dt>
                <dd className="t-rounded t-num text-[24px] font-bold leading-none tracking-[-0.02em] text-foreground">{n}</dd>
                <dd className="mt-1 whitespace-nowrap text-[12px] font-medium text-foreground-muted">{label}</dd>
              </div>
            ))}
          </dl>

          {r.highlights && (
            <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {r.highlights.map((h) => {
                const Icon = ICONS[h.icon];
                return (
                  <li key={h.title} className="flex items-start gap-3 rounded-[var(--r-md)] bg-[var(--lg-fill-platter)] p-3.5">
                    <Icon className="mt-0.5 size-5 shrink-0 text-accent" />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold tracking-[-0.01em] text-foreground">{h.title}</span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-foreground-muted">{h.text}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </motion.section>

      <section aria-labelledby="whats-new-areas">
        <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
          <h2 id="whats-new-areas" className="glass-text text-[15px] font-semibold tracking-[-0.01em] text-foreground">
            Everything that changed
          </h2>
          <button
            onClick={() => setOpen(allOpen ? new Set() : new Set(areas.map((_, i) => i)))}
            className="glass-text text-[13px] font-semibold text-accent"
          >
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        </div>

        <div className="glass overflow-hidden rounded-[var(--r-lg)]" style={{ position: "relative" }}>
          {areas.map((a, i) => {
            const Icon = ICONS[a.icon];
            const isOpen = open.has(i);
            const id = `whats-new-area-${i}`;
            return (
              <motion.div
                key={a.title}
                initial={{ opacity: 0, ...rise(4) }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: MOTION.content / 1000, ease: EASE, delay: 0.08 + Math.min(i, 8) * 0.02 }}
                className={cn(i > 0 && "border-t border-[var(--lg-separator)]")}
              >
                <button
                  onClick={() => toggle(i)}
                  aria-expanded={isOpen}
                  aria-controls={id}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-overlay-hover sm:px-5"
                >
                  <IconTile tile={a.tint}>
                    <Icon />
                  </IconTile>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">{a.title}</span>
                      <Tag />
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-foreground-muted">{a.summary}</span>
                  </span>
                  <span className="t-num hidden shrink-0 text-[13px] text-foreground-subtle sm:block">{a.changes.length}</span>
                  <ChevronDown className={cn("size-4 shrink-0 text-foreground-subtle transition-transform duration-300", isOpen && "rotate-180 text-foreground")} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={id}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
                      className="overflow-hidden"
                    >
                      <ul className="flex flex-col gap-3.5 pb-4 pl-[60px] pr-4 sm:pl-[64px] sm:pr-5">
                        {a.changes.map((c) => (
                          <li key={c.title}>
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="text-[14px] font-semibold text-foreground">{c.title}</span>
                              <Tag tag={c.tag} />
                            </span>
                            <p className="mt-0.5 text-[14px] leading-relaxed text-foreground-muted">{c.text}</p>
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      </section>
    </>
  );
}
