"use client";

import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useChristmas } from "@/lib/use-christmas";
import { playRewardSound } from "@/lib/rewards/sounds";
import { playFx } from "@/lib/rewards/fx";
import { cn } from "@/lib/utils";

/** A little tree; its lights come on with Christmas mode. */
function TreeIcon({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[19px]" aria-hidden>
      <path d="M12 2.5 L16 8 H14 L18 13.5 H15.5 L19.5 19 H4.5 L8.5 13.5 H6 L10 8 H8Z" fill={lit ? "#16a34a" : "none"} stroke={lit ? "#15803d" : "currentColor"} strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="10.6" y="19" width="2.8" height="3" rx=".6" fill={lit ? "#7c4a2d" : "currentColor"} />
      {lit && (
        <>
          <circle cx="10" cy="11" r="1.1" fill="#fde047" className="xmas-icon-bulb" />
          <circle cx="14.4" cy="14.6" r="1.1" fill="#f87171" className="xmas-icon-bulb" style={{ animationDelay: ".4s" }} />
          <circle cx="9.4" cy="16.6" r="1.1" fill="#60a5fa" className="xmas-icon-bulb" style={{ animationDelay: ".8s" }} />
          <path d="M12 .6 l.7 1.5 1.6.2 -1.2 1.1 .3 1.6 -1.4 -.8 -1.4 .8 .3 -1.6 -1.2 -1.1 1.6 -.2z" fill="#fbbf24" />
        </>
      )}
    </svg>
  );
}

/**
 * Christmas mode in one tap, from the top bar (only during the holidays).
 * The big switch turns everything on; the rows below pick the background,
 * the jingle and the snow on their own.
 */
export function ChristmasButton() {
  const x = useChristmas();
  const [open, setOpen] = useState(false);
  if (!x.season) return null;
  const turn = (v: boolean, el?: Element | null) => {
    void x.set(v);
    if (v) {
      playRewardSound("sound-jingle");
      const b = el?.getBoundingClientRect();
      if (b) playFx("fx-snowfall", b.left + b.width / 2, b.top + b.height / 2);
    }
  };
  const row = "flex items-center justify-between gap-3 rounded-[14px] px-3 py-2.5";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={x.on ? "Christmas mode is on" : "Turn on Christmas mode"}
          title="Christmas mode"
          className={cn("relative grid size-9 place-items-center rounded-full transition-[background-color,scale] active:scale-95", x.on ? "bg-[#16a34a]/12 text-[#15803d] hover:bg-[#16a34a]/20" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}
        >
          <TreeIcon lit={x.on} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[300px] p-2">
        <div className={cn("rounded-[16px] p-3", x.on ? "xmas-card" : "bg-overlay-hover")}>
          <div className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-[16px] font-semibold text-foreground">Christmas mode</span>
              <span className="block text-[13px] text-foreground-muted">{x.on ? "Merry everything! Until Jan 4." : "Lights, snow, jingles and a Christmas Eve background."}</span>
            </span>
            <Switch checked={x.on} onCheckedChange={(v) => turn(v, document.activeElement)} aria-label="Christmas mode" />
          </div>
        </div>
        <div className={cn("mt-1 flex flex-col transition-opacity", !x.on && "pointer-events-none opacity-40")}>
          <label className={row}>
            <span>
              <span className="block text-[14px] font-semibold text-foreground">Christmas Eve background</span>
              <span className="block text-[12px] text-foreground-muted">Your own comes back when you turn it off.</span>
            </span>
            <Switch checked={x.scene} onCheckedChange={(v) => void x.setScene(v)} aria-label="Christmas Eve background" />
          </label>
          <label className={row}>
            <span>
              <span className="block text-[14px] font-semibold text-foreground">Jingle bells</span>
              <span className="block text-[12px] text-foreground-muted">When you check something off.</span>
            </span>
            <Switch checked={x.sound} onCheckedChange={(v) => { void x.setSound(v); if (v) playRewardSound("sound-jingle"); }} aria-label="Jingle bells" />
          </label>
          <label className={row}>
            <span>
              <span className="block text-[14px] font-semibold text-foreground">Snow</span>
              <span className="block text-[12px] text-foreground-muted">Over any background.</span>
            </span>
            <Switch checked={x.snow || x.scene} disabled={x.scene} onCheckedChange={(v) => void x.setSnow(v)} aria-label="Snow" />
          </label>
        </div>
      </PopoverContent>
    </Popover>
  );
}
