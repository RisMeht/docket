"use client";

import useSWR from "swr";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { fetcher } from "@/lib/types";
import { NOTIFY_KINDS, type NotifyPrefs } from "@/lib/notify-kinds";

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const label = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;

/** What Docket notifies about, and quiet hours. Applies to push and the bell. */
export function NotifyPrefsPanel() {
  const { data, mutate } = useSWR<{ prefs: NotifyPrefs }>("/api/user/notify-prefs", fetcher, { revalidateOnFocus: false });
  const prefs = data?.prefs;

  async function save(patch: Partial<NotifyPrefs>) {
    if (!prefs) return;
    void mutate({ prefs: { ...prefs, ...patch } }, { revalidate: false });
    const res = await fetch("/api/user/notify-prefs", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }).catch(() => null);
    if (!res?.ok) {
      toast.error("Couldn't save that. Try again.");
      void mutate();
    }
  }

  if (!prefs) return <div className="h-48 animate-pulse rounded-[14px] bg-overlay-hover" />;
  const quiet = prefs.quietStart != null && prefs.quietEnd != null;
  const select = "glass-field h-9 rounded-[10px] px-2.5 text-[13.5px] outline-none";

  return (
    <div className="divide-y divide-border border-t border-border">
      {NOTIFY_KINDS.map((k) => (
        <div key={k.key} className="flex items-center gap-3.5 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-medium text-foreground">{k.title}</span>
            <span className="block text-[12px] leading-relaxed text-foreground-subtle">{k.desc}</span>
          </span>
          <Switch checked={prefs[k.key]} onCheckedChange={(v) => void save({ [k.key]: v })} aria-label={k.title} />
        </div>
      ))}
      <div className="py-3">
        <div className="flex items-center gap-3.5">
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-medium text-foreground">Quiet hours</span>
            <span className="block text-[12px] leading-relaxed text-foreground-subtle">No pushes during this window. Everything still waits in the bell.</span>
          </span>
          <Switch checked={quiet} onCheckedChange={(v) => void save(v ? { quietStart: 22, quietEnd: 7 } : { quietStart: null, quietEnd: null })} aria-label="Quiet hours" />
        </div>
        {quiet && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-foreground-muted">
            From
            <select className={select} value={prefs.quietStart ?? 22} onChange={(e) => void save({ quietStart: Number(e.target.value) })}>
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {label(h)}
                </option>
              ))}
            </select>
            until
            <select className={select} value={prefs.quietEnd ?? 7} onChange={(e) => void save({ quietEnd: Number(e.target.value) })}>
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {label(h)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
}
