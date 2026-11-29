"use client";

import { DateTime } from "luxon";
import { CalendarDays, Clock, MapPin, ExternalLink, AlignLeft, X, Palette, Check, ClipboardCheck, ArrowUpRight, PenLine, Trash2 } from "@/components/icons";
import { useCourses } from "@/lib/hooks";
import { setEventColor, useEventColors } from "@/lib/event-colors";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useLastDefined } from "@/lib/use-last-defined";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import type { TimelineItem } from "@/components/calendar/day-view";
import { useHiddenEvents } from "@/components/calendar/hidden-events";

const PALETTE = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#0ea5e9", "#3b82f6", "#8b5cf6", "#ec4899", "#64748b"];

function duration(start: DateTime, end: DateTime) {
  const mins = Math.round(end.diff(start, "minutes").minutes);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ");
}

function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 shrink-0 text-foreground-subtle">{icon}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/**
 * Everything about one calendar item — an event (when, where, which
 * calendar, notes, its color) or an assignment (class, due time, status,
 * instructions, finish it or open it). Shown in the calendar's side panel,
 * or in a window on phones.
 */
export function ItemDetails({ item, onClose, title: Title = "h2" }: { item: TimelineItem; onClose?: () => void; title?: "h2" | typeof DialogTitle }) {
  const { courses } = useCourses();
  const custom = useEventColors();
  const picked = item.colorKey ? custom[item.colorKey] : undefined;
  const color = picked ?? item.color;
  const classes = courses.filter((c) => c.isActive && !c.archived);
  // A piece of an event that runs over midnight shows its real times.
  const start = item.whole?.start ?? item.start;
  const end = item.whole?.end ?? item.end;
  const multiDay = !start.hasSame(end.minus({ minutes: 1 }), "day");
  const opensIn = item.href?.includes("google.com") ? "Google Calendar" : item.href ? "Canvas" : null;
  const isHtml = item.description ? /<[a-z][\s\S]*>/i.test(item.description) : false;
  const due = item.due;
  const TitleTag = Title as React.ElementType;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Title, with a solid bar of the item's color beside it. */}
      <div className="relative flex shrink-0 gap-3 px-5 pb-3 pt-4">
        <span className="w-1.5 shrink-0 self-stretch rounded-full transition-colors duration-300" style={{ background: color }} />
        <div className="min-w-0 flex-1 pr-8">
          <span className="text-[12px] font-semibold text-foreground-subtle">{due ? "Assignment" : "Event"}</span>
          <TitleTag className={cn("text-[20px] font-semibold leading-snug tracking-tight text-foreground", due?.done && "line-through decoration-foreground-subtle")}>{item.title}</TitleTag>
        </div>
        {onClose && (
          <button onClick={onClose} aria-label="Close" className="glass-control right-4 top-4 flex size-8 items-center justify-center rounded-full text-foreground-subtle hover:text-foreground" style={{ position: "absolute" }}>
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pb-5 pt-1">
        {due ? (
          <>
            <Row icon={<Clock className="size-4" />}>
              <p className="text-[14px] font-medium text-foreground">Due {item.end.toFormat("cccc, LLLL d")}</p>
              <p className="text-[13px] text-foreground-muted">
                {item.end.toFormat("h:mm a")} · {item.end.toRelative()}
              </p>
            </Row>
            <Row icon={<CalendarDays className="size-4" />}>
              <p className="flex items-center gap-2 text-[14px] text-foreground">
                <span className="size-2.5 rounded-full" style={{ background: item.color }} />
                {item.source}
              </p>
            </Row>
            <Row icon={<ClipboardCheck className="size-4" />}>
              <p className={cn("text-[14px] font-medium", due.done ? "text-success" : "text-foreground")}>{due.done ? "Done" : "Still to do"}</p>
            </Row>
            {item.description && (
              <Row icon={<AlignLeft className="size-4" />}>
                <div className="canvas-content line-clamp-[10] text-[13px] leading-relaxed text-foreground-muted" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(item.description) }} />
              </Row>
            )}
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button
                onClick={due.onToggle}
                className={cn(
                  "flex h-10 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold transition-[filter,transform,scale,background-color] active:scale-[0.97]",
                  due.done ? "glass-control text-foreground-muted" : "bg-success text-white hover:brightness-105"
                )}
              >
                <Check className="size-4" /> {due.done ? "Mark not done" : "Mark done"}
              </button>
              <button
                onClick={due.onOpen}
                className="glass-tint flex h-10 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold text-accent-foreground transition-[filter,transform,scale] hover:brightness-105 active:scale-[0.97]"
              >
                Open <ArrowUpRight className="size-4" />
              </button>
            </div>
          </>
        ) : (
          <>
            <Row icon={<Clock className="size-4" />}>
              <p className="text-[14px] font-medium text-foreground">
                {item.allDay && multiDay ? `${start.toFormat("ccc, LLL d")} – ${end.toFormat("ccc, LLL d")}` : start.toFormat("cccc, LLLL d")}
              </p>
              <p className="text-[13px] text-foreground-muted">
                {item.allDay ? "All day" : `${start.toFormat("h:mm a")} – ${end.toFormat(multiDay ? "ccc h:mm a" : "h:mm a")} · ${duration(start, end)}`}
              </p>
            </Row>
            {item.location && (
              <Row icon={<MapPin className="size-4" />}>
                <a
                  href={/^https?:\/\//.test(item.location) ? item.location : `https://maps.google.com/?q=${encodeURIComponent(item.location)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[14px] font-medium text-foreground underline decoration-border-strong underline-offset-2 hover:decoration-accent"
                >
                  {item.location}
                </a>
              </Row>
            )}
            <Row icon={<CalendarDays className="size-4" />}>
              <p className="flex items-center gap-2 text-[14px] text-foreground">
                <span className="size-2.5 rounded-full" style={{ background: item.baseColor ?? item.color }} />
                {item.source}
              </p>
            </Row>
            {item.description && (
              <Row icon={<AlignLeft className="size-4" />}>
                {isHtml ? (
                  <div className="canvas-content text-[14px] leading-relaxed text-foreground-muted" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(item.description) }} />
                ) : (
                  <p className="whitespace-pre-line break-words text-[14px] leading-relaxed text-foreground-muted">{item.description}</p>
                )}
              </Row>
            )}
            {item.docket && (
              <button
                onClick={item.docket.onEdit}
                className="glass-tint mt-1 flex h-10 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-accent-foreground transition-[filter,transform,scale] hover:brightness-105 active:scale-[0.98]"
              >
                <PenLine className="size-4" /> Edit or delete
              </button>
            )}
            {item.colorKey && !item.docket && (
              <Row icon={<Palette className="size-4" />}>
                <p className="mb-2 text-[13px] text-foreground-muted">Color</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setEventColor(item.title, null)}
                    className={cn("h-6 rounded-full px-2 text-[12px] font-semibold transition-colors", !picked ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}
                  >
                    Auto
                  </button>
                  {PALETTE.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => setEventColor(item.title, hex)}
                      aria-label={`Use ${hex}`}
                      className="relative size-5 rounded-full transition-transform hover:scale-110 active:scale-95"
                      style={{ background: hex, boxShadow: picked === hex ? `0 0 0 2px var(--background), 0 0 0 3.5px ${hex}` : undefined }}
                    />
                  ))}
                </div>
                {classes.length > 0 && (
                  <select
                    value={classes.find((c) => c.color === picked)?.id ?? ""}
                    onChange={(e) => {
                      const c = classes.find((x) => x.id === e.target.value);
                      if (c) setEventColor(item.title, c.color);
                    }}
                    className="glass-field mt-2 h-8 w-full cursor-pointer rounded-[10px] px-2.5 text-[13px] text-foreground outline-none"
                  >
                    <option value="">Match a class color…</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
                <p className="mt-1.5 text-[11px] text-foreground-subtle">Applies to every &ldquo;{item.title}&rdquo;.</p>
              </Row>
            )}
            {item.external && <RemoveEvent item={item} external={item.external} onDone={onClose} />}
            {item.href && (
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="glass-tint mt-1 flex h-10 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-accent-foreground transition-[filter,transform,scale] hover:brightness-105 active:scale-[0.98]"
              >
                Open in {opensIn} <ExternalLink className="size-4" />
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Take a Google, Canvas or linked-calendar event off the Docket calendar
 * (it stays in the original calendar). Repeating events can go all at once. */
function RemoveEvent({ item, external, onDone }: { item: TimelineItem; external: { key: string; titleKey: string }; onDone?: () => void }) {
  const { hide } = useHiddenEvents();
  return (
    <div className="flex flex-col items-center gap-1 pt-1">
      <button
        onClick={() => {
          void hide({ key: external.key, title: item.title, source: item.source });
          onDone?.();
        }}
        className="flex h-9 w-full items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-danger transition-colors hover:bg-danger/10"
      >
        <Trash2 className="size-4" /> Remove from Docket
      </button>
      <button
        onClick={() => {
          void hide({ key: external.titleKey, title: item.title, source: item.source }, true);
          onDone?.();
        }}
        className="max-w-full truncate px-2 text-[12px] font-medium text-foreground-subtle transition-colors hover:text-foreground"
      >
        Remove every &ldquo;{item.title}&rdquo;
      </button>
    </div>
  );
}

/** Phones: the same details in a window. */
export function EventDetailDialog({ item, onClose }: { item: TimelineItem | null; onClose: () => void }) {
  // Keep the content on screen while the window animates closed.
  const shown = useLastDefined(item);
  return (
    <Dialog open={!!item} onOpenChange={(v) => !v && onClose()}>
      <DialogContent showClose={false} className="flex max-h-[min(720px,calc(100dvh-2rem))] max-w-md flex-col gap-0 overflow-hidden p-0">
        {shown && <ItemDetails item={shown} onClose={onClose} title={DialogTitle} />}
      </DialogContent>
    </Dialog>
  );
}
