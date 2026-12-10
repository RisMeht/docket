"use client";

import { usePromptTurn } from "@/lib/prompt-queue";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Fluent } from "@/components/rewards/fluent";
import { HolidayGlyph } from "@/components/rewards/holiday-art";
import { dropScene } from "@/components/rewards/holiday-event/event-shop";
import { HOLIDAY_DROPS, liveHolidayDrop } from "@/lib/rewards/catalog";
import { HOLIDAY } from "@/lib/rewards/holiday";
import { HOLIDAY_EVENT } from "@/lib/rewards/holiday-event";
import { useRewards } from "@/lib/use-rewards";

const KEY = "docket-holiday-26-welcome";
const EVENT_KEY = "docket-holiday-event-26-welcome";

/**
 * Once per account (event) or device (season): the holiday announcement.
 * Holiday event accounts get the event's own; everyone else the season's.
 * One currency in both: gems.
 */
export function HolidayWelcome() {
  const r = useRewards();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const event = !!r.event;
  const on = r.enabled && !!r.holiday && !r.holiday.over;
  const key = event ? EVENT_KEY : KEY;
  const already = event && r.event?.welcomed;
  const turn = usePromptTurn("holiday-welcome", on && open, "nice");
  useEffect(() => {
    if (!on || already) return;
    let seen = true;
    try {
      seen = localStorage.getItem(key) === "1";
    } catch {}
    if (seen) return;
    const t = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(t);
  }, [on, key, already]);
  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(key, "1");
    } catch {}
    if (event) void r.eventSeen({ welcomed: true });
  };
  if (!on) return null;
  const drop = liveHolidayDrop();
  const next = HOLIDAY_DROPS.find((d) => d.week === (drop?.week ?? 0) + 1);
  return (
    <Dialog open={turn} onOpenChange={(v) => !v && close()}>
      {event ? (
        <DialogContent className="max-w-md overflow-hidden p-0 text-center">
          <div className="relative h-[168px] bg-cover bg-center" style={{ backgroundImage: `url(${dropScene(drop)})` }}>
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[var(--surface)] via-transparent to-transparent" />
          </div>
          <div className="-mt-6 flex flex-col gap-3 px-5 pb-5">
            <DialogTitle className="relative text-[28px] tracking-[-0.03em]">The Holiday event is here</DialogTitle>
            <DialogDescription className="text-[15px] leading-relaxed">Until January 4. Real work, a little game and a new drop every week, all paid in gems.</DialogDescription>
            <ul className="flex flex-col gap-1.5 text-left text-[14px] text-foreground">
              <Row art="wrapped-gift" title="Gift Rush" line={`30 seconds of catching gifts. Golden stars score big. Up to ${HOLIDAY_EVENT.gameCap} gems a day.`} />
              <Row art="christmas-tree" title="A limited drop every Monday" line={drop ? `${drop.name} is out now${next ? `, ${next.name} next` : ""}. Four pieces each, gone after a week.` : "Four new pieces each week, gone after a week."} />
              <Row art="glowing-star" title="Event quests" line={`Three more a day, ${HOLIDAY_EVENT.perEventQuest} gems each, and they always fit your day.`} />
              <Row art="snowman" title="Profile pictures are back" line="Wear any picture you own instead of your character." />
            </ul>
            <div className="mt-1 flex gap-2">
              <button type="button" onClick={close} className="h-11 flex-1 rounded-full bg-overlay-hover text-[15px] font-semibold text-foreground hover:bg-overlay-hover-strong">Later</button>
              <button type="button" onClick={() => { close(); router.push("/rewards?tab=event"); }} className="glass-tint h-11 flex-1 rounded-full text-[15px] font-semibold text-accent-foreground">Let&apos;s go</button>
            </div>
          </div>
        </DialogContent>
      ) : (
        <DialogContent className="max-w-md text-center">
          <div className="mx-auto flex -space-x-3 pt-2">
            {(["candycane", "gift", "snowman"] as const).map((a, i) => (
              <span key={a} className="grid size-16 place-items-center rounded-full bg-gradient-to-br from-rose-100 to-rose-300 shadow-sm ring-4 ring-[var(--surface)]" style={{ transform: `rotate(${(i - 1) * 8}deg)` }}>
                <HolidayGlyph art={a} className="size-11" />
              </span>
            ))}
          </div>
          <DialogTitle className="mt-3 text-[26px]">Happy holidays</DialogTitle>
          <DialogDescription className="text-[15px] leading-relaxed">
            Until Jan 4, every day you finish something pays {HOLIDAY.perDay * HOLIDAY.rate} extra gems, more on bigger days. Holiday pieces are in Style. Open an advent door each day until the 24th, and try the Christmas Eve background.
          </DialogDescription>
          <ul className="mt-2 flex flex-col gap-1.5 text-left text-[14px] text-foreground">
            <li className="rounded-[14px] bg-overlay-hover px-3.5 py-2.5"><b>Invite a friend:</b> double gems, plus a Gift box icon and 200 more gems for you both.</li>
            <li className="rounded-[14px] bg-overlay-hover px-3.5 py-2.5"><b>Let it snow:</b> turn on gentle snow on the Holidays page.</li>
          </ul>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={close} className="h-11 flex-1 rounded-full bg-overlay-hover text-[15px] font-semibold text-foreground hover:bg-overlay-hover-strong">Later</button>
            <button type="button" onClick={() => { close(); router.push("/rewards?tab=advent"); }} className="glass-tint h-11 flex-1 rounded-full text-[15px] font-semibold text-accent-foreground">Open Holidays</button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

function Row({ art, title, line }: { art: string; title: string; line: string }) {
  return (
    <li className="flex items-center gap-3 rounded-[16px] bg-overlay-hover px-3 py-2.5">
      <Fluent name={art} className="size-9 shrink-0" />
      <span className="min-w-0">
        <b className="block text-[14px]">{title}</b>
        <span className="block text-[13px] leading-snug text-foreground-muted">{line}</span>
      </span>
    </li>
  );
}
