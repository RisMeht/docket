"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { motion } from "framer-motion";
import { Search, X } from "@/components/icons";
import { Gem } from "@/components/rewards/art";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * The layout the Shop and the Collection share: one catalog you scroll, a
 * glass sidebar that always shows where you are (tap to jump, it follows as
 * you scroll), and on a phone a bar that sticks under the top instead.
 */

export type Sec = { id: string; label: string; icon: React.ComponentType<{ className?: string }>; group: string; line?: string; count: number; unit?: string; body: React.ReactNode };

export const Grid = ({ children }: { children: React.ReactNode }) => <ul className="grid grid-cols-2 gap-2.5 @min-[30rem]/rw:grid-cols-3 @min-[44rem]/rw:grid-cols-4 @min-[68rem]/rw:grid-cols-5 @min-[82rem]/rw:grid-cols-6">{children}</ul>;

export function Catalog({ label, sections, q, setQ, browse, empty, footer, balance }: { label: string; sections: Sec[]; q: string; setQ: (v: string) => void; browse?: string | null; empty?: React.ReactNode; footer?: React.ReactNode; balance?: number }) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const lock = useRef(0);
  useEffect(() => {
    let raf = 0;
    let scroller: Element | null = null;
    const spy = () => {
      raf = 0;
      if (Date.now() < lock.current) return;
      // The line sits just under where a jump lands (the scroller's top plus
      // the section's scroll margin), so a tapped section is the one lit.
      const top = scroller && scroller !== document.scrollingElement ? Math.max(0, scroller.getBoundingClientRect().top) : 0;
      const line = top + (window.innerWidth < 900 ? 170 : 72);
      let cur = sections[0]?.id;
      for (const x of sections) {
        const el = document.getElementById(`shop-${x.id}`);
        if (el && el.getBoundingClientRect().top <= line) cur = x.id;
      }
      // At the very bottom the last sections can't reach the line: the last
      // one on screen is where you are.
      const sc = scroller ?? document.scrollingElement;
      if (sc && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4) {
        for (const x of sections) {
          const el = document.getElementById(`shop-${x.id}`);
          if (el && el.getBoundingClientRect().top < window.innerHeight - 160) cur = x.id;
        }
      }
      if (cur) setActive(cur);
    };
    const on = (e: Event) => {
      const t = e.target;
      if (t instanceof Element && t.scrollHeight > t.clientHeight + 40 && !t.closest("nav")) scroller = t;
      else if (t === document) scroller = document.scrollingElement;
      if (!raf) raf = requestAnimationFrame(spy);
    };
    window.addEventListener("scroll", on, { passive: true, capture: true });
    return () => { window.removeEventListener("scroll", on, { capture: true }); if (raf) cancelAnimationFrame(raf); };
  }, [sections]);
  // Shelves up to the last one jumped to are rendered, so the jump lands
  // where it should (see Deferred).
  const [upTo, setUpTo] = useState(-1);
  const jump = (id: string) => {
    const idx = sections.findIndex((x) => x.id === id);
    if (idx > upTo) flushSync(() => setUpTo(idx));
    setActive(id);
    // Hold the highlight until the page's own scroll settles (not the
    // sidebar's, which scrolls to follow), or 3s at most.
    lock.current = Date.now() + 3000;
    const done = (e: Event) => {
      const t = e.target;
      if (t instanceof Element && (t.closest("aside") || t === barRef.current)) return;
      lock.current = 0;
      window.removeEventListener("scrollend", done, true);
    };
    window.addEventListener("scrollend", done, true);
    document.getElementById(`shop-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  // Customize's "Get more" lands on a shelf.
  useEffect(() => {
    if (browse) requestAnimationFrame(() => jump(browse));
  }, [browse]);
  // Keep the active row in view: the phone bar's chip, and the sidebar's row
  // (the sidebar scrolls on its own when it's taller than the window).
  const barRef = useRef<HTMLDivElement>(null);
  const sideRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = barRef.current?.querySelector<HTMLElement>(`[data-sec="${active}"]`);
    if (el && barRef.current) barRef.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
    const nav = sideRef.current;
    const row = nav?.querySelector<HTMLElement>(`[data-sec="${active}"]`);
    if (nav && row) {
      const top = row.offsetTop - nav.clientHeight / 2 + row.clientHeight / 2;
      nav.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }, [active]);

  const groups = sections.reduce<{ name: string; items: Sec[] }[]>((acc, x) => {
    const g = acc.find((a) => a.name === x.group);
    if (g) g.items.push(x);
    else acc.push({ name: x.group, items: [x] });
    return acc;
  }, []);

  const search = (
    <label className="sx-search flex h-12 shrink-0 items-center gap-2.5 rounded-[16px] px-3.5">
      <Search className="size-[18px] shrink-0 text-foreground-subtle" />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search the ${label.toLowerCase()}`} aria-label={`Search the ${label.toLowerCase()}`} className="h-full min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 text-[16px] [&::-webkit-search-cancel-button]:hidden shadow-none ring-0 focus:ring-0 focus-visible:outline-none text-foreground outline-none placeholder:text-foreground-subtle" />
      {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-foreground-subtle hover:text-foreground"><X className="size-4" /></button>}
    </label>
  );

  // Your gems stay in view the whole way down, in the sidebar or the phone bar.
  const gems = balance == null ? null : (
    <span aria-live="polite" className="sx-gems flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--lg-fill-platter)] px-3 text-[15px] font-bold tabular-nums text-foreground" title="Your gems">
      <Gem className="size-[18px]" />
      {balance.toLocaleString()}
      <span className="sr-only"> gems</span>
    </span>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 @min-[52rem]/rw:grid-cols-[264px_minmax(0,1fr)] @min-[52rem]/rw:gap-5">
      <aside className="glass rw-card sx-side sticky top-4 hidden max-h-[calc(100dvh-112px)] flex-col overflow-hidden @min-[52rem]/rw:flex">
        {gems && (
          <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3.5">
            <span className="text-[13px] font-semibold text-foreground-muted">Your gems</span>
            <span className="[&>.sx-gems]:h-8">{gems}</span>
          </div>
        )}
        <div className="shrink-0 p-3 pb-2">{search}</div>
        <nav ref={sideRef} aria-label={label} className="sx-side-list relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-3 pt-1 [scrollbar-width:none]">
          {groups.map((g) => (
            <div key={g.name} className="flex flex-col gap-1">
              <p className="px-2 pb-0.5 text-[12px] font-semibold text-foreground-subtle">{g.name}</p>
              {g.items.map((x) => {
                const Icon = x.icon;
                const on = x.id === active;
                return (
                  <button key={x.id} data-sec={x.id} type="button" onClick={() => jump(x.id)} aria-current={on ? "true" : undefined} className={cn("sx-side-row relative isolate flex h-11 items-center gap-3 rounded-[14px] px-2 text-left text-[15px] transition-colors duration-150", on ? "font-semibold text-foreground" : "font-medium text-foreground-muted hover:bg-[var(--lg-fill-platter)] hover:text-foreground")}>
                    {on && <motion.span layoutId={`${label}-side`} transition={SPRING.snappy} className="sx-side-on absolute inset-0 -z-10 rounded-[14px]" />}
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-[10px] transition-colors", on ? "bg-accent text-white shadow-[0_4px_12px_-6px_var(--accent)]" : "bg-[var(--lg-fill-platter)] text-foreground-muted")}><Icon className="size-[17px]" /></span>
                    <span className="min-w-0 flex-1 truncate">{x.label}</span>
                    {x.count > 0 && <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums", on ? "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-accent" : "text-foreground-subtle")}>{x.count}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      <div className="glass rw-card sticky top-2 z-20 flex flex-col gap-2 p-2 @min-[52rem]/rw:hidden">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">{search}</div>
          {gems && <span className="[&>.sx-gems]:h-12 [&>.sx-gems]:rounded-[16px]">{gems}</span>}
        </div>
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
        {sections.map((x, i) => (
          <section key={x.id} id={`shop-${x.id}`} aria-labelledby={`shop-h-${x.id}`} className="glass rw-card flex scroll-mt-[120px] flex-col gap-3 p-3 @min-[52rem]/rw:scroll-mt-4 @min-[52rem]/rw:p-4">
            <header className="flex items-baseline justify-between gap-3 px-1">
              <div className="min-w-0">
                <h2 id={`shop-h-${x.id}`} className="text-[20px] font-bold tracking-[-0.025em] text-foreground">{x.label}</h2>
                {x.line && <p className="text-[13px] text-foreground-muted">{x.line}</p>}
              </div>
              {x.unit && <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground-subtle">{x.count} {x.unit}</span>}
            </header>
            <Deferred index={i} open={i <= upTo}>{x.body}</Deferred>
          </section>
        ))}
        {footer}
      </div>
    </div>
  );
}

/* The top two shelves render with the page; the rest fill in one per idle
 * moment, or at once when scrolled near or jumped to. Rendering every shelf
 * (hundreds of item cards) in the first pass was a 400-700 ms long task when
 * the Shop opened. Until then a shelf holds a fixed-height space below the
 * fold, so nothing on screen moves. */
const EAGER = 2;
function Deferred({ index, open, children }: { index: number; open: boolean; children: React.ReactNode }) {
  const [shown, setShown] = useState(index < EAGER);
  const ref = useRef<HTMLDivElement>(null);
  const show = shown || open;
  useEffect(() => {
    if (show) return;
    const el = ref.current;
    const io = el ? new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setShown(true); }, { rootMargin: "800px 0px" }) : null;
    if (el) io!.observe(el);
    const ric = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 50));
    const cic = window.cancelIdleCallback ?? window.clearTimeout;
    const id = ric(() => startTransition(() => setShown(true)), { timeout: 400 + index * 120 } as IdleRequestOptions);
    return () => { io?.disconnect(); cic(id); };
  }, [show, index]);
  return show ? <>{children}</> : <div ref={ref} aria-hidden className="h-[320px]" />;
}
