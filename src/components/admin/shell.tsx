"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ChevronRight, MoreHorizontal, Search, SquarePen } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DocketWordmark } from "@/components/logo";
import { cn } from "@/lib/utils";
import { SPRING } from "@/lib/motion";
import { AREAS, PHONE_TABS, areaOf, type AreaId, type VIEWS } from "@/components/admin/nav";
import type { Pulse } from "@/components/admin/data";

type View = (typeof VIEWS)[number];

/** Which views carry a count, and what it means. */
export function badges(p: Pulse | undefined): Record<string, number> {
  return { watch: p?.live ?? 0, messages: p?.unreadReplies ?? 0, feedback: p?.openFeedback ?? 0, sent: p?.scheduled ?? 0 };
}
const areaBadge = (id: AreaId, b: Record<string, number>) => (id === "messages" ? (b.messages ?? 0) + (b.feedback ?? 0) : 0);

/**
 * The admin's frame. Desktop: a quiet rail of six areas (the open area
 * lists its views), a slim top bar, and a large title with the area's
 * views as tabs. Phone: a large title that tucks into the bar on scroll,
 * the views as a scrolling pill row, and a tab bar at the bottom that
 * respects the home indicator, like any iOS app.
 */
export function AdminShell({ view, go, onSearch, onCompose, pulse, children }: { view: View; go: (id: string) => void; onSearch: () => void; onCompose: () => void; pulse: Pulse | undefined; children: ReactNode }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const area = areaOf(view.area);
  const b = badges(pulse);
  const live = pulse?.live ?? 0;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [tucked, setTucked] = useState(false);

  // The phone bar shows the title once the large one scrolls away.
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setTucked(!e.isIntersecting), { rootMargin: "-56px 0px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [view.id]);

  return (
    <div className="flex min-h-dvh">
      {/* Desktop rail */}
      <aside className="admin-rail sticky top-0 hidden h-dvh w-[244px] shrink-0 flex-col border-r border-[var(--admin-line)] lg:flex">
        <div className="flex items-center gap-2 px-5 pb-4 pt-5">
          <DocketWordmark size={19} />
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">Admin</span>
        </div>
        <div className="flex gap-2 px-3">
          <button onClick={onSearch} className="admin-field flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[11px] px-3 text-[13px] text-foreground-muted">
            <Search className="size-3.5 shrink-0" /> <span className="truncate">Search</span>
            <kbd className="ml-auto rounded-[6px] bg-overlay-hover px-1.5 text-[11px] text-foreground-subtle">⌘K</kbd>
          </button>
          <button onClick={onCompose} aria-label="Compose a message" title="Compose (C)" className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-accent text-accent-foreground transition-[opacity,scale] hover:opacity-95 active:scale-[0.96]">
            <SquarePen className="size-4" />
          </button>
        </div>
        <nav aria-label="Admin" className="mt-3 flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3">
          {AREAS.map((a) => {
            const open = a.id === area.id;
            const n = areaBadge(a.id, b);
            return (
              <div key={a.id} className="flex flex-col">
                <button
                  onClick={() => go(a.views[0].id)}
                  aria-expanded={open}
                  className={cn("flex items-center gap-2.5 rounded-[10px] px-2.5 py-[7px] text-[14px] font-medium transition-colors", open ? "text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}
                >
                  <a.icon className={cn("size-[17px]", open && "text-accent")} weight={open ? "bold" : undefined} />
                  <span>{a.label}</span>
                  {!open && n > 0 && <span className="ml-auto min-w-5 rounded-full bg-accent px-1.5 text-center text-[11px] font-semibold tabular-nums text-accent-foreground">{n}</span>}
                </button>
                {open && a.views.length > 1 && (
                  <div className="mb-1 ml-[19px] flex flex-col border-l border-[var(--admin-line)] pl-2">
                    {a.views.map((v) => {
                      const on = v.id === view.id;
                      return (
                        <button key={v.id} onClick={() => go(v.id)} aria-current={on ? "page" : undefined} className={cn("relative flex items-center rounded-[9px] px-2.5 py-[5px] text-left text-[13px] font-medium", on ? "text-accent" : "text-foreground-muted hover:text-foreground")}>
                          {on && <motion.span layoutId="admin-rail-pill" className="absolute inset-0 rounded-[9px] bg-accent-soft" transition={SPRING.snappy} />}
                          <span className="relative">{v.label}</span>
                          {!!b[v.id] && <span className={cn("relative ml-auto text-[11px] font-semibold tabular-nums", v.id === "watch" ? "text-success" : "text-foreground-subtle")}>{b[v.id]}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        <div className="border-t border-[var(--admin-line)] p-3">
          <button onClick={() => go("watch")} className="mb-1 flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-[13px] font-medium text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
            <LiveDot on={live > 0} /> <span className="t-num">{live}</span> online now
          </button>
          <Link href="/today" className="flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-[13px] font-medium text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
            <ArrowLeft className="size-4" /> Back to Docket
          </Link>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Phone top bar: safe-area aware, title appears once the large one scrolls off. */}
        <header className="admin-head sticky top-0 z-30 border-b border-transparent pt-[env(safe-area-inset-top)] backdrop-blur-xl data-[tucked]:border-[var(--admin-line)] lg:hidden" data-tucked={tucked ? "" : undefined}>
          <div className="flex h-12 items-center gap-1 px-2">
            <Link href="/today" aria-label="Back to Docket" className="grid size-10 place-items-center rounded-full text-foreground-muted active:bg-overlay-hover">
              <ArrowLeft className="size-5" />
            </Link>
            <p className={cn("min-w-0 flex-1 truncate text-center text-[16px] font-semibold text-foreground transition-opacity duration-200", tucked ? "opacity-100" : "opacity-0")}>{view.label}</p>
            <button onClick={onSearch} aria-label="Search" className="grid size-10 place-items-center rounded-full text-foreground active:bg-overlay-hover">
              <Search className="size-[19px]" />
            </button>
            <button onClick={onCompose} aria-label="Compose a message" className="grid size-10 place-items-center rounded-full text-accent active:bg-overlay-hover">
              <SquarePen className="size-[19px]" />
            </button>
          </div>
        </header>

        {/* Desktop top bar */}
        <header className="admin-head sticky top-0 z-30 hidden border-b border-[var(--admin-line)] backdrop-blur-xl lg:block">
          <div className="mx-auto flex h-12 w-full max-w-[1280px] items-center gap-3 px-10">
            <p className="flex items-center gap-1 text-[13px] text-foreground-subtle">
              <button onClick={() => go(area.views[0].id)} className="hover:text-foreground">{area.label}</button>
              {area.views.length > 1 && (
                <>
                  <ChevronRight className="size-3.5" /> <span className="font-semibold text-foreground">{view.label}</span>
                </>
              )}
            </p>
            <button onClick={() => go("watch")} className="ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-medium text-foreground-muted hover:bg-overlay-hover" title="Who's in Docket right now">
              <LiveDot on={live > 0} /> <span className="t-num font-semibold text-foreground">{live}</span> online
            </button>
          </div>
        </header>

        <main className="admin-main mx-auto w-full max-w-[1280px] px-4 pb-[calc(env(safe-area-inset-bottom)+6.5rem)] pt-2 sm:px-6 lg:px-10 lg:pb-12 lg:pt-7">
          <div className="mb-5 lg:mb-6">
            <h1 ref={titleRef} className="text-[30px] font-bold leading-[1.1] tracking-[-0.02em] text-foreground lg:text-[28px] lg:font-semibold">
              <span className="lg:hidden">{area.views.length > 1 ? area.label : view.label}</span>
              <span className="hidden lg:inline">{view.label}</span>
            </h1>
            <p className="mt-1 hidden max-w-[70ch] text-[14px] text-foreground-muted lg:block">{view.desc}</p>
            {area.views.length > 1 && <ViewTabs area={area.id} current={view.id} go={go} b={b} />}
          </div>
          {children}
        </main>
      </div>

      {/* Phone tab bar */}
      <nav aria-label="Admin" className="admin-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-[var(--admin-line)] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid h-[52px] max-w-[560px] grid-cols-5">
          {PHONE_TABS.map((id) => {
            const a = areaOf(id);
            const on = a.id === area.id;
            const n = areaBadge(a.id, b);
            return (
              <button key={id} onClick={() => go(a.views[0].id)} aria-current={on ? "page" : undefined} className={cn("relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold", on ? "text-accent" : "text-foreground-subtle")}>
                <span className="relative">
                  <a.icon className="size-[22px]" weight={on ? "bold" : undefined} />
                  {n > 0 && <span className="absolute -right-2.5 -top-1 min-w-[17px] rounded-full bg-danger px-1 text-center text-[10px] leading-[17px] text-white tabular-nums">{n}</span>}
                </span>
                {a.label}
              </button>
            );
          })}
          <button onClick={() => setMoreOpen(true)} className={cn("flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold", !PHONE_TABS.includes(area.id) ? "text-accent" : "text-foreground-subtle")}>
            <MoreHorizontal className="size-[22px]" /> More
          </button>
        </div>
      </nav>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent variant="panel" className="admin-root flex flex-col overflow-y-auto p-4 lg:hidden">
          <DialogTitle className="mb-1 px-1 text-[20px]">More</DialogTitle>
          {AREAS.filter((a) => !PHONE_TABS.includes(a.id)).map((a) => (
            <div key={a.id} className="mt-3">
              <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[13px] font-semibold text-foreground-muted">
                <a.icon className="size-4" /> {a.label}
              </p>
              <div className="admin-card overflow-hidden rounded-[16px]">
                {a.views.map((v, i) => (
                  <button key={v.id} onClick={() => { go(v.id); setMoreOpen(false); }} className={cn("flex min-h-12 w-full items-center gap-3 px-4 text-left active:bg-overlay-hover", i > 0 && "border-t border-[var(--admin-line)]")}>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-[15px] font-medium", v.id === view.id ? "text-accent" : "text-foreground")}>{v.label}</span>
                      <span className="block truncate text-[12px] text-foreground-muted">{v.desc}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
                  </button>
                ))}
              </div>
            </div>
          ))}
          <Link href="/today" className="admin-card mt-4 flex min-h-12 items-center justify-center gap-2 rounded-[16px] text-[15px] font-semibold text-foreground">
            <ArrowLeft className="size-4" /> Back to Docket
          </Link>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** An area's views. A sliding pill on desktop; a scrolling row of pills on phones. */
function ViewTabs({ area, current, go, b }: { area: AreaId; current: string; go: (id: string) => void; b: Record<string, number> }) {
  const a = areaOf(area);
  const rowRef = useRef<HTMLDivElement>(null);
  // Keep the chosen pill in view on phones when the view changes.
  useEffect(() => {
    rowRef.current?.querySelector<HTMLElement>("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);
  return (
    <div ref={rowRef} role="tablist" className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:mt-4 lg:gap-1">
      {a.views.map((v) => {
        const on = v.id === current;
        return (
          <button
            key={v.id}
            role="tab"
            aria-selected={on}
            aria-current={on ? "page" : undefined}
            onClick={() => go(v.id)}
            className={cn("relative flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition-colors lg:h-8 lg:px-3 lg:text-[13px]", on ? "text-foreground" : "bg-overlay-hover text-foreground-muted hover:text-foreground lg:bg-transparent")}
          >
            {on && <motion.span layoutId={`admin-tab-${area}`} className="admin-tab-on absolute inset-0 rounded-full" transition={SPRING.snappy} />}
            <span className="relative">{v.label}</span>
            {!!b[v.id] && <span className={cn("relative rounded-full px-1.5 text-[11px] tabular-nums", v.id === "watch" ? "bg-success/15 text-success" : "bg-accent-soft text-accent")}>{b[v.id]}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function LiveDot({ on }: { on: boolean }) {
  return (
    <span className="relative flex size-2">
      {on && <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />}
      <span className={cn("relative size-2 rounded-full", on ? "bg-success" : "bg-foreground-subtle")} />
    </span>
  );
}
