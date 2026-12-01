"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Search, X } from "@/components/icons";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * The layout the Shop and the Collection share: one catalog you scroll, a
 * glass sidebar that always shows where you are (tap to jump, it follows as
 * you scroll), and on a phone a bar that sticks under the top instead.
 */

export type Sec = { id: string; label: string; icon: React.ComponentType<{ className?: string }>; group: string; line?: string; count: number; unit?: string; body: React.ReactNode };

export const Grid = ({ children }: { children: React.ReactNode }) => <ul className="grid grid-cols-2 gap-2.5 @min-[30rem]/rw:grid-cols-3 @min-[44rem]/rw:grid-cols-4 @min-[68rem]/rw:grid-cols-5 @min-[82rem]/rw:grid-cols-6">{children}</ul>;

export function Catalog({ label, sections, q, setQ, browse, empty, footer }: { label: string; sections: Sec[]; q: string; setQ: (v: string) => void; browse?: string | null; empty?: React.ReactNode; footer?: React.ReactNode }) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const lock = useRef(0);
  useEffect(() => {
    let raf = 0;
    const spy = () => {
      raf = 0;
      if (Date.now() < lock.current) return;
      const line = window.innerWidth < 900 ? 190 : 140;
      let cur = sections[0]?.id;
      for (const x of sections) {
        const el = document.getElementById(`shop-${x.id}`);
        if (el && el.getBoundingClientRect().top <= line) cur = x.id;
      }
      if (cur) setActive(cur);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(spy); };
    window.addEventListener("scroll", on, { passive: true, capture: true });
    return () => { window.removeEventListener("scroll", on, { capture: true }); if (raf) cancelAnimationFrame(raf); };
  }, [sections]);
  const jump = (id: string) => {
    setActive(id);
    lock.current = Date.now() + 2500;
    const done = () => { lock.current = 0; };
    window.addEventListener("scrollend", done, { once: true, capture: true });
    document.getElementById(`shop-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  // Customize's "Get more" lands on a shelf.
  useEffect(() => {
    if (browse) requestAnimationFrame(() => jump(browse));
  }, [browse]);
  // Keep the phone bar's chip in view.
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = barRef.current?.querySelector<HTMLElement>(`[data-sec="${active}"]`);
    if (el && barRef.current) barRef.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
  }, [active]);

  const groups = sections.reduce<{ name: string; items: Sec[] }[]>((acc, x) => {
    const g = acc.find((a) => a.name === x.group);
    if (g) g.items.push(x);
    else acc.push({ name: x.group, items: [x] });
    return acc;
  }, []);

  const search = (
    <label className="sx-search flex h-10 items-center gap-2 rounded-[14px] px-3">
      <Search className="size-4 shrink-0 text-foreground-subtle" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${label.toLowerCase()}`} aria-label={`Search ${label.toLowerCase()}`} className="h-full min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 text-[14px] shadow-none ring-0 focus:ring-0 focus-visible:outline-none text-foreground outline-none placeholder:text-foreground-subtle" />
      {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-foreground-subtle hover:text-foreground"><X className="size-4" /></button>}
    </label>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 @min-[52rem]/rw:grid-cols-[232px_minmax(0,1fr)] @min-[52rem]/rw:gap-5">
      <nav aria-label={label} className="glass rw-card sx-side sticky top-4 hidden max-h-[calc(100dvh-120px)] flex-col gap-3 overflow-y-auto p-2.5 [scrollbar-width:thin] @min-[52rem]/rw:flex">
        {search}
        {groups.map((g) => (
          <div key={g.name} className="flex flex-col gap-0.5">
            <p className="px-2.5 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.08em] text-foreground-subtle">{g.name}</p>
            {g.items.map((x) => {
              const Icon = x.icon;
              const on = x.id === active;
              return (
                <button key={x.id} type="button" onClick={() => jump(x.id)} aria-current={on ? "true" : undefined} className={cn("relative isolate flex h-9 items-center gap-2.5 rounded-[12px] px-2.5 text-left text-[14px] font-medium transition-colors duration-150", on ? "font-semibold text-accent" : "text-foreground-muted hover:bg-[var(--lg-fill-platter)] hover:text-foreground")}>
                  {on && <motion.span layoutId={`${label}-side`} transition={SPRING.snappy} className="sx-side-on absolute inset-0 -z-10 rounded-[12px]" />}
                  <Icon className="size-[17px] shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{x.label}</span>
                  {x.count > 0 && <span className="shrink-0 text-[12px] font-semibold tabular-nums text-foreground-subtle">{x.count}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="glass rw-card sticky top-2 z-20 flex flex-col gap-2 p-2 @min-[52rem]/rw:hidden">
        {search}
        <div ref={barRef} className="relative -mx-2 flex gap-1 overflow-x-auto px-2 [scrollbar-width:none]">
          {sections.map((x) => (
            <button key={x.id} data-sec={x.id} type="button" onClick={() => jump(x.id)} className={cn("relative isolate flex h-8 shrink-0 items-center rounded-full px-3 text-[13px] font-semibold transition-colors", x.id === active ? "text-accent" : "text-foreground-muted")}>
              {x.id === active && <motion.span layoutId={`${label}-bar`} transition={SPRING.snappy} className="sx-side-on absolute inset-0 -z-10 rounded-full" />}
              {x.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        {sections.length === 0 && (empty ?? <div className="glass rw-card p-8 text-center text-[15px] text-foreground-muted">Nothing matches “{q}”.</div>)}
        {sections.map((x) => (
          <section key={x.id} id={`shop-${x.id}`} aria-labelledby={`shop-h-${x.id}`} className="glass rw-card flex scroll-mt-[120px] flex-col gap-3 p-3 @min-[52rem]/rw:scroll-mt-4 @min-[52rem]/rw:p-4">
            <header className="flex items-baseline justify-between gap-3 px-1">
              <div className="min-w-0">
                <h2 id={`shop-h-${x.id}`} className="text-[20px] font-bold tracking-[-0.025em] text-foreground">{x.label}</h2>
                {x.line && <p className="text-[13px] text-foreground-muted">{x.line}</p>}
              </div>
              {x.unit && <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground-subtle">{x.count} {x.unit}</span>}
            </header>
            {x.body}
          </section>
        ))}
        {footer}
      </div>
    </div>
  );
}
