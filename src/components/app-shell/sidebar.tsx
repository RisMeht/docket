"use client";
import { useDisplayPreferences } from "@/lib/display-prefs";
import { isPageHidden } from "@/lib/extra-pages";

import { friendlyCourseName } from "@/lib/course-name";
import { IntentLink } from "@/components/ui/intent-link";
import { AnimatedNumber } from "@/components/motion/animated-number";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { usePathname } from "next/navigation";
import { Sun, LayoutGrid, Settings, ChevronDown, Pencil, SidebarIcon } from "@/components/icons";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { applySidebarCollapsed, isSidebarCollapsed, skipNextSidebarSlide } from "@/lib/sidebar-collapse";
import { useModKey } from "@/components/app-shell/keyboard-shortcuts";
import { cn } from "@/lib/utils";
import { useCourses, useAssignments, useTasks } from "@/lib/hooks";
import { useInboxFeed } from "@/lib/inbox-feed";
import { countDueToday } from "@/lib/counts";
import { DocketWordmark } from "@/components/logo";
import { useUnseenUpdate } from "@/lib/use-unseen-update";
import { useSidebarPreferences } from "@/lib/sidebar-prefs";
import { SIDEBAR_PAGES, orderSidebarClasses } from "@/lib/sidebar-settings";
import { openUi } from "@/lib/ui-bus";
import { SIDEBAR_ICONS } from "@/components/app-shell/sidebar-editor";
import { SlidingPill } from "@/components/motion/sliding-pill";
import { WorkspaceSwitcher } from "@/components/app-shell/workspace-switcher";
import { useFun } from "@/lib/use-fun";

const MORE = { href: "/more", label: "More", icon: LayoutGrid, tourId: undefined };
const SETTINGS = { href: "/settings", label: "Settings", icon: Settings, tourId: undefined };

const ROW = "flex items-center min-h-9 gap-2.5 rounded-[12px] px-3 py-1.5 text-[13.5px] font-medium tracking-[-0.006em] transition-colors duration-200";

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
    <IntentLink
      href={href}
      data-tour={tourId}
      data-active={active || undefined}
      aria-current={active ? "page" : undefined}
      className={cn(ROW, "nav-row", active ? "text-foreground" : "text-foreground-muted hover:text-foreground")}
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
    </IntentLink>
  );
}

/**
 * Keeps the selected row in view when the sidebar is scrolled past it. The
 * selected fill itself lives on each row (`.nav-row` in globals.css) and
 * crossfades in place, so nothing travels across other labels.
 */
function NavGroup({ children, className, watch }: { children: ReactNode; className?: string; watch: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>("[data-active]");
    const scroller = ref.current?.closest<HTMLElement>("[data-sidebar-scroll]");
    if (!el || !scroller) return;
    const e = el.getBoundingClientRect();
    const v = scroller.getBoundingClientRect();
    if (e.top < v.top + 8 || e.bottom > v.bottom - 8) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [watch]);
  return <div ref={ref} className={cn("pill-host", className)}><SlidingPill watch={watch} className="rounded-[12px]" />{children}</div>;
}

