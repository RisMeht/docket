"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sun,
  CalendarDays,
  CalendarRange,
  BookOpen,
  Star,
  AlertTriangle,
  CheckCircle2,
  StickyNote,
  BarChart3,
  Settings,
  ChevronDown,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useCourses } from "@/lib/hooks";

const NAV = [
  { href: "/today", label: "Today", icon: Sun },
  { href: "/upcoming", label: "Upcoming", icon: CalendarDays },
  { href: "/calendar", label: "Calendar", icon: CalendarRange },
];

const ORGANIZE = [
  { href: "/starred", label: "Starred", icon: Star },
  { href: "/missing", label: "Missing", icon: AlertTriangle },
  { href: "/completed", label: "Completed", icon: CheckCircle2 },
  { href: "/notes", label: "Notes", icon: StickyNote },
];

const BOTTOM = [
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

function NavLink({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof Sun; active: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150",
        active
          ? "bg-accent-soft text-accent"
          : "text-foreground-muted hover:bg-white/[0.05] hover:text-foreground"
      )}
    >
      <Icon className="size-[15px] shrink-0" strokeWidth={2} />
      <span className="truncate">{label}</span>
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { courses } = useCourses();
  const [coursesOpen, setCoursesOpen] = useState(true);
  const activeCourses = courses.filter((c) => c.isActive && !c.archived);

  return (
    <aside className="hidden w-[248px] shrink-0 flex-col border-r border-border bg-background-elevated px-3 py-4 md:flex">
      <div className="flex items-center gap-2 px-2 pb-5">
        <div className="flex size-7 items-center justify-center rounded-[8px] bg-accent shadow-[0_2px_8px_rgba(76,126,255,0.4)]">
          <span className="text-[13px] font-bold text-white">D</span>
        </div>
        <span className="text-[15px] font-semibold tracking-tight">Docket</span>
      </div>

      <nav className="flex flex-col gap-0.5">
        {NAV.map((item) => (
          <NavLink key={item.href} {...item} active={pathname === item.href} />
        ))}
      </nav>

      <div className="mt-5">
        <button
          onClick={() => setCoursesOpen((v) => !v)}
          className="flex w-full items-center justify-between px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle"
        >
          Courses
          <ChevronDown className={cn("size-3 transition-transform", coursesOpen && "rotate-180")} />
        </button>
        {coursesOpen && (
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
                    ? "bg-accent-soft text-accent"
                    : "text-foreground-muted hover:bg-white/[0.05] hover:text-foreground"
                )}
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: c.color }} />
                <span className="truncate">{c.courseCode ?? c.name}</span>
              </Link>
            ))}
            <Link
              href="/courses"
              className="px-2.5 py-1.5 text-[12px] text-foreground-subtle hover:text-foreground-muted"
            >
              View all courses →
            </Link>
          </div>
        )}
      </div>

      <div className="mt-5">
        <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">
          Organize
        </p>
        <nav className="mt-1 flex flex-col gap-0.5">
          {ORGANIZE.map((item) => (
            <NavLink key={item.href} {...item} active={pathname === item.href} />
          ))}
        </nav>
      </div>

      <div className="mt-auto flex flex-col gap-0.5 pt-4">
        {BOTTOM.map((item) => (
          <NavLink key={item.href} {...item} active={pathname === item.href} />
        ))}
      </div>
    </aside>
  );
}
