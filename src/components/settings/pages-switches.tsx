"use client";

import { Switch } from "@/components/ui/switch";
import { useDisplayPreferences } from "@/lib/display-prefs";
import { EXTRA_PAGES } from "@/lib/extra-pages";

/** Settings > Features: the extra pages, each on by default. Off takes the
 * page out of More, search and the sidebar (links to it still work). */
export function PagesSwitches() {
  const [display, setDisplay] = useDisplayPreferences();
  const hidden = display.hiddenPages;
  return (
    <div className="divide-y divide-border">
      {EXTRA_PAGES.map((p) => {
        const on = !hidden.includes(p.id);
        return (
          <label key={p.id} className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium text-foreground">{p.label}</span>
              <span className="block text-[12px] leading-relaxed text-foreground-subtle">{p.hint}</span>
            </span>
            <Switch
              checked={on}
              aria-label={p.label}
              onCheckedChange={(v) => setDisplay({ hiddenPages: v ? hidden.filter((x) => x !== p.id) : [...hidden, p.id] })}
            />
          </label>
        );
      })}
    </div>
  );
}
