"use client";
import { Panel, SettingRow } from "@/components/settings/panel";
import { Switch } from "@/components/ui/switch";
import { useWellbeing, type WellbeingPrefs } from "@/lib/wellbeing-prefs";

type Key = keyof Pick<WellbeingPrefs, "quote" | "focusBreak" | "lateNight" | "overload" | "lateWeek" | "mood">;
const ROWS: { key: Key; label: string; hint: string; group: "today" | "nudges" | "checkin" }[] = [
  { key: "quote", label: "Daily quote", hint: "A short quote under your greeting on Today, new each day. Tap it to copy.", group: "today" },
];

/**
 * Settings > Wellbeing. Everything here lives on this device only: none of
 * it is sent to Docket's servers or analytics.
 */
export function WellbeingPanel() {
  const [prefs, set] = useWellbeing();
  const row = (r: (typeof ROWS)[number]) => (
    <SettingRow key={r.key} label={r.label} hint={r.hint}>
      <div className="flex sm:justify-end">
        <Switch checked={prefs[r.key]} onCheckedChange={(v) => set({ [r.key]: v })} aria-label={r.label} />
      </div>
    </SettingRow>
  );
  return (
    <Panel id="set-wellbeing" title="Wellbeing" description="Small, optional things to make the work feel lighter. Saved on this device only.">
      <div className="divide-y divide-border border-t border-border">{ROWS.filter((r) => r.group === "today").map(row)}</div>
    </Panel>
  );
}
