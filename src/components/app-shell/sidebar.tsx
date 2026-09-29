"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sun,
  CalendarDays,
  CalendarRange,
  Star,
  AlertTriangle,
  StickyNote,
  GraduationCap,
  BarChart3,
  Settings,
  ChevronDown,
  ShieldCheck,
  Mail,
} from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useCourses, useAssignments, useTasks, useMe } from "@/lib/hooks";
import { useInboxFeed } from "@/lib/inbox-feed";
import { countDueToday, countMissing } from "@/lib/counts";
import { DocketWordmark } from "@/components/logo";
import { WorkspaceSwitcher } from "@/components/app-shell/workspace-switcher";

const NAV = [
  { href: "/today", label: "Today", icon: Sun, tourId: "today-nav" },
  { href: "/upcoming", label: "Upcoming", icon: CalendarDays, tourId: "upcoming-nav" },
  { href: "/calendar", label: "Calendar", icon: CalendarRange, tourId: "calendar-nav" },
  { href: "/missing", label: "Missing", icon: AlertTriangle, tourId: "missing-nav" },
];

const CANVAS = [
  { href: "/inbox", label: "Inbox", icon: Mail, tourId: "updates-nav" },
  { href: "/grades", label: "Grades", icon: GraduationCap },
];

const ORGANIZE = [
  { href: "/starred", label: "Starred", icon: Star, tourId: "starred-nav" },
  { href: "/notes", label: "Notes", icon: StickyNote, tourId: "notes-nav" },
];

const BOTTOM = [
  { href: "/analytics", label: "Insights", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

const ROW = "relative z-[1] flex items-center gap-2.5 rounded-[10px] px-2.5 py-[7px] text-[13.5px] font-medium transition-colors duration-200";

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  tourId,
  count,
}: {
  href: string;
  label: string;
  icon: typeof Sun;
  active: boolean;
  tourId?: string;
  count?: number;
}) {
  return (
    <Link
      prefetch
      href={href}
      data-tour={tourId}
      data-active={active || undefined}
      className={cn(ROW, active ? "text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}
    >
      <Icon className={cn("size-4 shrink-0 transition-colors duration-200", active && "text-accent")} strokeWidth={2} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {!!count && (
        <span
          className={cn(
            "shrink-0 rounded-full px-1.5 py-px text-[10.5px] font-semibold tabular-nums",
            href === "/missing" ? "bg-danger-soft text-danger" : "bg-overlay-hover-strong text-foreground-muted"
          )}
        >
          {count > 99 ? "99+" : count}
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
        ? "transform 420ms cubic-bezier(0.32, 0.72, 0, 1), height 420ms cubic-bezier(0.32, 0.72, 0, 1), opacity 200ms ease"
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

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="px-2.5 pb-1 pt-4 text-[11.5px] font-semibold text-foreground-subtle">{children}</p>;
}

export function Sidebar() {
  const pathname = usePathname();
  const { courses } = useCourses();
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  const { data: me } = useMe();
  const [coursesOpen, setCoursesOpen] = useState(true);
  // Highlight the clicked item immediately; the real route catches up.
  const [pending, setPending] = useState<{ href: string; from: string } | null>(null);
  const current = pending && pending.from === pathname ? pending.href : pathname;
  const onNav = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    const href = a?.getAttribute("href");
    if (href && href.startsWith("/") && !e.metaKey && !e.ctrlKey) setPending({ href, from: pathname });
  };
  const activeCourses = courses.filter((c) => c.isActive && !c.archived);

  const tz = timezone ?? "America/New_York";
  const { unreadCount } = useInboxFeed();
  const starredCount = assignments.filter((a) => a.starred).length + tasks.filter((t) => t.starred).length;
  const COUNTS: Record<string, number> = {
    "/today": countDueToday(assignments, tasks, tz),
    "/missing": countMissing(assignments),
    "/inbox": unreadCount,
    "/starred": starredCount,
  };
  const link = (item: (typeof NAV)[number] | (typeof BOTTOM)[number]) => (
    <NavLink key={item.href} {...item} active={current === item.href} count={COUNTS[item.href]} />
  );

  return (
    <aside onClickCapture={onNav} className="glass glass-edge-r relative z-10 hidden w-[256px] shrink-0 flex-col py-4 md:flex">
      <Link href="/today" prefetch className="px-5 pb-3">
        <DocketWordmark size={26} />
      </Link>
      <WorkspaceSwitcher />

      <div data-sidebar-scroll className="min-h-0 flex-1 scroll-py-3 overflow-y-auto overscroll-contain px-3 pb-2">
        <PillGroup watch={`${current}|${coursesOpen}|${activeCourses.length}`}>
          <nav className="flex flex-col gap-px">{NAV.map(link)}</nav>

          <SectionLabel>From Canvas</SectionLabel>
          <nav className="flex flex-col gap-px">{CANVAS.map(link)}</nav>

          <SectionLabel>Yours</SectionLabel>
          <nav className="flex flex-col gap-px">{ORGANIZE.map(link)}</nav>

          <button
            onClick={() => setCoursesOpen((v) => !v)}
            className="flex w-full items-center justify-between px-2.5 pb-1 pt-4 text-[11.5px] font-semibold text-foreground-subtle transition-colors hover:text-foreground-muted"
          >
            Classes
            <ChevronDown className={cn("size-3.5 transition-transform duration-300", !coursesOpen && "-rotate-90")} />
          </button>
          {/* Grid-rows 0fr→1fr animates to the real height smoothly, no JS measuring. */}
          <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]", coursesOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
            <div className="flex min-h-0 flex-col gap-px overflow-hidden">
              {activeCourses.length === 0 && <p className="px-2.5 py-1 text-[12px] text-foreground-subtle">No classes yet</p>}
              {activeCourses.map((c) => {
                const active = current === `/courses/${c.id}`;
                return (
                  <Link
                    key={c.id}
                    href={`/courses/${c.id}`}
                    data-active={active || undefined}
                    tabIndex={coursesOpen ? undefined : -1}
                    className={cn(ROW, active ? "text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}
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
        </PillGroup>
      </div>

      <div className="shrink-0 border-t border-border px-3 pt-2">
        <PillGroup watch={current} className="flex flex-col gap-px">
          {BOTTOM.map(link)}
          {me?.user?.isAdmin && (
            <Link
              prefetch
              href="/admin"
              className={cn(ROW, pathname === "/admin" ? "bg-accent-soft text-accent" : "text-accent/80 hover:bg-accent-soft hover:text-accent")}
            >
              <ShieldCheck className="size-4 shrink-0" strokeWidth={2} />
              <span className="min-w-0 flex-1 truncate">Admin</span>
            </Link>
          )}
        </PillGroup>
      </div>
    </aside>
  );
}
