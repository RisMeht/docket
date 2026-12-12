"use client";

import { useState, type ReactNode } from "react";
import { Reorder, useDragControls, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUp, GripVertical, Plus, Search, Sun, CalendarRange, Mail, Flame, GraduationCap, StickyNote, Star, AlertTriangle, CheckCircle2, Folder, History, CalendarClock, BarChart3, EyeOff, UsersRound, Megaphone, Layers, Camera } from "@/components/icons";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Switch } from "@/components/ui/switch";
import { useSidebarPreferences } from "@/lib/sidebar-prefs";
import { DEFAULT_SIDEBAR, SIDEBAR_PAGES, moveSidebarItem, orderSidebarClasses } from "@/lib/sidebar-settings";

export const SIDEBAR_ICONS = { sun: Sun, calendar: CalendarRange, mail: Mail, flame: Flame, grades: GraduationCap, notes: StickyNote, star: Star, alert: AlertTriangle, check: CheckCircle2, folder: Folder, history: History, clock: CalendarClock, groups: UsersRound, chart: BarChart3, hidden: EyeOff, sparkles: Megaphone, layers: Layers, camera: Camera };

/** One row in an iOS-style edit list: a remove button on the left, the
 * name in full, and a grip on the right to drag. Arrow keys still move it
 * (the up/down buttons appear on hover or keyboard focus). */
