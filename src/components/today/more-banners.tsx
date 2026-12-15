"use client";

import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ChevronDown, X } from "@/components/icons";
import { Collapse } from "@/components/motion/presence";
import { useBootRaw } from "@/components/boot-provider";
import { BANNERS, MORE_HIDDEN_KEY, expandBanners, moreHidden, useWaitingBanners } from "@/lib/today-banners";

const nextMidnight = () => {
  const d = new Date();
  d.setHours(24, 0, 0, 0);
  return d.getTime();
};

/** The banners that didn't get Today's one place, as one quiet line:
 * tap to see them, or put it away until tomorrow. */
export function MoreBanners() {
  const waiting = useWaitingBanners();
  const raw = useBootRaw(MORE_HIDDEN_KEY);
  // Read once (boot cookie on the server, the same value on the client).
  const [hidden, setHidden] = useState(() => moreHidden(raw, Date.now()));
  const show = waiting.length > 0 && !hidden;
  return (
    <AnimatePresence initial={false}>
      {show && (
        <Collapse key="more">
          <div className="mt-3 flex items-center gap-1 rounded-full border border-border/60 bg-surface/50 py-1 pl-1 pr-1">
            <button
              type="button"
              onClick={expandBanners}
              className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-full px-3 text-left text-[13px] text-foreground-muted transition-colors hover:bg-overlay-hover"
            >
              <span className="shrink-0 font-semibold text-foreground">{waiting.length} more</span>
              <span className="truncate">{waiting.map((k) => BANNERS[k].label).join(" · ")}</span>
              <ChevronDown className="ml-auto size-3.5 shrink-0" />
            </button>
            <button
              type="button"
              aria-label="Hide until tomorrow"
              title="Hide until tomorrow"
              onClick={() => {
                setHidden(true);
                try { localStorage.setItem(MORE_HIDDEN_KEY, String(nextMidnight())); } catch { /* fine */ }
              }}
              className="hit-44 grid size-8 shrink-0 place-items-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </Collapse>
      )}
    </AnimatePresence>
  );
}
