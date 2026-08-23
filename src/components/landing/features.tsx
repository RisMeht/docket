"use client";

import { motion } from "framer-motion";
import { RefreshCw, Sparkles, BarChart3, ShieldCheck } from "lucide-react";

const FEATURES = [
  {
    icon: RefreshCw,
    title: "Accurate Canvas sync",
    description:
      "Connects directly to your Canvas account and correctly distinguishes upcoming, due today, missing, excused, and actually overdue — never mislabels a passed due date as a failure.",
  },
  {
    icon: Sparkles,
    title: "Built for how you actually work",
    description:
      "Priorities, stars, personal notes, and custom lists live on top of Canvas — synced, but never overwritten when Canvas updates.",
  },
  {
    icon: BarChart3,
    title: "See your workload coming",
    description: "A weekly workload view and completion analytics so you know a heavy week is coming before it arrives.",
  },
  {
    icon: ShieldCheck,
    title: "Your data, secured",
    description: "Canvas tokens are encrypted at rest and never exposed to the browser, ever.",
  },
];

export function LandingFeatures() {
  return (
    <section className="mx-auto max-w-6xl px-6 pb-24">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.4, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -3 }}
            className="rounded-[var(--radius-lg)] border border-border bg-surface p-5 transition-colors hover:border-border-strong"
          >
            <div className="mb-3 flex size-9 items-center justify-center rounded-[var(--radius-md)] bg-accent-soft text-accent">
              <f.icon className="size-4" />
            </div>
            <h3 className="text-[14px] font-semibold text-foreground">{f.title}</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-foreground-subtle">{f.description}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
