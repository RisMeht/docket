"use client";

import { useState } from "react";
import { notFound } from "next/navigation";
import { LivingOrb, type OrbState } from "@/components/agent/living-orb";

const STATES: OrbState[] = ["idle", "listening", "thinking", "responding", "done", "error"];

/** Dev only: every orb state at every size, for checking the shader. */
export default function OrbLab() {
  const [state, setState] = useState<OrbState>("idle");
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="flex min-h-dvh flex-col items-center gap-8 bg-background p-10 text-foreground">
      <div className="flex gap-2">
        {STATES.map((s) => (
          <button key={s} data-state-btn={s} onClick={() => setState(s)} className={`rounded-full px-3 py-1 text-[13px] ${s === state ? "bg-accent text-white" : "bg-overlay-hover"}`}>
            {s}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-12">
        <LivingOrb state={state} className="size-6" />
        <LivingOrb state={state} className="size-14" />
        <LivingOrb state={state} className="size-24" />
        <LivingOrb state={state} className="size-60" />
      </div>
      <div className="flex items-center gap-12 rounded-3xl p-10" style={{ background: "linear-gradient(120deg, #e8f0e4 0 30%, #c9d9c3 30% 55%, #f3f6ef 55%)" }}>
        <LivingOrb state={state} className="size-14" />
        <LivingOrb state={state} className="size-60" />
      </div>
      <div className="flex items-center gap-12 rounded-3xl bg-black p-10">
        <LivingOrb state={state} className="size-14" />
        <LivingOrb state={state} className="size-60" />
      </div>
    </div>
  );
}
