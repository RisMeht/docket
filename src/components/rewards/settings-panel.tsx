"use client";

function Row({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-foreground">{title}</p>
        <p className="text-[13px] leading-snug text-foreground-muted">{hint}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

import { Switch } from "@/components/ui/switch";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { useRewards } from "@/lib/use-rewards";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";

/** Rewards preferences: on or off, how the Today card looks, calm mode.
 * Used on the Rewards page and in Settings. */
export function RewardsSettings({ hideMain = false }: { hideMain?: boolean } = {}) {
  const r = useRewards();
  const [widgets, setWidgets] = useDashboardWidgets();
  if (r.shared) return <p className="text-[13px] text-foreground-muted">Rewards are for your own workspace.</p>;
  return (
    <div className="divide-y divide-border">
      {!hideMain && <Row title="Rewards" hint="XP, streaks, gems and the shop. Turn off to hide all of it and just use Docket as a planner. Your progress is kept.">
        <Switch checked={r.enabled} onCheckedChange={(v) => void r.setPrefs({ enabled: v })} aria-label="Rewards" />
      </Row>}
      {r.enabled && (
        <>
          <Row title="Progress card on Today" hint="Show your level and streak under the greeting.">
            <Switch checked={widgets.progress} onCheckedChange={(v) => setWidgets({ progress: v })} aria-label="Progress card on Today" />
          </Row>
          {widgets.progress && (
            <Row title="Card size" hint="Full shows the week and quests; compact is one line.">
              <SlidingSegment
                size="sm"
                value={r.prefs.widget}
                onChange={(v) => void r.setPrefs({ widget: v })}
                options={[
                  { value: "full", label: "Full" },
                  { value: "compact", label: "Compact" },
                ]}
              />
            </Row>
          )}
          <Row title="Calm mode" hint="Still avatar frames and no sounds.">
            <Switch checked={r.prefs.calm} onCheckedChange={(v) => void r.setPrefs({ calm: v })} aria-label="Calm mode" />
          </Row>
        </>
      )}
    </div>
  );
}
