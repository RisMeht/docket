"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sun,
  CalendarDays,
  CalendarRange,
  Megaphone,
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
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useCourses, useAssignments, useTasks, useDiscussions, useMe, useInbox } from "@/lib/hooks";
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
  { href: "/inbox", label: "Inbox", icon: Mail },
  { href: "/updates", label: "Announcements", icon: Megaphone, tourId: "updates-nav" },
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

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  layoutId,
  tourId,
  count,
}: {
  href: string;
  label: string;
  icon: typeof Sun;
  active: boolean;
  layoutId: string;
  tourId?: string;
  count?: number;
}) {
  return (
    <Link
      href={href}
      data-tour={tourId}
      className={cn(
        "relative flex items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150",
        active ? "text-foreground" : "text-foreground-muted hover:text-foreground"
      )}
    >
      {active && (
        <motion.div
          layoutId={layoutId}
          className="absolute inset-0 rounded-[var(--radius-md)] bg-overlay-hover-strong"
          transition={{ type: "spring", stiffness: 340, damping: 32 }}
        />
      )}
      {!active && (
        <span className="absolute inset-0 rounded-[var(--radius-md)] bg-transparent transition-colors duration-150 hover:bg-overlay-hover" />
      )}
      <Icon className="relative size-[15px] shrink-0" strokeWidth={2} />
      <span className="relative min-w-0 flex-1 truncate">{label}</span>
      {!!count && (
        <span
          className={cn(
            "relative shrink-0 rounded-full px-1.5 py-px text-[10.5px] font-semibold tabular-nums",
            href === "/missing" ? "bg-danger-soft text-danger" : "bg-overlay-hover-strong text-foreground-muted"
          )}
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { courses } = useCourses();
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  const { data: me } = useMe();
  const [coursesOpen, setCoursesOpen] = useState(true);
  const activeCourses = courses.filter((c) => c.isActive && !c.archived);

  const tz = timezone ?? "America/New_York";
  const dueToday = countDueToday(assignments, tasks, tz);
  const missingCount = countMissing(assignments);
  const starredCount = assignments.filter((a) => a.starred).length + tasks.filter((t) => t.starred).length;
  const NAV_COUNTS: Record<string, number> = { "/today": dueToday, "/missing": missingCount };
  const ORGANIZE_COUNTS: Record<string, number> = { "/starred": starredCount };
  const { threads } = useInbox();
  const CANVAS_COUNTS: Record<string, number> = { "/inbox": threads.filter((t) => t.workflowState === "unread").length };

  return (
    <aside className="glass glass-edge-r relative z-10 hidden w-[264px] shrink-0 flex-col py-4 md:flex">
      <Link href="/today" className="px-5 pb-4">
        <DocketWordmark size={26} />
      </Link>
      <WorkspaceSwitcher />

      <div className="min-h-0 flex-1 overflow-y-auto px-3">
      <nav className="flex flex-col gap-0.5">
        {NAV.map((item) => (
          <NavLink key={item.href} {...item} active={pathname === item.href} layoutId="sidebar-active" count={NAV_COUNTS[item.href]} />
        ))}
      </nav>

      <div className="mt-5">
        <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">
          From Canvas
        </p>
        <nav className="mt-1 flex flex-col gap-0.5">
          {CANVAS.map((item) => (
            <NavLink key={item.href} {...item} active={pathname === item.href} layoutId="sidebar-active" count={CANVAS_COUNTS[item.href]} />
          ))}
        </nav>
      </div>

      <div className="mt-5">
        <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">
          Yours
        </p>
        <nav className="mt-1 flex flex-col gap-0.5">
          {ORGANIZE.map((item) => (
            <NavLink key={item.href} {...item} active={pathname === item.href} layoutId="sidebar-active" count={ORGANIZE_COUNTS[item.href]} />
          ))}
        </nav>
      </div>

      <div className="mt-5">
        <button
          onClick={() => setCoursesOpen((v) => !v)}
          className="flex w-full items-center justify-between px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle transition-colors hover:text-foreground-muted"
        >
          Courses
          <motion.span animate={{ rotate: coursesOpen ? 180 : 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
            <ChevronDown className="size-3" />
          </motion.span>
        </button>
        <AnimatePresence initial={false}>
          {coursesOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="mt-1 flex flex-col gap-0.5">
                {activeCourses.length === 0 && (
                  <p className="px-2.5 py-1 text-[12px] text-foreground-subtle">No courses yet</p>
                )}
                {activeCourses.map((c) => (
                  <Link
                    key={c.id}
                    href={`/courses/${c.id}`}
                    className={cn(
                      "flex items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                      pathname === `/courses/${c.id}`
                        ? "bg-overlay-hover-strong text-foreground"
                        : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground"
                    )}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ background: c.color }} />
                    <span className="truncate">{c.courseCode ?? c.name}</span>
                  </Link>
                ))}
                <Link
                  href="/courses"
                  className="px-2.5 py-1.5 text-[12px] text-foreground-subtle transition-colors hover:text-foreground-muted"
                >
                  View all courses →
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      </div>

      <div className="shrink-0 border-t border-border px-3 pt-3">
        {BOTTOM.map((item) => (
          <NavLink key={item.href} {...item} active={pathname === item.href} layoutId="sidebar-active" />
        ))}
        {me?.user?.isAdmin && (
          <Link
            href="/admin"
            className={cn(
              "mt-0.5 flex items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-[13px] font-medium transition-colors",
              pathname === "/admin" ? "bg-accent-soft text-accent" : "text-accent/80 hover:bg-accent-soft hover:text-accent"
            )}
          >
            <ShieldCheck className="size-[15px] shrink-0" strokeWidth={2} />
            <span className="min-w-0 flex-1 truncate">Admin</span>
          </Link>
        )}
      </div>
    </aside>
  );
}