function SortRow({ id, label, children, up, down, remove }: { id: string; label: string; children: ReactNode; up?: () => void; down?: () => void; remove?: () => void }) {
  const controls = useDragControls();
  const reduced = useReducedMotion();
  return <Reorder.Item value={id} dragListener={false} dragControls={controls} layout="position" transition={reduced ? { duration: 0 } : { type: "spring", bounce: 0, duration: .32 }} className="group relative flex min-h-[52px] min-w-0 items-center gap-3 bg-surface/40 px-3 py-2" style={{ position: "relative" }}>
    {remove ? <button type="button" aria-label={`Remove ${label} from sidebar`} onClick={remove} className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-danger text-white transition-transform active:scale-90"><span className="h-[2.5px] w-2.5 rounded-full bg-white" /></button> : <span aria-hidden className="size-[22px] shrink-0" />}
    {children}
    <div className="ml-auto flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:hidden">
      <button type="button" aria-label={`Move ${label} up`} disabled={!up} onClick={up} className="flex size-7 items-center justify-center rounded-full text-foreground-muted hover-surface disabled:opacity-25"><ArrowUp className="size-3.5" /></button>
      <button type="button" aria-label={`Move ${label} down`} disabled={!down} onClick={down} className="flex size-7 items-center justify-center rounded-full text-foreground-muted hover-surface disabled:opacity-25"><ArrowDown className="size-3.5" /></button>
    </div>
    <button type="button" aria-label={`Drag ${label}`} title="Drag to reorder" onPointerDown={event => controls.start(event)} className="flex size-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-full text-foreground-subtle active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-accent"><GripVertical className="size-4" /></button>
  </Reorder.Item>;
}

const WIDTHS = [{ value: "compact", label: "Compact", px: 240 }, { value: "comfortable", label: "Standard", px: 268 }, { value: "roomy", label: "Roomy", px: 320 }] as const;

export function SidebarSettings({ courses, showRewards }: { courses: { id: string; name: string; courseCode: string | null; color: string }[]; showRewards: boolean }) {
  const [prefs, update] = useSidebarPreferences();
  const [section, setSection] = useState<"shortcuts" | "classes">("shortcuts");
  const [announcement, setAnnouncement] = useState("");
  const [query, setQuery] = useState("");
  const ordered = orderSidebarClasses(courses, prefs.classOrder);
  const classIds = ordered.map(course => course.id);
  const reordered = () => setAnnouncement("Sidebar order updated.");
  const move = (from: number, to: number) => { const label = section === "shortcuts" ? SIDEBAR_PAGES.find(page => page.id === prefs.shortcuts[from])!.label : ordered[from].courseCode || ordered[from].name; update(section === "shortcuts" ? { shortcuts: moveSidebarItem(prefs.shortcuts, from, to) } : { classOrder: moveSidebarItem(classIds, from, to) }); setAnnouncement(`${label} moved to position ${to + 1}.`); };
  const available = SIDEBAR_PAGES.filter(page => !prefs.shortcuts.includes(page.id) && `${page.label} ${page.hint}`.toLowerCase().includes(query.trim().toLowerCase()));
  const width = prefs.width < 255 ? "compact" : prefs.width > 300 ? "roomy" : "comfortable";
  return <div className="flex min-w-0 flex-col gap-6">
      <SlidingSegment fill value={section} onChange={setSection} options={[{ value: "shortcuts", label: "Pages" }, { value: "classes", label: "Classes" }]} />
      {section === "shortcuts" ? <>
        <section className="min-w-0">
          <h3 className="mb-2 px-1 text-[13px] font-semibold text-foreground-muted">In your sidebar</h3>
          <Reorder.Group axis="y" values={prefs.shortcuts} onReorder={shortcuts => { update({ shortcuts }); reordered(); }} className="divide-y divide-border/70 overflow-hidden rounded-[18px] border border-border" aria-label="Sidebar pages">
            {prefs.shortcuts.map((id, index) => { const page = SIDEBAR_PAGES.find(page => page.id === id)!; const Icon = SIDEBAR_ICONS[page.icon]; return <SortRow key={id} id={id} label={page.label} up={index ? () => move(index, index - 1) : undefined} down={index < prefs.shortcuts.length - 1 ? () => move(index, index + 1) : undefined} remove={id === "today" ? undefined : () => { update({ shortcuts: prefs.shortcuts.filter(item => item !== id) }); setAnnouncement(`${page.label} removed. It is still in More.`); }}><Icon className="size-[18px] shrink-0 text-accent" weight="duotone" /><span className="min-w-0 flex-1 text-[15px] font-medium">{page.label}{id === "rewards" && !showRewards && <span className="ml-1.5 text-[12px] font-normal text-foreground-subtle">(off)</span>}</span></SortRow>; })}
          </Reorder.Group>
          <p className="mt-2 px-1 text-[12px] leading-relaxed text-foreground-subtle">Drag the grip to reorder. Today always stays, and More and Settings sit at the bottom.</p>
        </section>
        <section className="min-w-0">
          <h3 className="mb-2 px-1 text-[13px] font-semibold text-foreground-muted">Add more</h3>
          {SIDEBAR_PAGES.length - prefs.shortcuts.length > 8 && <label className="glass-field mb-2 flex min-h-10 items-center gap-2 rounded-full px-3"><Search className="size-3.5 shrink-0 text-foreground-subtle" /><input type="search" aria-label="Find a page" placeholder="Find a page" value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent py-2 text-[14px] outline-none" /></label>}
          <div className="divide-y divide-border/70 overflow-hidden rounded-[18px] border border-border">{available.map(page => { const Icon = SIDEBAR_ICONS[page.icon]; return <button key={page.id} type="button" aria-label={`Add ${page.label} to sidebar`} onClick={() => { update({ shortcuts: [...prefs.shortcuts, page.id] }); setAnnouncement(`${page.label} added to sidebar.`); }} className="flex min-h-[52px] w-full items-center gap-3 bg-surface/40 px-3 py-2 text-left transition-colors hover:bg-overlay-hover"><span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-success text-white"><Plus className="size-3.5" strokeWidth={3} /></span><Icon className="size-[18px] shrink-0 text-foreground-subtle" weight="duotone" /><span className="min-w-0 flex-1"><span className="block text-[15px] font-medium">{page.label}</span><span className="block text-[12px] leading-snug text-foreground-muted">{page.hint}</span></span></button>; })}{available.length === 0 && <p className="px-4 py-4 text-[13px] text-foreground-muted">{query ? "No matching pages. Try another name." : "Every page is in your sidebar."}</p>}</div>
        </section>
      </> : <section className="flex flex-col gap-3">
        <label className="flex items-center justify-between gap-4 rounded-[18px] border border-border bg-surface/40 px-4 py-3.5"><span><span className="block text-[15px] font-medium">Classes above pages</span><span className="block text-[12px] text-foreground-muted">Keep your classes closest to the top.</span></span><Switch checked={prefs.classesFirst} onCheckedChange={classesFirst => update({ classesFirst })} /></label>
        <Reorder.Group axis="y" values={classIds} onReorder={classOrder => { update({ classOrder }); reordered(); }} className="divide-y divide-border/70 overflow-hidden rounded-[18px] border border-border" aria-label="Class order">
          {ordered.map((course, index) => <SortRow key={course.id} id={course.id} label={course.courseCode || course.name} up={index ? () => move(index, index - 1) : undefined} down={index < ordered.length - 1 ? () => move(index, index + 1) : undefined}><span className="size-2.5 shrink-0 rounded-full" style={{ background: course.color }} /><span className="min-w-0 flex-1 text-[15px] font-medium" title={course.name}>{course.courseCode || course.name}</span></SortRow>)}
        </Reorder.Group>
        {!courses.length && <p className="rounded-[18px] bg-overlay-hover p-4 text-[14px] text-foreground-muted">Your classes appear here after Canvas connects.</p>}
        <p className="px-1 text-[12px] text-foreground-subtle">New classes show up on their own.</p>
      </section>}
      <section className="hidden min-w-0 md:block">
        <h3 className="mb-2 px-1 text-[13px] font-semibold text-foreground-muted">Sidebar width</h3>
        <SlidingSegment fill value={width} onChange={(v) => update({ width: WIDTHS.find((w) => w.value === v)!.px })} options={WIDTHS.map((w) => ({ value: w.value, label: w.label }))} />
      </section>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => { update(DEFAULT_SIDEBAR); setAnnouncement("Default sidebar restored."); }} className="rounded-full px-3 py-2 text-[13px] font-medium text-foreground-muted hover-surface">Reset sidebar</button>
        <span className="text-[12px] text-foreground-subtle">Saves on its own</span>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
  </div>;
}