export function Sidebar() {
  const pathname = usePathname();
  const { courses, isLoading: coursesLoading } = useCourses();
  const [prefs, updatePrefs] = useSidebarPreferences();
  const coursesOpen = prefs.classesOpen;
  const activeCourses = orderSidebarClasses(courses.filter(course => course.isActive && !course.archived), prefs.classOrder);
  useLayoutEffect(() => { document.documentElement.style.setProperty("--sidebar-width", `${prefs.width}px`); }, [prefs.width]);
  // Hidden or shown (the button, ⌘\ or another tab). The first pass is the
  // server's default during hydration; the boot script already set the
  // saved state before paint, so that pass must not undo it.
  const hydrated = useRef(false);
  useLayoutEffect(() => {
    if (!hydrated.current) {
      hydrated.current = true;
      return;
    }
    applySidebarCollapsed(prefs.collapsed);
  }, [prefs.collapsed]);
  const toggleCollapsed = useEffectEvent(() => updatePrefs({ collapsed: !isSidebarCollapsed() }));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key !== "\\") return;
      e.preventDefault();
      // From the keyboard: no slide (see sidebar-collapse.ts).
      skipNextSidebarSlide();
      toggleCollapsed();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const mod = useModKey();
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
  // Rewards and Friends are Fun only (lib/fun-mode.ts); useFun reads the same
  // preloaded /api/rewards answer, so the row doesn't appear late.
  const { fun: showRewards } = useFun();
  const { data: friendCount } = useSWR<{ friends: number; requests: number; messages?: number }>(showRewards ? "/api/friends?count=1" : null, fetcher, { revalidateOnFocus: true, dedupingInterval: 60_000 });
  const counts: Record<string, number> = {
    "/today": countDueToday(assignments.filter((assignment) => !assignment.hidden), tasks, tz),
    "/inbox": unreadCount,
    "/friends": (friendCount?.requests ?? 0) + (friendCount?.messages ?? 0),
  };
  // Pages turned off in Settings > Features leave the sidebar too.
  const [display] = useDisplayPreferences();
  const NAV = prefs.shortcuts.map(id => SIDEBAR_PAGES.find(page => page.id === id)!).filter(page => !isPageHidden(page.href, display.hiddenPages)).map(page => ({ href: page.href, label: page.label, icon: SIDEBAR_ICONS[page.icon], tourId: "tourId" in page ? page.tourId : undefined }));
  const path = current.split("?")[0];
  const selected = path.startsWith("/courses") ? path : path.startsWith("/settings") ? SETTINGS.href : NAV.find(item => path === item.href || path.startsWith(item.href + "/"))?.href ?? MORE.href;
  const link = (item: (typeof NAV)[number] | typeof MORE | typeof SETTINGS) => (
    <NavLink key={item.href} {...item} active={selected === item.href} count={counts[item.href]}
      hint={item.href === SETTINGS.href && unseenUpdate ? <span aria-label="Something new" className="size-1.5 shrink-0 rounded-full bg-accent" /> : undefined} />
  );

  const classList = <>
          <div className="mt-3 flex items-center justify-between">
          <IntentLink href="/courses" data-tour="classes-nav" aria-current={selected === "/courses" ? "page" : undefined} className="px-3 py-2 text-[12px] font-semibold text-foreground-subtle transition-colors hover:text-foreground">Classes</IntentLink>
          <button
            aria-label={coursesOpen ? "Collapse class list" : "Expand class list"}
            aria-expanded={coursesOpen}
            onClick={() => updatePrefs({ classesOpen: !coursesOpen })}
            className="flex size-9 items-center justify-center rounded-full text-foreground-subtle transition-colors hover-surface hover:text-foreground"
          >
            <ChevronDown className={cn("size-3.5 transition-transform duration-300", !coursesOpen && "-rotate-90")} />
          </button>
          </div>
          {/* Grid-rows 0fr→1fr animates to the real height smoothly, no JS measuring. */}
          <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]", coursesOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
            <div className="flex min-h-0 flex-col gap-px overflow-hidden">
              {activeCourses.length === 0 && (coursesLoading
                ? <span aria-hidden className="mx-2.5 my-1.5 block h-3 w-24 animate-pulse rounded-full bg-overlay-hover" />
                : <p className="px-2.5 py-1 text-[12px] text-foreground-subtle">No classes yet</p>)}
              {activeCourses.map((c) => {
                const active = selected === `/courses/${c.id}` || selected.startsWith(`/courses/${c.id}/`);
                return (
                  <IntentLink
                    key={c.id}
                    href={`/courses/${c.id}`}
                    data-active={active || undefined}
                    aria-current={active ? "page" : undefined}
                    tabIndex={coursesOpen ? undefined : -1}
                    className={cn(ROW, "nav-row min-h-8 py-1", active ? "text-foreground" : "text-foreground-muted hover:text-foreground")}
                  >
                    <span className="flex size-4 shrink-0 items-center justify-center">
                      <span className="size-2 rounded-full" style={{ background: c.color }} />
                    </span>
                    <span className="truncate" title={c.name}>{friendlyCourseName(c.courseCode, c.name)}</span>
                  </IntentLink>
                );
              })}
            </div>
          </div>
  </>;

  return (
    <>
    <aside aria-label="Sidebar" onClickCapture={onNav} className="app-sidebar relative z-10 hidden shrink-0 py-3 pl-3 lg:flex">
      <div className="sidebar-panel glass material-chrome flex flex-col rounded-[var(--r-xl)] py-4">
      <div className="flex items-center justify-between gap-2 pb-3 pl-5 pr-3"><IntentLink href="/today"><DocketWordmark size={26} /></IntentLink><div className="flex items-center"><button type="button" aria-label="Customize sidebar" title="Customize sidebar" onClick={() => openUi("sidebar")} className="flex size-8 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-colors hover-surface hover:text-foreground"><Pencil className="size-3.5" /></button><button type="button" data-sidebar-toggle aria-label="Hide sidebar" title={`Hide sidebar (${mod === "⌘" ? "⌘\\" : "Ctrl \\"})`} onClick={() => updatePrefs({ collapsed: true })} className="flex size-8 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-colors hover-surface hover:text-foreground"><SidebarIcon className="size-4" /></button></div></div>
      <WorkspaceSwitcher />

      <div data-sidebar-scroll className="min-h-0 flex-1 scroll-py-3 overflow-y-auto overscroll-contain px-3 pb-2 pt-2">
        <NavGroup watch={`${selected}|${coursesOpen}|${activeCourses.map(course => course.id).join()}|${prefs.shortcuts.join()}|${prefs.classesFirst}`}>
          {prefs.classesFirst && classList}
          <nav aria-label="Main" className={cn("flex flex-col gap-0.5", prefs.classesFirst && "mt-3")}>{NAV.filter(item => (item.href !== "/rewards" && item.href !== "/friends") || showRewards).map(link)}</nav>
          {!prefs.classesFirst && classList}

        </NavGroup>
      </div>
      <div className="shrink-0 px-3 pt-2 before:mx-2 before:mb-2 before:block before:h-px before:bg-[var(--lg-separator)]">
        <NavGroup watch={selected}>{link(MORE)}{link(SETTINGS)}</NavGroup>
      </div>
      </div>
    </aside>
    </>
  );
}
