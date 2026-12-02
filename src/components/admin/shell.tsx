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
  return { watch: p?.live ?? 0, messages: p?.unreadReplies ?? 0, feedback: p?.openFeedback ?? 0, sent: p?.scheduled ?? 0, safety: p?.reports ?? 0 };
}
const areaBadge = (id: AreaId, b: Record<string, number>) => (id === "messages" ? (b.messages ?? 0) + (b.feedback ?? 0) + (b.safety ?? 0) : 0);

/**
 * The admin's frame, in Liquid Glass.
 *
 * Desktop: a floating glass sidebar that lists every view at once (one
 * selection pill slides between them, nothing expands or jumps), and a
 * glass toolbar with where you are, who's online, search and compose.
 *
 * Phone: a glass top bar whose title appears once the large title scrolls
 * away, the area's views as a scrolling segmented row, and a floating
 * glass tab bar above the home indicator.
 *
 * The shell never remounts on a view change; only the content settles.
 */
export function AdminShell({ view, go, onSearch, onCompose, pulse, children }: { view: View; go: (id: string) => void; onSearch: () => void; onCompose: () => void; pulse: Pulse | undefined; children: ReactNode }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const area = areaOf(view.area);
  const b = badges(pulse);
  const live = pulse?.live ?? 0;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [tucked, setTucked] = useState(false);

  // Admin tokens live on <html> so pop-ups (portalled to <body>) match.
  useEffect(() => {
    document.documentElement.dataset.admin = "";
    return () => {
      delete document.documentElement.dataset.admin;
    };
  }, []);

  // The phone bar shows the title once the large one scrolls away.
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setTucked(!e.isIntersecting), { rootMargin: "-60px 0px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="admin-root relative min-h-dvh">
      <div className="admin-scene" aria-hidden />

      {/* Desktop sidebar */}
      <aside className="admin-chrome fixed bottom-3 left-3 top-3 z-40 hidden w-[244px] flex-col overflow-hidden rounded-[24px] lg:flex">
        <div className="flex h-14 shrink-0 items-center gap-2 px-5">
          <DocketWordmark size={18} />
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">Admin</span>
        </div>
        <nav aria-label="Admin" className="no-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2.5 pb-3">
          {AREAS.map((a) => (
            <div key={a.id} className="flex flex-col">
              <p className="flex h-6 items-center gap-1.5 px-2.5 text-[11.5px] font-semibold text-foreground-subtle">
                <a.icon className="size-3.5" /> {a.label}
              </p>
              {a.views.map((v) => {
                const on = v.id === view.id;
                const n = b[v.id];
                return (
                  <button
                    key={v.id}
                    onClick={() => go(v.id)}
                    aria-current={on ? "page" : undefined}
                    className={cn("relative flex h-7 shrink-0 items-center rounded-[9px] px-2.5 text-left text-[13.5px] font-medium", on ? "text-foreground" : "text-foreground-muted hover:text-foreground")}
                  >
                    {on && <motion.span layoutId="admin-nav-pill" className="admin-seg-on absolute inset-0 rounded-[9px]" transition={SPRING.snappy} />}
                    <span className="relative">{v.label}</span>
                    {!!n && <span className={cn("relative ml-auto min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold tabular-nums", v.id === "watch" ? "text-success" : v.id === "sent" ? "text-foreground-subtle" : "bg-accent text-accent-foreground")}>{n}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="shrink-0 border-t border-[var(--admin-line)] p-2.5">
          <Link href="/today" className="flex h-9 items-center gap-2 rounded-[10px] px-2.5 text-[13px] font-medium text-foreground-muted hover:text-foreground">
            <ArrowLeft className="size-4" /> Back to Docket
          </Link>
        </div>
      </aside>

      <div className="relative z-10 lg:pl-[256px]">
        {/* Phone top bar */}
        <header className={cn("sticky top-0 z-30 pt-[var(--sat,env(safe-area-inset-top))] transition-[background-color,box-shadow] duration-200 lg:hidden", tucked && "admin-chrome")}>
          <div className="flex h-12 items-center gap-1 px-2">
            <Link href="/today" aria-label="Back to Docket" className="grid size-10 place-items-center rounded-full text-foreground-muted">
              <ArrowLeft className="size-5" />
            </Link>
            <p className={cn("min-w-0 flex-1 truncate text-center text-[16px] font-semibold text-foreground transition-opacity duration-200", tucked ? "opacity-100" : "opacity-0")}>{view.label}</p>
            <button onClick={onSearch} aria-label="Search" className="grid size-10 place-items-center rounded-full text-foreground">
              <Search className="size-[19px]" />
            </button>
            <button onClick={onCompose} aria-label="Compose a message" className="grid size-10 place-items-center rounded-full text-accent">
              <SquarePen className="size-[19px]" />
            </button>
          </div>
        </header>

        {/* Desktop toolbar */}
        <div className="sticky top-3 z-30 hidden px-6 lg:block">
          <header className="admin-chrome mx-auto flex h-12 max-w-[1240px] items-center gap-2 rounded-[18px] pl-4 pr-1.5">
            <p className="flex min-w-0 items-center gap-1 text-[13px] text-foreground-subtle">
              <area.icon className="size-3.5" />
              <span>{area.label}</span>
              <ChevronRight className="size-3.5" />
              <span className="truncate font-semibold text-foreground">{view.label}</span>
            </p>
            <button onClick={() => go("watch")} className="ml-auto flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-foreground-muted hover:text-foreground" title="Who's in Docket right now">
              <LiveDot on={live > 0} /> <span className="t-num font-semibold text-foreground">{live}</span> online
            </button>
            <button onClick={onSearch} className="admin-input flex h-9 w-[280px] items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[13px] text-foreground-subtle">
              <Search className="size-3.5 shrink-0" /> <span className="truncate">Search students, pages, actions</span>
              <kbd className="ml-auto rounded-[6px] bg-[var(--ag-control)] px-1.5 text-[11px] font-medium text-foreground-muted">⌘K</kbd>
            </button>
            <button onClick={onCompose} title="Compose (C)" className="admin-primary flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold">
              <SquarePen className="size-3.5" /> Compose
            </button>
          </header>
        </div>

        <main className="mx-auto w-full max-w-[1288px] px-4 pb-[calc(var(--admin-dock)+1.5rem)] pt-1 sm:px-6 lg:px-6 lg:pb-12 lg:pt-6">
          <div className={cn("mb-5 lg:mb-6 lg:px-1", view.id === "overview" && "max-lg:mb-3 lg:sr-only")}>
            <h1 ref={titleRef} className="t-large-title text-foreground lg:text-[30px]">
              <span className="lg:hidden">{area.views.length > 1 ? area.label : view.label}</span>
              <span className="hidden lg:inline">{view.label}</span>
            </h1>
            <p className="mt-1 hidden max-w-[72ch] text-[14px] text-foreground-muted lg:block">{view.desc}</p>
            {area.views.length > 1 && <ViewTabs area={area.id} current={view.id} go={go} b={b} />}
          </div>
          {children}
        </main>
      </div>

      {/* Phone tab bar: floating glass above the home indicator. */}
      <nav aria-label="Admin" className="admin-chrome fixed inset-x-3 bottom-[calc(var(--sab,env(safe-area-inset-bottom,0px))+8px)] z-40 mx-auto grid h-[62px] max-w-[520px] grid-cols-5 rounded-[26px] px-1.5 lg:hidden">
        {PHONE_TABS.map((id) => {
          const a = areaOf(id);
          return <TabButton key={id} on={a.id === area.id} icon={<a.icon className="size-[22px]" weight={a.id === area.id ? "bold" : undefined} />} label={a.label} n={areaBadge(a.id, b)} onClick={() => go(a.views[0].id)} />;
        })}
        <TabButton on={!PHONE_TABS.includes(area.id)} icon={<MoreHorizontal className="size-[22px]" />} label="More" onClick={() => setMoreOpen(true)} />
      </nav>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className="flex flex-col p-4 lg:hidden">
          <DialogTitle className="mb-1 px-1 text-[20px]">More</DialogTitle>
          {AREAS.filter((a) => !PHONE_TABS.includes(a.id)).map((a) => (
            <div key={a.id} className="mt-3">
              <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[13px] font-semibold text-foreground-muted">
                <a.icon className="size-4" /> {a.label}
              </p>
              <div className="admin-card overflow-hidden rounded-[18px]">
                {a.views.map((v, i) => (
                  <button key={v.id} onClick={() => { go(v.id); setMoreOpen(false); }} className={cn("admin-row flex min-h-[52px] w-full items-center gap-3 px-4 text-left", i > 0 && "border-t border-[var(--admin-line)]")}>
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
          <Link href="/today" className="admin-card mt-4 flex min-h-12 items-center justify-center gap-2 rounded-[18px] text-[15px] font-semibold text-foreground">
            <ArrowLeft className="size-4" /> Back to Docket
          </Link>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TabButton({ on, icon, label, n = 0, onClick }: { on: boolean; icon: ReactNode; label: string; n?: number; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-current={on ? "page" : undefined} className={cn("relative my-1.5 flex flex-col items-center justify-center gap-0.5 rounded-[20px] text-[10px] font-semibold", on ? "text-accent" : "text-foreground-muted")}>
      {on && <motion.span layoutId="admin-tab-pill" className="absolute inset-0 rounded-[20px] bg-accent-soft" transition={SPRING.snappy} />}
      <span className="relative">
        {icon}
        {n > 0 && <span className="absolute -right-2.5 -top-1 min-w-[17px] rounded-full bg-danger px-1 text-center text-[10px] leading-[17px] text-white tabular-nums">{n}</span>}
      </span>
      <span className="relative">{label}</span>
    </button>
  );
}

/** An area's views on phones: a scrolling segmented row. Desktop lists
 * every view in the sidebar, so it doesn't repeat them here. */
function ViewTabs({ area, current, go, b }: { area: AreaId; current: string; go: (id: string) => void; b: Record<string, number> }) {
  const a = areaOf(area);
  const rowRef = useRef<HTMLDivElement>(null);
  // Keep the chosen segment in view, scrolling only the row (scrollIntoView
  // would also scroll the page and make it jump).
  useEffect(() => {
    const row = rowRef.current;
    const el = row?.querySelector<HTMLElement>("[aria-current]");
    if (!row || !el) return;
    const left = el.offsetLeft - 16;
    const right = el.offsetLeft + el.offsetWidth - row.clientWidth + 16;
    if (row.scrollLeft > left) row.scrollTo({ left, behavior: "smooth" });
    else if (row.scrollLeft < right) row.scrollTo({ left: right, behavior: "smooth" });
  }, [current]);
  return (
    <div ref={rowRef} role="tablist" className="no-scrollbar -mx-4 mt-3 overflow-x-auto px-4 lg:hidden">
      <div className="admin-seg inline-flex gap-0.5 rounded-full p-[3px]">
        {a.views.map((v) => {
          const on = v.id === current;
          return (
            <button key={v.id} role="tab" aria-selected={on} aria-current={on ? "page" : undefined} onClick={() => go(v.id)} className={cn("relative flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold", on ? "text-foreground" : "text-foreground-muted")}>
              {on && <motion.span layoutId={`admin-seg-${area}`} className="admin-seg-on absolute inset-0 rounded-full" transition={SPRING.snappy} />}
              <span className="relative whitespace-nowrap">{v.label}</span>
              {!!b[v.id] && <span className={cn("relative rounded-full px-1.5 text-[11px] tabular-nums", v.id === "watch" ? "bg-success/15 text-success" : "bg-accent-soft text-accent")}>{b[v.id]}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A live dot. A soft halo instead of an endless ping, so a dashboard
 * left open isn't repainting all day. */
export function LiveDot({ on }: { on: boolean }) {
  return <span className={cn("relative size-2 rounded-full", on ? "bg-success shadow-[0_0_0_3px_color-mix(in_srgb,var(--success)_22%,transparent)]" : "bg-foreground-subtle")} />;
}
