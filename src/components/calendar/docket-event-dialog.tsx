"use client";

import { useState } from "react";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Loader2, MapPin, AlignLeft, Trash2 } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useDocketEvents, type DocketEventDTO } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const COLORS = ["#3b82f6", "#8b5cf6", "#ec4899", "#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#64748b"];

interface Draft {
  title: string;
  date: string;
  endDate: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string;
  notes: string;
  color: string;
}

function draftFrom(tz: string, event: DocketEventDTO | null, at: DateTime | null): Draft {
  if (event) {
    const s = DateTime.fromISO(event.startAt).setZone(tz);
    const e = DateTime.fromISO(event.endAt).setZone(tz);
    return {
      title: event.title,
      date: s.toISODate()!,
      endDate: (event.allDay ? e.minus({ minutes: 1 }) : e).toISODate()!,
      start: s.toFormat("HH:mm"),
      end: e.toFormat("HH:mm"),
      allDay: event.allDay,
      location: event.location ?? "",
      notes: event.notes ?? "",
      color: event.color ?? COLORS[0],
    };
  }
  const s = (at ?? DateTime.now().setZone(tz).plus({ hours: 1 }).startOf("hour")).setZone(tz);
  const e = s.plus({ hours: 1 });
  return { title: "", date: s.toISODate()!, endDate: s.toISODate()!, start: s.toFormat("HH:mm"), end: e.toFormat("HH:mm"), allDay: false, location: "", notes: "", color: COLORS[0] };
}

/**
 * New / edit event, stored in Docket (the school blocks writing to Google
 * Calendar). Opened from the calendar's New event button, a click on an
 * empty slot, or Edit on one of your events.
 */
export function DocketEventDialog({
  open,
  onOpenChange,
  tz,
  event,
  at,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  tz: string;
  event: DocketEventDTO | null;
  at: DateTime | null;
}) {
  const { mutate, enabled } = useDocketEvents();
  const [d, setD] = useState<Draft>(() => draftFrom(tz, event, at));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Fresh form each time it opens (reset while rendering, not in an effect).
  // The event is captured when the window opens, so deleting it doesn't
  // flip the closing window back to "New event".
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const [editing, setEditing] = useState<DocketEventDTO | null>(event);
  const key = open ? (event?.id ?? `new:${at?.toISO() ?? ""}`) : null;
  if (key !== openedFor) {
    setOpenedFor(key);
    if (open) {
      setD(draftFrom(tz, event, at));
      setEditing(event);
    }
  }
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function save() {
    const startAt = d.allDay ? DateTime.fromISO(d.date, { zone: tz }).startOf("day") : DateTime.fromISO(`${d.date}T${d.start}`, { zone: tz });
    let endAt = d.allDay ? DateTime.fromISO(d.endDate || d.date, { zone: tz }).plus({ days: 1 }).startOf("day") : DateTime.fromISO(`${d.date}T${d.end}`, { zone: tz });
    if (!d.allDay && endAt <= startAt) endAt = endAt.plus({ days: 1 });
    if (!startAt.isValid || !endAt.isValid) return toast.error("Check the date and times");
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/events/${editing.id}` : "/api/events", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: d.title,
          startAt: startAt.toISO(),
          endAt: endAt.toISO(),
          allDay: d.allDay,
          location: d.location.trim() || null,
          notes: d.notes.trim() || null,
          color: d.color,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't save the event");
      await mutate();
      toast.success(editing ? "Event updated" : "Event added");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save the event");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!editing) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/events/${editing.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Couldn't delete it");
      await mutate();
      toast.success("Event deleted");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete it");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md overflow-hidden p-0">
        <div className="h-1.5 w-full transition-colors duration-300" style={{ background: d.color }} />
        <div className="flex flex-col gap-4 px-6 pb-6 pt-5">
          <div>
            <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em]">{editing ? "Edit event" : "New event"}</DialogTitle>
            <DialogDescription className="mt-0.5 text-[13px]">Saved in Docket and shown on your calendar.</DialogDescription>
          </div>

          {!enabled ? (
            <p className="rounded-[14px] bg-overlay-hover px-4 py-3.5 text-[13px] leading-relaxed text-foreground-muted">
              Events turn on after a quick server update. Everything else on your calendar works as usual.
            </p>
          ) : (
            <>
              <Input value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="What's happening?" autoFocus className="h-11 text-[15px]" />

              <div className="flex items-center justify-between rounded-[14px] bg-overlay-hover px-3.5 py-2.5">
                <span className="text-[13.5px] font-medium text-foreground">All day</span>
                <Switch checked={d.allDay} onCheckedChange={(v) => set("allDay", v)} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="mb-1.5 block">{d.allDay ? "Starts" : "Date"}</Label>
                  <Input type="date" value={d.date} onChange={(e) => setD((x) => ({ ...x, date: e.target.value, endDate: x.endDate < e.target.value ? e.target.value : x.endDate }))} />
                </div>
                {d.allDay ? (
                  <div>
                    <Label className="mb-1.5 block">Ends</Label>
                    <Input type="date" value={d.endDate} min={d.date} onChange={(e) => set("endDate", e.target.value)} />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="mb-1.5 block">From</Label>
                      <Input type="time" value={d.start} onChange={(e) => set("start", e.target.value)} />
                    </div>
                    <div>
                      <Label className="mb-1.5 block">To</Label>
                      <Input type="time" value={d.end} onChange={(e) => set("end", e.target.value)} />
                    </div>
                  </div>
                )}
              </div>

              <label className="glass-field flex items-center gap-2.5 rounded-[12px] px-3">
                <MapPin className="size-4 shrink-0 text-foreground-subtle" />
                <input value={d.location} onChange={(e) => set("location", e.target.value)} placeholder="Location" className="h-10 min-w-0 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-foreground-subtle" />
              </label>
              <label className="glass-field flex items-start gap-2.5 rounded-[12px] px-3 py-2.5">
                <AlignLeft className="mt-0.5 size-4 shrink-0 text-foreground-subtle" />
                <textarea value={d.notes} onChange={(e) => set("notes", e.target.value)} rows={2} placeholder="Notes" className="field-sizing-content min-h-6 w-full resize-none bg-transparent text-[14px] text-foreground outline-none placeholder:text-foreground-subtle" />
              </label>

              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set("color", c)}
                    aria-label={`Color ${c}`}
                    className={cn("size-7 rounded-full transition-transform duration-200 hover:scale-110", d.color === c && "scale-110")}
                    style={{ background: c, boxShadow: d.color === c ? `0 0 0 2px var(--background), 0 0 0 3.5px ${c}` : undefined }}
                  />
                ))}
              </div>
            </>
          )}

          <div className="mt-1 flex items-center gap-2">
            {editing && enabled && (
              <Button variant="ghost" className="text-danger hover:text-danger" onClick={remove} disabled={deleting}>
                {deleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                Delete
              </Button>
            )}
            <span className="flex-1" />
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            {enabled && (
              <Button onClick={save} disabled={saving || !d.title.trim()}>
                {saving && <Loader2 className="size-3.5 animate-spin" />}
                {editing ? "Save" : "Add event"}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
