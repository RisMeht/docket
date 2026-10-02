"use client";

import { DateTime } from "luxon";
import { CalendarDays, Clock, MapPin, ExternalLink, AlignLeft, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useLastDefined } from "@/lib/use-last-defined";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import type { TimelineItem } from "@/components/calendar/day-view";

function duration(start: DateTime, end: DateTime) {
  const mins = Math.round(end.diff(start, "minutes").minutes);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ");
}

/** A closer look at one event: when, where, which calendar, and the notes. */
export function EventDetailDialog({ item, onClose }: { item: TimelineItem | null; onClose: () => void }) {
  // Keep the content on screen while the window animates closed.
  const shown = useLastDefined(item);
  const multiDay = shown && !shown.start.hasSame(shown.end.minus({ minutes: 1 }), "day");
  const opensIn = shown?.href?.includes("google.com") ? "Google Calendar" : shown?.href ? "Canvas" : null;
  const isHtml = shown?.description ? /<[a-z][\s\S]*>/i.test(shown.description) : false;

  return (
    <Dialog open={!!item} onOpenChange={(v) => !v && onClose()}>
      <DialogContent showClose={false} className="max-w-md gap-0 overflow-hidden p-0">
        {shown && (
          <>
            {/* A wash of the calendar's color, like the event block itself. */}
            <div className="relative px-5 pb-4 pt-5" style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${shown.color} 26%, transparent), transparent 75%)` }}>
              <button onClick={onClose} aria-label="Close" className="glass-control absolute right-4 top-4 flex size-8 items-center justify-center rounded-full text-foreground-subtle hover:text-foreground" style={{ position: "absolute" }}>
                <X className="size-3.5" />
              </button>
              <span className="mb-3 block h-1.5 w-12 rounded-full" style={{ background: shown.color }} />
              <DialogTitle className="pr-10 text-[21px] font-semibold leading-snug tracking-tight">{shown.title}</DialogTitle>
            </div>

            <div className="flex flex-col gap-3.5 px-5 pb-5 pt-1">
              <Row icon={<Clock className="size-4" />}>
                <p className="text-[14px] font-medium text-foreground">
                  {shown.allDay
                    ? multiDay
                      ? `${shown.start.toFormat("ccc, LLL d")} – ${shown.end.toFormat("ccc, LLL d")}`
                      : shown.start.toFormat("cccc, LLLL d")
                    : shown.start.toFormat("cccc, LLLL d")}
                </p>
                <p className="text-[13px] text-foreground-muted">
                  {shown.allDay ? "All day" : `${shown.start.toFormat("h:mm a")} – ${shown.end.toFormat(multiDay ? "ccc h:mm a" : "h:mm a")} · ${duration(shown.start, shown.end)}`}
                </p>
              </Row>

              {shown.location && (
                <Row icon={<MapPin className="size-4" />}>
                  <a
                    href={/^https?:\/\//.test(shown.location) ? shown.location : `https://maps.google.com/?q=${encodeURIComponent(shown.location)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[14px] font-medium text-foreground underline decoration-border-strong underline-offset-2 hover:decoration-accent"
                  >
                    {shown.location}
                  </a>
                </Row>
              )}

              <Row icon={<CalendarDays className="size-4" />}>
                <p className="flex items-center gap-2 text-[14px] text-foreground">
                  <span className="size-2.5 rounded-full" style={{ background: shown.color }} />
                  {shown.source}
                </p>
              </Row>

              {shown.description && (
                <Row icon={<AlignLeft className="size-4" />}>
                  {isHtml ? (
                    <div className="canvas-content max-h-56 overflow-y-auto text-[13.5px] leading-relaxed text-foreground-muted" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(shown.description) }} />
                  ) : (
                    <p className="max-h-56 overflow-y-auto whitespace-pre-line text-[13.5px] leading-relaxed text-foreground-muted">{shown.description}</p>
                  )}
                </Row>
              )}

              {shown.href && (
                <a
                  href={shown.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-tint mt-1 flex h-10 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-[0.98]"
                >
                  Open in {opensIn} <ExternalLink className="size-4" />
                </a>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 shrink-0 text-foreground-subtle">{icon}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
