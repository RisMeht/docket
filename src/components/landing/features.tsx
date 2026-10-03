"use client";

import { motion } from "framer-motion";
import { Flag, Lock, ShieldCheck, RefreshCw, Layers, BarChart3 } from "@/components/icons";

const SYNC_ROWS = [
  { name: "Problem Set 4", course: "CS 101", dot: "var(--danger)", label: "Missing" },
  { name: "Lab Report 3", course: "PHYS 140", dot: "var(--warning)", label: "Due today" },
  { name: "Reading Response", course: "ENG 210", dot: "var(--foreground-subtle)", label: "Upcoming" },
];

const WORKLOAD_BARS = [3, 5, 2, 7, 4, 8, 3];

function SyncMock() {
  return (
    <div className="flex flex-col gap-1 rounded-[var(--radius-lg)] border border-border bg-background p-3">
      {SYNC_ROWS.map((r) => (
        <div key={r.name} className="flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5">
          <span className="size-1.5 shrink-0 rounded-full" style={{ background: r.dot }} />
          <span className="min-w-0 flex-1 truncate text-[12.5px] text-foreground">{r.name}</span>
          <span className="shrink-0 text-[11px] text-foreground-subtle">{r.course}</span>
        </div>
      ))}
    </div>
  );
}

function PriorityMock() {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-border bg-background p-4">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-danger-soft">
        <Flag className="size-3.5" style={{ color: "var(--danger)", fill: "var(--danger)" }} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] text-foreground">Group Project Proposal</p>
        <p className="text-[11px] text-foreground-subtle">Marked high priority · note added</p>
      </div>
    </div>
  );
}

function WorkloadMock() {
  const max = Math.max(...WORKLOAD_BARS);
  return (
    <div className="flex h-20 items-end gap-1.5 rounded-[var(--radius-lg)] border border-border bg-background p-3">
      {WORKLOAD_BARS.map((v, i) => (
        <motion.div
          key={i}
          initial={{ height: 0 }}
          whileInView={{ height: `${(v / max) * 100}%` }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.1 + i * 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 rounded-[3px]"
          style={{ background: i === 5 ? "var(--accent)" : "var(--overlay-hover-strong)" }}
        />
      ))}
    </div>
  );
}

function SecurityMock() {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-border bg-background p-4">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-success-soft">
        <Lock className="size-3.5 text-success" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-foreground">AES-256 encrypted</p>
        <p className="text-[11px] text-foreground-subtle">Never sent back to the browser</p>
      </div>
      <ShieldCheck className="size-4 shrink-0 text-success" />
    </div>
  );
}

const TILES = [
  { eyebrow: "Sync", icon: RefreshCw, tint: "#2383e2", headline: "Updates from Canvas on its own, all day.", mock: SyncMock },
  { eyebrow: "Your notes", icon: Layers, tint: "#e5484d", headline: "Star things, set priorities, add notes. Canvas never sees them.", mock: PriorityMock },
  { eyebrow: "Workload", icon: BarChart3, tint: "#8b5cf6", headline: "Spot the heavy weeks before you're in them.", mock: WorkloadMock },
  { eyebrow: "Privacy", icon: ShieldCheck, tint: "#16a34a", headline: "Your Canvas token is encrypted and never leaves the server.", mock: SecurityMock },
];

export function LandingFeatures() {
  return (
    <section id="features" className="mx-auto max-w-5xl scroll-mt-20 px-5 pb-28 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.45 }}
        className="mx-auto mb-12 max-w-xl text-center"
      >
        <p className="text-[13px] font-semibold text-accent">What it does</p>
        <h2 className="mt-2 text-balance text-[32px] font-bold leading-tight tracking-[-0.03em] text-foreground md:text-[44px]">
          Canvas has everything. Docket makes it easy to find.
        </h2>
      </motion.div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {TILES.map((t, i) => (
          <motion.div
            key={t.headline}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            whileHover={{ y: -3 }}
            transition={{ duration: 0.45, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="glass relative flex flex-col gap-4 rounded-[var(--radius-xl)] p-6 transition-shadow hover:shadow-[var(--shadow-lg)]"
          >
            <div>
              <span className="mb-4 flex size-10 items-center justify-center rounded-xl" style={{ background: `${t.tint}1f`, color: t.tint }}>
                <t.icon className="size-5" weight="duotone" />
              </span>
              <p className="text-[13px] font-semibold" style={{ color: t.tint }}>{t.eyebrow}</p>
              <h3 className="mt-1 text-[20px] font-semibold leading-snug tracking-tight text-foreground">
                {t.headline}
              </h3>
            </div>
            <t.mock />
          </motion.div>
        ))}
      </div>
    </section>
  );
}
