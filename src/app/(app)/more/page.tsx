"use client";

import Link from "next/link";
import { AlertTriangle, BarChart3, CalendarDays, CalendarClock, ChevronRight, Folder, GraduationCap, History, Settings, Sparkles, Star, StickyNote, UserPlus } from "@/components/icons";
import { useAssignments } from "@/lib/hooks";
import { useRewards } from "@/lib/use-rewards";
import { useMe } from "@/lib/hooks";
import { countMissing } from "@/lib/counts";

/** Phone-only hub for every page that doesn't fit in the bottom bar. */
export default function MorePage() {
  const { assignments } = useAssignments();
  const missing = countMissing(assignments);
  const rewards = useRewards();
  const { data: me } = useMe();

  const groups = [
    {
      label: "Your work",
      items: [
        { href: "/upcoming", label: "Upcoming", icon: CalendarDays },
        { href: "/missing", label: "Missing", icon: AlertTriangle, count: missing },
        { href: "/starred", label: "Starred", icon: Star },
      ],
    },
    {
      label: "From Canvas",
      items: [
        { href: "/grades", label: "Grades", icon: GraduationCap },
        { href: "/activity", label: "Recent activity", icon: History },
        { href: "/files", label: "My files", icon: Folder },
        { href: "/office-hours", label: "Office hours", icon: CalendarClock },
      ],
    },
    {
      label: "Rewards",
      items: [
        { href: "/rewards", label: rewards.enabled ? "XP, streaks and badges" : "Rewards are off. Tap to turn on", icon: Sparkles },
        { href: "/invite", label: "Invite friends, get 300 gems", icon: UserPlus },
        { href: "/guide", label: me?.user?.isGuide ? "Guide dashboard" : "Docket Guides", icon: Star },
      ],
    },
    {
      label: "Yours",
      items: [
        { href: "/notes", label: "Notes", icon: StickyNote },
        { href: "/analytics", label: "Insights", icon: BarChart3 },
        { href: "/settings", label: "Settings", icon: Settings },
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-4 p-4 pb-28 md:p-6">
      {groups.map((g) => (
        <section key={g.label}>
          <p className="glass-text mb-2 ml-1 w-fit rounded-full px-3 py-1 text-[11.5px] font-semibold uppercase tracking-wide text-foreground-muted">{g.label}</p>
          <div className="glass relative overflow-hidden rounded-[var(--radius-lg)]">
            {g.items.map((item, i) => (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-overlay-hover ${i ? "border-t border-border" : ""}`}>
                <span className="flex size-8 items-center justify-center rounded-[10px] bg-accent-soft text-accent">
                  <item.icon className="size-4" />
                </span>
                <span className="flex-1 text-[15px] font-medium text-foreground">{item.label}</span>
                {"count" in item && !!item.count && (
                  <span className="rounded-full bg-danger px-2 py-0.5 text-[11.5px] font-semibold text-white">{item.count}</span>
                )}
                <ChevronRight className="size-4 text-foreground-subtle" />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
