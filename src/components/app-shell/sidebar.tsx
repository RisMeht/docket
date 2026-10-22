"use client";

import { AnimatedNumber } from "@/components/motion/animated-number";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sun,
  CalendarRange,
  StickyNote,
  GraduationCap,
  Settings,
  ChevronDown,
  Mail, LayoutGrid, Flame } from "@/components/icons";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useCourses, useAssignments, useTasks } from "@/lib/hooks";
import { useInboxFeed } from "@/lib/inbox-feed";
import { countDueToday, countMissing } from "@/lib/counts";
import { DocketWordmark } from "@/components/logo";
import { useUnseenUpdate } from "@/lib/use-unseen-update";
import { WorkspaceSwitcher } from "@/components/app-shell/workspace-switcher";
import { isEditions } from "@/lib/design";

// Kept deliberately short. Upcoming / Missing / Starred live as tabs and
// cards on Today; Insights and Admin are in the avatar menu.
const NAV = [
  { href: "/today", label: "Today", icon: Sun, tourId: "today-nav" },
  { href: "/calendar", label: "Calendar", icon: CalendarRange, tourId: "calendar-nav" },
  { href: "/inbox", label: "Inbox", icon: Mail, tourId: "updates-nav" },
  { href: "/grades", label: "Grades", icon: GraduationCap },
  { href: "/notes", label: "Notes", icon: StickyNote, tourId: "notes-nav" },
];

// Shown only while Rewards is on, so it's one click away instead of hidden
// behind the streak chip.
const REWARDS = { href: "/rewards", label: "Rewards", icon: Flame, tourId: undefined as string | undefined };

const BOTTOM = [
  { href: "/more", label: "More", icon: LayoutGrid },
  { href: "/settings", label: "Settings", icon: Settings },
];

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

const ROW = "relative z-[1] flex items-center gap-2.5 rounded-[10px] px-2.5 py-[7px] text-[13.5px] font-medium transition-colors duration-200";

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  tourId,
  count,
  hint,
  numeral,
}: {
  numeral?: string;
  href: string;
  label: string;
  icon: typeof Sun;
  active: boolean;
  tourId?: string;
  count?: number;
  /** A small note on the right (a version, or a dot for something new). */
  hint?: React.ReactNode;
}) {
  if (isEditions)
    // An index, like a printed edition's contents: bold names, a dotted
    // leader to the active one, roman numerals on the right.
    return (
      <Link prefetch href={href} data-tour={tourId} data-active={active || undefined} className="ed-index-row">
        <span className="min-w-0 truncate">{label}</span>
        {!!count && <span className="text-[11px] font-semibold tabular-nums text-accent">{count > 99 ? "99+" : count}</span>}
        {hint}
        <span className="ed-leader" aria-hidden />
        {numeral && <span className="ed-numeral">{numeral}</span>}
      </Link>
    );
  return (
    <Link
      prefetch
      href={href}
      data-tour={tourId}
      data-active={active || undefined}
      className={cn(ROW, active ? "text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}
    >
      <Icon className={cn("size-[18px] shrink-0 transition-colors duration-200", active && "text-accent")} weight={active ? "bold" : "duotone"} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint}
      {!!count && (
        <span
          className={cn(
            "shrink-0 rounded-full px-1.5 py-px text-[10.5px] font-semibold tabular-nums",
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

export function Sidebar() {
  const pathname = usePathname();
  const { courses } = useCourses();
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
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
  const unseenUpdate = useUnseenUpdate();
  const starredCount = assignments.filter((a) => a.starred).length + tasks.filter((t) => t.starred).length;
  const COUNTS: Record<string, number> = {
    "/today": countDueToday(assignments, tasks, tz),
    "/missing": countMissing(assignments),
    "/inbox": unreadCount,
    "/starred": starredCount,
  };
  const { data: rewards } = useSWR<{ state: { prefs?: { enabled?: boolean } } | null; shared: boolean }>("/api/rewards", fetcher, { revalidateOnFocus: false, dedupingInterval: 30_000 });
  const showRewards = !!rewards && !rewards.shared && rewards.state?.prefs?.enabled !== false;
  const link = (item: (typeof NAV)[number] | (typeof BOTTOM)[number] | typeof REWARDS, i: number) => (
    <NavLink
      key={item.href}
      {...item}
      numeral={ROMAN[i]}
      active={current === item.href}
      count={COUNTS[item.href]}
      hint={item.href === "/settings" && unseenUpdate ? <span aria-label="Something new" className="size-1.5 shrink-0 rounded-full bg-accent" /> : undefined}
    />
  );

  return (
    // A floating glass panel with breathing room around it (macOS / Superlist
    // style) rather than a bar glued to the window edge.
    <aside onClickCapture={onNav} className="relative z-10 hidden w-[268px] shrink-0 py-3 pl-3 md:flex">
      <div className="ed-sidebar glass flex w-full flex-col rounded-[24px] py-4">
      <Link href="/today" prefetch className="px-5 pb-3">
        <DocketWordmark size={26} />
      </Link>
      <WorkspaceSwitcher />

      <div data-sidebar-scroll className="min-h-0 flex-1 scroll-py-3 overflow-y-auto overscroll-contain px-3 pb-2">
        <PillGroup watch={`${current}|${coursesOpen}|${activeCourses.length}`}>
          <nav className={cn("flex flex-col", isEditions ? "gap-0.5 pt-3" : "gap-px")}>{(showRewards ? [...NAV, REWARDS] : NAV).map(link)}</nav>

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
                    prefetch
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
          {BOTTOM.map((b, i) => link(b, i + (showRewards ? NAV.length + 1 : NAV.length)))}
        </PillGroup>
      </div>
      </div>
    </aside>
  );
}
