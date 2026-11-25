"use client";

import { Switch } from "@/components/ui/switch";
import { useChristmas } from "@/lib/use-christmas";

/** Christmas mode on or off, in Settings (only during the holidays). */
export function ChristmasSwitch() {
  const x = useChristmas();
  if (!x.season) return null;
  return (
    <label className="mt-3 flex items-center justify-between gap-3 rounded-[16px] bg-overlay-hover px-3.5 py-3">
      <span>
        <span className="block text-[14px] font-semibold text-foreground">Christmas mode</span>
        <span className="block text-[13px] text-foreground-muted">String lights, snow and festive colors until Jan 4.</span>
      </span>
      <Switch checked={x.on} onCheckedChange={(v) => void x.set(v)} aria-label="Christmas mode" />
    </label>
  );
}
