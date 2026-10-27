"use client";

import { AnimatedNumber } from "@/components/motion/animated-number";
import Link from "next/link";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { usePathname } from "next/navigation";
import { Sun, LayoutGrid, Settings, ChevronDown, Pencil } from "@/components/icons";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useCourses, useAssignments, useTasks } from "@/lib/hooks";
import { useInboxFeed } from "@/lib/inbox-feed";
import { countDueToday } from "@/lib/counts";
import { DocketWordmark } from "@/components/logo";
import { useUnseenUpdate } from "@/lib/use-unseen-update";
import { useSidebarPreferences } from "@/lib/sidebar-prefs";
import { SIDEBAR_PAGES, orderSidebarClasses } from "@/lib/sidebar-settings";
import { useUiEvent } from "@/lib/ui-bus";
import { SidebarEditor, SIDEBAR_ICONS } from "@/components/app-shell/sidebar-editor";
import { WorkspaceSwitcher } from "@/components/app-shell/workspace-switcher";

const MORE = { href: "/more", label: "More", icon: LayoutGrid, tourId: undefined };
const SETTINGS = { href: "/settings", label: "Settings", icon: Settings, tourId: undefined };

const ROW = "relative z-[1] flex items-center min-h-9 gap-2.5 rounded-[10px] px-3 py-1.5 text-[13px] font-medium transition-colors duration-200";

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  tourId,
  count,
  hint,
}: {
  href: string;
  label: string;
  icon: typeof Sun;
  active: boolean;
  tourId?: string;
  count?: number;
  /** A small note on the right (a version, or a dot for something new). */
  hint?: React.ReactNode;
}) {
  return (
    <Link
      prefetch
      href={href}
      data-tour={tourId}
      data-active={active || undefined}
      aria-current={active ? "page" : undefined}
      className={cn(ROW, active ? "text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}
    >
      <Icon className={cn("size-[17px] shrink-0 transition-colors duration-200", active && "text-accent")} weight={active ? "bold" : "linear"} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint}
      {!!count && (
        <span
          className={cn(
            "shrink-0 rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums",
            href === "/missing" ? "bg-danger-soft text-danger" : "bg-overlay-hover-strong text-foreground-muted"
          )}
        >
          <AnimatedNumber value={count > 99 ? "99+" : count} />
        </span>
      )}
    </Link>
  );
}

/**
 * One raised pill that glides to whichever link is active. It's moved with
 * a CSS transform measured from the link itself — no page-wide layout
 * measuring — so it can't jump when pages change or the list scrolls.
 */
function PillGroup({ children, className, watch }: { children: ReactNode; className?: string; watch: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const box = ref.current;
    const pill = pillRef.current;
    if (!box || !pill) return;
    const place = () => {
      const el = box.querySelector<HTMLElement>("[data-active]");
      if (!el) {
        pill.style.opacity = "0";
        return;
      }
      // Jump into place the first time; glide on every change after.
      pill.style.transition = placed.current
        ? "transform var(--motion-content) var(--motion-ease), height var(--motion-content) var(--motion-ease), opacity 200ms ease"
        : "opacity 200ms ease";
      pill.style.transform = `translateY(${el.offsetTop}px)`;
      pill.style.height = `${el.offsetHeight}px`;
      pill.style.opacity = "1";
      placed.current = true;
    };
    place();
    // Bring the active item into view if the sidebar is scrolled past it.
    const el = box.querySelector<HTMLElement>("[data-active]");
    const scroller = box.closest<HTMLElement>("[data-sidebar-scroll]");
    if (el && scroller) {
      const e = el.getBoundingClientRect();
      const v = scroller.getBoundingClientRect();
      if (e.top < v.top + 8 || e.bottom > v.bottom - 8) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    const ro = new ResizeObserver(place);
    ro.observe(box);
    return () => ro.disconnect();
  }, [watch]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <span
        ref={pillRef}
        aria-hidden
        className="segment-pill pointer-events-none left-0 right-0 top-0 rounded-[10px] opacity-0 will-change-transform"
        style={{ position: "absolute" }}
      />
      {children}
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { courses } = useCourses();
  const [prefs, updatePrefs] = useSidebarPreferences();
  const coursesOpen = prefs.classesOpen;
  const activeCourses = orderSidebarClasses(courses.filter(course => course.isActive && !course.archived), prefs.classOrder);
  const [editorOpen, setEditorOpen] = useState(false);
  useUiEvent("sidebar", () => setEditorOpen(true));
  useLayoutEffect(() => { document.documentElement.style.setProperty("--sidebar-width", `${prefs.width}px`); }, [prefs.width]);
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  // Highlight the clicked item immediately; the real route catches up.
  const [pending, setPending] = useState<{ href: string; from: string } | null>(null);
  const current = pending && pending.from === pathname ? pending.href : pathname;
  const onNav = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    const href = a?.getAttribute("href");
    if (href && href.startsWith("/") && !e.metaKey && !e.ctrlKey) setPending({ href, from: pathname });
  };

  const tz = timezone ?? "America/New_York";
  const { unreadCount } = useInboxFeed();
  const unseenUpdate = useUnseenUpdate();
  const { data: rewards } = useSWR<{ state: { prefs?: { enabled?: boolean } } | null; shared: boolean }>("/api/rewards", fetcher, { revalidateOnFocus: false, dedupingInterval: 30_000 });
  const showRewards = !!rewards && !rewards.shared && rewards.state?.prefs?.enabled !== false;
  const counts: Record<string, number> = {
    "/today": countDueToday(assignments.filter((assignment) => !assignment.hidden), tasks, tz),
    "/inbox": unreadCount,
  };
  const NAV = prefs.shortcuts.map(id => SIDEBAR_PAGES.find(page => page.id === id)!).map(page => ({ href: page.href, label: page.label, icon: SIDEBAR_ICONS[page.icon], tourId: "tourId" in page ? page.tourId : undefined }));
  const path = current.split("?")[0];
  const selected = path.startsWith("/courses") ? path : path.startsWith("/settings") ? SETTINGS.href : NAV.find(item => path === item.href || path.startsWith(item.href + "/"))?.href ?? MORE.href;
  const link = (item: (typeof NAV)[number] | typeof MORE | typeof SETTINGS) => (
    <NavLink key={item.href} {...item} active={selected === item.href} count={counts[item.href]}
      hint={item.href === SETTINGS.href && unseenUpdate ? <span aria-label="Something new" className="size-1.5 shrink-0 rounded-full bg-accent" /> : undefined} />
  );

  const classList = <>
          <div className="mt-3 flex items-center justify-between">
          <Link href="/courses" data-tour="classes-nav" aria-current={selected === "/courses" ? "page" : undefined} className="px-3 py-2 text-[12px] font-semibold text-foreground-subtle hover:text-foreground">Classes</Link>
          <button
            aria-label={coursesOpen ? "Collapse class list" : "Expand class list"}
            aria-expanded={coursesOpen}
            onClick={() => updatePrefs({ classesOpen: !coursesOpen })}
            className="flex size-9 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground"
          >
            <ChevronDown className={cn("size-3.5 transition-transform duration-300", !coursesOpen && "-rotate-90")} />
          </button>
          </div>
          {/* Grid-rows 0fr→1fr animates to the real height smoothly, no JS measuring. */}
          <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]", coursesOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
            <div className="flex min-h-0 flex-col gap-px overflow-hidden">
              {activeCourses.length === 0 && <p className="px-2.5 py-1 text-[12px] text-foreground-subtle">No classes yet</p>}
              {activeCourses.map((c) => {
                const active = selected === `/courses/${c.id}` || selected.startsWith(`/courses/${c.id}/`);
                return (
                  <Link
                    key={c.id}
                    prefetch
                    href={`/courses/${c.id}`}
                    data-active={active || undefined}
                    aria-current={active ? "page" : undefined}
                    tabIndex={coursesOpen ? undefined : -1}
                    className={cn(ROW, "min-h-8 py-1", active ? "text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}
                  >
                    <span className="flex size-4 shrink-0 items-center justify-center">
                      <span className="size-2 rounded-full" style={{ background: c.color }} />
                    </span>
                    <span className="truncate">{c.courseCode ?? c.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
  </>;

  return (
    <>
    <aside aria-label="Sidebar" onClickCapture={onNav} style={{ width: "var(--sidebar-width,268px)" }} className="relative z-10 hidden shrink-0 py-3 pl-3 lg:flex">
      <div className="glass material-chrome flex w-full flex-col rounded-[24px] py-4">
      <div className="flex items-center justify-between gap-2 px-5 pb-3"><Link href="/today" prefetch><DocketWordmark size={26} /></Link><button type="button" aria-label="Customize sidebar" title="Customize sidebar" onClick={() => setEditorOpen(true)} className="flex size-8 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground"><Pencil className="size-3.5" /></button></div>
      <WorkspaceSwitcher />

      <div data-sidebar-scroll className="min-h-0 flex-1 scroll-py-3 overflow-y-auto overscroll-contain px-3 pb-2 pt-2">
        <PillGroup watch={`${selected}|${coursesOpen}|${activeCourses.map(course => course.id).join()}|${prefs.shortcuts.join()}|${prefs.classesFirst}`}>
          {prefs.classesFirst && classList}
          <nav aria-label="Main" className={cn("flex flex-col gap-0.5", prefs.classesFirst && "mt-3")}>{NAV.filter(item => item.href !== "/rewards" || showRewards).map(link)}</nav>
          {!prefs.classesFirst && classList}

        </PillGroup>
      </div>
      <div className="shrink-0 border-t border-border px-3 pt-2">
        <PillGroup watch={selected}>{link(MORE)}{link(SETTINGS)}</PillGroup>
      </div>
      </div>
    </aside>
    <SidebarEditor open={editorOpen} onOpenChange={setEditorOpen} courses={activeCourses} showRewards={showRewards} />
    </>
  );
}
