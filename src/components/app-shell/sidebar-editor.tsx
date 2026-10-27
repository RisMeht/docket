"use client";

import { useState, type ReactNode } from "react";
import { motion, Reorder, useDragControls, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUp, GripVertical, Plus, X, Search, Sun, CalendarRange, Mail, Flame, GraduationCap, StickyNote, Star, AlertTriangle, CheckCircle2, Folder, History, CalendarClock, BarChart3, EyeOff, Sparkles } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Switch } from "@/components/ui/switch";
import { useSidebarPreferences } from "@/lib/sidebar-prefs";
import { DEFAULT_SIDEBAR, SIDEBAR_PAGES, moveSidebarItem, orderSidebarClasses } from "@/lib/sidebar-settings";

export const SIDEBAR_ICONS = { sun: Sun, calendar: CalendarRange, mail: Mail, flame: Flame, grades: GraduationCap, notes: StickyNote, star: Star, alert: AlertTriangle, check: CheckCircle2, folder: Folder, history: History, clock: CalendarClock, chart: BarChart3, hidden: EyeOff, sparkles: Sparkles };

function SortRow({ id, label, children, up, down, remove }: { id: string; label: string; children: ReactNode; up?: () => void; down?: () => void; remove?: () => void }) {
  const controls = useDragControls();
  const reduced = useReducedMotion();
  return <Reorder.Item value={id} dragListener={false} dragControls={controls} layout="position" transition={reduced ? { duration: 0 } : { type: "spring", bounce: 0, duration: .32 }} className="glass-control relative flex min-w-0 items-center gap-2 rounded-2xl px-2 py-2" style={{ position: "relative" }}>
    <button type="button" aria-label={`Drag ${label}`} title="Drag to reorder, or use the arrow buttons" onPointerDown={event => controls.start(event)} className="flex size-9 shrink-0 touch-none items-center justify-center rounded-full text-foreground-subtle hover:bg-overlay-hover focus-visible:ring-2 focus-visible:ring-accent"><GripVertical className="size-4" /></button>
    {children}
    <div className="ml-auto flex shrink-0 items-center">
      <button type="button" aria-label={`Move ${label} up`} disabled={!up} onClick={up} className="flex size-8 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover disabled:opacity-25"><ArrowUp className="size-3.5" /></button>
      <button type="button" aria-label={`Move ${label} down`} disabled={!down} onClick={down} className="flex size-8 items-center justify-center rounded-full text-foreground-muted hover:bg-overlay-hover disabled:opacity-25"><ArrowDown className="size-3.5" /></button>
      {remove && <button type="button" aria-label={`Remove ${label} from sidebar`} onClick={remove} className="flex size-8 items-center justify-center rounded-full text-foreground-subtle hover:bg-overlay-hover hover:text-foreground"><X className="size-3.5" /></button>}
    </div>
  </Reorder.Item>;
}

