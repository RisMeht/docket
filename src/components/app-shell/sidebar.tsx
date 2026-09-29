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
  BookOpen,
  ShieldCheck,
  Mail,
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useAssignments, useTasks, useMe } from "@/lib/hooks";
import { useInboxFeed } from "@/lib/inbox-feed";
import { countDueToday, countMissing } from "@/lib/counts";
import { DocketWordmark } from "@/components/logo";
import { WorkspaceSwitcher } from "@/components/app-shell/workspace-switcher";

// One short list, no scrolling: the pages used daily on top, the rest at
// the bottom. Classes open the class grid instead of listing every course.
const NAV = [
  { href: "/today", label: "Today", icon: Sun, tourId: "today-nav" },
  { href: "/upcoming", label: "Upcoming", icon: CalendarDays, tourId: "upcoming-nav" },
  { href: "/calendar", label: "Calendar", icon: CalendarRange, tourId: "calendar-nav" },
  { href: "/missing", label: "Missing", icon: AlertTriangle, tourId: "missing-nav" },
  { href: "/inbox", label: "Inbox", icon: Mail, tourId: "updates-nav" },
  { href: "/courses", label: "Classes", icon: BookOpen },
  { href: "/grades", label: "Grades", icon: GraduationCap },
];

const BOTTOM = [
  { href: "/starred", label: "Starred", icon: Star, tourId: "starred-nav" },
  { href: "/notes", label: "Notes", icon: StickyNote, tourId: "notes-nav" },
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
        "relative flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-[7px] text-[13.5px] font-medium transition-colors duration-150",
        active ? "text-foreground" : "text-foreground-muted hover:text-foreground"
      )}
    >
      {active && (
        <motion.div
          layoutId={layoutId}
          className="segment-pill inset-0 rounded-[var(--radius-md)]"
          style={{ position: "absolute" }}
          transition={{ type: "spring", stiffness: 380, damping: 34 }}
        />
      )}
      {!active && (
        <span className="absolute inset-0 rounded-[var(--radius-md)] bg-transparent transition-colors duration-150 hover:bg-overlay-hover" />
      )}
      <Icon className={cn("relative size-4 shrink-0", active && "text-accent")} strokeWidth={2} />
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
  const { assignments, timezone } = useAssignments();
  const { tasks } = useTasks();
  const { data: me } = useMe();

  const tz = timezone ?? "America/New_York";
  const dueToday = countDueToday(assignments, tasks, tz);
  const missingCount = countMissing(assignments);
  const starredCount = assignments.filter((a) => a.starred).length + tasks.filter((t) => t.starred).length;
  const { unreadCount } = useInboxFeed();
  const COUNTS: Record<string, number> = { "/today": dueToday, "/missing": missingCount, "/inbox": unreadCount, "/starred": starredCount };

  return (
    <aside className="glass glass-edge-r relative z-10 hidden w-[264px] shrink-0 flex-col py-4 md:flex">
      <Link href="/today" className="px-5 pb-4">
        <DocketWordmark size={26} />
      </Link>
      <WorkspaceSwitcher />

      <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3 pt-1">
        {NAV.map((item) => (
          <NavLink
            key={item.href}
            {...item}
            active={pathname === item.href || pathname.startsWith(item.href + "/")}
            layoutId="sidebar-active"
            count={COUNTS[item.href]}
          />
        ))}
      </nav>

      <div className="flex shrink-0 flex-col gap-0.5 border-t border-border px-3 pt-3">
        {BOTTOM.map((item) => (
          <NavLink key={item.href} {...item} active={pathname === item.href} layoutId="sidebar-active" count={COUNTS[item.href]} />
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
