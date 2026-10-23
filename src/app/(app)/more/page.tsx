"use client";

import Link from "next/link";
import { EyeOff, AlertTriangle, BarChart3, CalendarDays, CalendarClock, ChevronRight, Folder, GraduationCap, History, Settings, Sparkles, Star, StickyNote, UserPlus } from "@/components/icons";
import { useAssignments } from "@/lib/hooks";
import { useRewards } from "@/lib/use-rewards";
import { useMe } from "@/lib/hooks";
import { countMissing } from "@/lib/counts";
import { Page } from "@/components/layout/page";
import { PageHeading } from "@/components/page-heading";
import { SectionCard } from "@/components/layout/section-card";

/** Phone-only hub for every page that doesn't fit in the bottom bar. */
export default function MorePage() {
  const { assignments, hiddenCount } = useAssignments();
  const missing = countMissing(assignments);
  const rewards = useRewards();
  const { data: me } = useMe();

  const groups = [
    {
      label: "Your work",
      items: [
        { href: "/upcoming", label: "Upcoming", hint: "Everything coming up, soonest first", icon: CalendarDays },
        { href: "/missing", label: "Missing", hint: "Past due and not turned in", icon: AlertTriangle, count: missing },
        { href: "/starred", label: "Starred", hint: "What you pinned", icon: Star },
        { href: "/hidden", label: "Hidden", hint: hiddenCount ? `${hiddenCount} hidden assignment${hiddenCount === 1 ? "" : "s"}` : "Assignments you've hidden", icon: EyeOff },
      ],
    },
    {
      label: "From Canvas",
      items: [
        { href: "/grades", label: "Grades", hint: "Every class, with what-if scores", icon: GraduationCap },
        { href: "/activity", label: "Recent activity", hint: "Grades, feedback and updates", icon: History },
        { href: "/files", label: "My files", hint: "Your Canvas files", icon: Folder },
        { href: "/office-hours", label: "Office hours", hint: "Book time with a teacher", icon: CalendarClock },
      ],
    },
    {
      label: "Rewards",
      items: [
        { href: "/rewards", label: "Rewards", hint: rewards.enabled ? "Streak, gems, shop and league" : "Off. Tap to turn on", icon: Sparkles },
        { href: "/invite", label: "Invite friends", hint: "You both get 300 gems", icon: UserPlus },
        { href: "/guide", label: me?.user?.isGuide ? "Guide dashboard" : "Docket Guides", hint: me?.user?.isGuide ? "Your Guide powers" : "How Guides are picked", icon: Star },
      ],
    },
    {
      label: "Yours",
      items: [
        { href: "/notes", label: "Notes", hint: "Your own notes", icon: StickyNote },
        { href: "/analytics", label: "Insights", hint: "Your workload over time", icon: BarChart3 },
        { href: "/settings", label: "Settings", hint: "Account, Canvas, notifications", icon: Settings },
      ],
    },
  ];

  return (
    <Page>
      <PageHeading title="More" subtitle="Everything else in Docket" />
      <div className="grid gap-4 md:grid-cols-2">
        {groups.map((g) => (
          <SectionCard key={g.label} title={g.label}>
            {g.items.map((item) => (
              <Link key={item.href} href={item.href} className="group flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 transition-colors hover:bg-overlay-hover">
                <item.icon className="size-[18px] shrink-0 text-foreground-subtle transition-colors group-hover:text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium text-foreground">{item.label}</span>
                  <span className="block truncate text-[13px] text-foreground-muted">{item.hint}</span>
                </span>
                {"count" in item && !!item.count && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[12px] font-semibold tabular-nums text-danger">{item.count}</span>}
                <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
              </Link>
            ))}
          </SectionCard>
        ))}
      </div>
    </Page>
  );
}