export function SidebarEditor({ open, onOpenChange, courses, showRewards }: { open: boolean; onOpenChange: (open: boolean) => void; courses: { id: string; name: string; courseCode: string | null; color: string }[]; showRewards: boolean }) {
  const [prefs, update] = useSidebarPreferences();
  const [section, setSection] = useState<"shortcuts" | "classes">("shortcuts");
  const [announcement, setAnnouncement] = useState("");
  const [query, setQuery] = useState("");
  const ordered = orderSidebarClasses(courses, prefs.classOrder);
  const classIds = ordered.map(course => course.id);
  const reordered = () => setAnnouncement("Sidebar order updated.");
  const move = (from: number, to: number) => { const label = section === "shortcuts" ? SIDEBAR_PAGES.find(page => page.id === prefs.shortcuts[from])!.label : ordered[from].courseCode || ordered[from].name; update(section === "shortcuts" ? { shortcuts: moveSidebarItem(prefs.shortcuts, from, to) } : { classOrder: moveSidebarItem(classIds, from, to) }); setAnnouncement(`${label} moved to position ${to + 1}.`); };
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent style={{ overflow: "clip" }} className="flex max-h-[min(800px,calc(100dvh-2rem))] max-w-3xl flex-col overflow-hidden p-0">
      <header className="shrink-0 px-5 pb-4 pt-5 sm:px-6">
        <DialogTitle className="pr-10 text-[24px]">Your sidebar, your way.</DialogTitle>
        <DialogDescription className="mt-2 pr-4">Keep the pages you use. Put them in the order that feels right.</DialogDescription>
        <div className="mt-5"><SlidingSegment value={section} onChange={setSection} options={[{ value: "shortcuts", label: "Shortcuts" }, { value: "classes", label: "Classes" }]} /></div>
      </header>
      <motion.div layoutScroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">
        <p className="mb-4 text-[13px] text-foreground-muted">Drag the handles, or use the arrows to move things.</p>
        {section === "shortcuts" ? <div className="grid items-start gap-6 sm:grid-cols-2">
          <section className="min-w-0"><h3 className="mb-3 text-[14px] font-semibold">In your sidebar</h3>
            <Reorder.Group axis="y" values={prefs.shortcuts} onReorder={shortcuts => { update({ shortcuts }); reordered(); }} className="space-y-2" aria-label="Sidebar shortcuts">
              {prefs.shortcuts.map((id, index) => { const page = SIDEBAR_PAGES.find(page => page.id === id)!; const Icon = SIDEBAR_ICONS[page.icon]; return <SortRow key={id} id={id} label={page.label} up={index ? () => move(index, index - 1) : undefined} down={index < prefs.shortcuts.length - 1 ? () => move(index, index + 1) : undefined} remove={id === "today" ? undefined : () => { update({ shortcuts: prefs.shortcuts.filter(item => item !== id) }); setAnnouncement(`${page.label} removed. It is still available in More.`); }}><Icon className="size-4 shrink-0 text-accent" /><span className="min-w-0 flex-1 truncate text-[13px] font-medium" title={page.label}>{page.label}{id === "rewards" && !showRewards && <span className="ml-1 text-[11px] text-foreground-subtle">(off)</span>}</span></SortRow>; })}
            </Reorder.Group>
            <p className="mt-3 text-[12px] leading-relaxed text-foreground-subtle">Today stays as your way home. More and Settings stay at the bottom.</p>
          </section>
          <section className="min-w-0"><h3 className="mb-3 text-[14px] font-semibold">Add a shortcut</h3>
            <label className="glass-field mb-2 flex min-h-10 items-center gap-2 rounded-full px-3"><Search className="size-3.5 shrink-0 text-foreground-subtle" /><input type="search" aria-label="Find a shortcut" placeholder="Find a page" value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent py-2 text-[14px] outline-none" /></label>
            <div className="max-h-[340px] space-y-1 overflow-y-auto overscroll-contain">{SIDEBAR_PAGES.filter(page => !prefs.shortcuts.includes(page.id) && `${page.label} ${page.hint}`.toLowerCase().includes(query.trim().toLowerCase())).map(page => { const Icon = SIDEBAR_ICONS[page.icon]; return <button key={page.id} type="button" aria-label={`Add ${page.label} to sidebar`} onClick={() => { update({ shortcuts: [...prefs.shortcuts, page.id] }); setAnnouncement(`${page.label} added to sidebar.`); }} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-overlay-hover"><Icon className="size-4 shrink-0 text-foreground-subtle" /><span className="min-w-0 flex-1"><span className="block text-[14px] font-medium">{page.label}</span><span className="block text-[12px] leading-relaxed text-foreground-muted">{page.hint}</span></span><Plus className="size-4 shrink-0 text-foreground-subtle" /></button>; })}{!SIDEBAR_PAGES.some(page => !prefs.shortcuts.includes(page.id) && `${page.label} ${page.hint}`.toLowerCase().includes(query.trim().toLowerCase())) && <p className="py-4 text-[13px] text-foreground-muted">{query ? "No matching pages. Try another name." : "All pages are in your sidebar."}</p>}</div>
          </section>
        </div> : <section>
          <label className="glass-control mb-4 flex items-center justify-between gap-4 rounded-2xl p-4"><span><span className="block text-[14px] font-medium">Classes above shortcuts</span><span className="block text-[12px] text-foreground-muted">Keep your classes closest to the top.</span></span><Switch checked={prefs.classesFirst} onCheckedChange={classesFirst => update({ classesFirst })} /></label>
          <Reorder.Group axis="y" values={classIds} onReorder={classOrder => { update({ classOrder }); reordered(); }} className="space-y-2" aria-label="Class order">
            {ordered.map((course, index) => <SortRow key={course.id} id={course.id} label={course.courseCode || course.name} up={index ? () => move(index, index - 1) : undefined} down={index < ordered.length - 1 ? () => move(index, index + 1) : undefined}><span className="size-2 shrink-0 rounded-full" style={{ background: course.color }} /><span className="min-w-0 flex-1 truncate text-[14px] font-medium" title={course.name}>{course.courseCode || course.name}</span></SortRow>)}
          </Reorder.Group>
          {!courses.length && <p className="rounded-2xl bg-overlay-hover p-4 text-[14px] text-foreground-muted">Your classes appear here after Canvas connects.</p>}
          <p className="mt-3 text-[12px] text-foreground-subtle">All active classes stay available. New classes appear automatically.</p>
        </section>}
        <section className="mt-6 rounded-2xl bg-overlay-hover p-4">
          <label className="flex items-center justify-between gap-3 text-[14px] font-medium" htmlFor="sidebar-width">Desktop sidebar width <span className="text-[12px] font-normal text-foreground-muted">{prefs.width < 255 ? "Compact" : prefs.width > 300 ? "Roomy" : "Comfortable"}</span></label>
          <input id="sidebar-width" type="range" min={236} max={340} value={prefs.width} onChange={event => update({ width: Number(event.target.value) })} className="mt-3 h-7 w-full accent-[var(--accent)]" />
        </section>
        <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
      </motion.div>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 sm:px-6">
        <button type="button" onClick={() => { update(DEFAULT_SIDEBAR); setAnnouncement("Default sidebar restored."); }} className="rounded-full px-3 py-2 text-[13px] font-medium text-foreground-muted hover:bg-overlay-hover">Reset sidebar</button>
        <div className="flex items-center gap-3"><span className="hidden text-[12px] text-foreground-subtle sm:inline">Saved on this browser</span><button type="button" onClick={() => onOpenChange(false)} className="glass-tint min-h-10 rounded-full px-6 text-[14px] font-semibold text-accent-foreground">Done</button></div>
      </footer>
    </DialogContent>
  </Dialog>;
}
