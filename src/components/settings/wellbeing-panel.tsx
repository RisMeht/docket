"use client";
import { Panel, SettingRow } from "@/components/settings/panel";
import { Switch } from "@/components/ui/switch";
import { useWellbeing, type WellbeingPrefs } from "@/lib/wellbeing-prefs";

type Key = keyof Pick<WellbeingPrefs, "quote" | "focusBreak" | "lateNight" | "overload" | "lateWeek" | "mood" | "sundayReset">;
const ROWS: { key: Key; label: string; hint: string; group: "today" | "nudges" | "checkin" }[] = [
  { key: "quote", label: "Daily quote", hint: "A short quote under your greeting on Today, new each day. Tap it to copy.", group: "today" },
  { key: "sundayReset", label: "Sunday reset", hint: "On Sunday evenings, a one-minute look at the week ahead on Today: what's due, the heavy days and where to start.", group: "today" },
  { key: "focusBreak", label: "Break reminder", hint: "After about 3 hours of focus without a break, suggest a 10-minute one.", group: "nudges" },
  { key: "lateNight", label: "Late on a school night", hint: "If you're checking things off after 12:30 AM on a school night.", group: "nudges" },
  { key: "overload", label: "A lot due at once", hint: "When 6 or more things are due in the next day: offer a plan, or a draft asking for more time.", group: "nudges" },
  { key: "lateWeek", label: "A run of late nights", hint: "After 3 or more late nights in a week.", group: "nudges" },
  { key: "mood", label: "Evening check-in", hint: "After 7 PM, ask how today was with five faces. A kind word back, or help planning tomorrow. Kept on this device for 7 days, never shared.", group: "checkin" },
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
    <>
      <Panel id="set-wellbeing" title="Today" description="Small, optional things to make the work feel lighter. Saved on this device only.">
        <div className="divide-y divide-border border-t border-border">{ROWS.filter((r) => r.group === "today").map(row)}</div>
      </Panel>
      <Panel id="set-nudges" title="Gentle nudges" description="At most one calm note a day on Today, always easy to dismiss.">
        <div className="divide-y divide-border border-t border-border">{ROWS.filter((r) => r.group === "nudges").map(row)}</div>
      </Panel>
      <Panel id="set-checkin" title="Check-in" description="Off unless you turn it on. Docket never labels how you feel or shares it.">
        <div className="divide-y divide-border border-t border-border">{ROWS.filter((r) => r.group === "checkin").map(row)}</div>
      </Panel>
      <p className="px-1 text-[13px] leading-relaxed text-foreground-muted">Going through something hard? You can call or text 988 any time (US), or text HOME to 741741. A trusted adult or your school counselor can help too.</p>
    </>
  );
}
