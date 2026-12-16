"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Flame } from "@/components/icons";
import { useFun } from "@/lib/use-fun";
import { cn } from "@/lib/utils";

/*
 * Simple or Fun (lib/fun-mode.ts), as two cards with a small picture of
 * each. Used in Settings > Features, the onboarding step and the one-time
 * sheet for existing students. Choosing saves at once; nothing earned is lost.
 */
export function ModePicker({ onChosen, compact = false }: { onChosen?: (fun: boolean) => void; compact?: boolean }) {
  const { fun, chosen, loaded, choose } = useFun();
  const [saving, setSaving] = useState<boolean | null>(null);
  const pick = async (next: boolean) => {
    setSaving(next);
    try {
      await choose(next);
      onChosen?.(next);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't save. Try again.");
    } finally {
      setSaving(null);
    }
  };
  // Before a choice, nothing is shown as picked (the sheet and onboarding ask).
  const selected = loaded && chosen ? fun : null;
  return (
    <div role="radiogroup" aria-label="How you want Docket" className={cn("grid gap-3", compact ? "grid-cols-2" : "sm:grid-cols-2")}>
      <ModeCard
        title="Simple"
        text="Just your planner: what's due, your calendar and your classes."
        selected={selected === false}
        busy={saving === false}
        onPick={() => void pick(false)}
        art={<SimpleArt />}
      />
      <ModeCard
        title="Fun"
        text="Your planner, plus streaks, rewards, leagues and friends."
        selected={selected === true}
        busy={saving === true}
        onPick={() => void pick(true)}
        art={<FunArt />}
      />
    </div>
  );
}

function ModeCard({ title, text, selected, busy, onPick, art }: { title: string; text: string; selected: boolean; busy: boolean; onPick: () => void; art: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onPick}
      disabled={busy}
      className={cn(
        "glass-control group relative flex flex-col gap-2.5 rounded-[var(--r-lg)] p-3 text-left transition-[box-shadow,scale] active:scale-[0.98]",
        selected ? "shadow-[0_0_0_2px_var(--accent)]" : "hover:shadow-[0_0_0_1px_var(--lg-hairline-strong)]"
      )}
    >
      <span aria-hidden className="block overflow-hidden rounded-[var(--r-md)] bg-[var(--lg-fill-platter)] p-2.5">{art}</span>
      <span className="flex items-center gap-1.5 px-0.5 text-[16px] font-semibold text-foreground">
        {title}
        {selected && <CheckCircle2 className="ml-auto size-[18px] text-accent" weight="bold" />}
      </span>
      <span className="px-0.5 text-[13px] leading-snug text-foreground-muted">{text}</span>
    </button>
  );
}

const Bar = ({ w, h = 6, tone }: { w: string; h?: number; tone?: string }) => <span className="block rounded-full" style={{ width: w, height: h, background: tone ?? "var(--overlay-hover-strong, rgba(0,0,0,.08))" }} />;

function SimpleArt() {
  return (
    <span className="flex flex-col gap-1.5">
      <Bar w="58%" h={9} />
      <Bar w="40%" />
      <span className="mt-1 flex flex-col gap-1.5 rounded-[8px] bg-[var(--lg-fill-regular)] p-2">
        <Bar w="70%" /><Bar w="85%" /><Bar w="60%" />
      </span>
    </span>
  );
}

function FunArt() {
  return (
    <span className="flex flex-col gap-1.5">
      {/* Same height as the Simple picture's title bar, so both cards line up. */}
      <span className="flex h-[9px] items-center gap-1.5">
        <Bar w="50%" h={9} />
        <span className="ml-auto flex items-center gap-0.5 text-[11px] font-semibold text-orange-600 dark:text-orange-300"><Flame className="size-3" weight="bold" />4</span>
      </span>
      <Bar w="40%" />
      <span className="mt-1 flex flex-col gap-1.5 rounded-[8px] bg-[var(--lg-fill-regular)] p-2">
        <Bar w="70%" /><Bar w="85%" tone="color-mix(in oklab, var(--accent) 45%, transparent)" /><Bar w="60%" />
      </span>
    </span>
  );
}
