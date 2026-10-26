"use client";

import Link from "next/link";
import { useState } from "react";
import { openUi } from "@/lib/ui-bus";
import { Sun, Mail, Search, ShoppingBag, Palette, BookOpen, CheckCircle2, EyeOff, AlertTriangle, BarChart3, CalendarDays, CalendarClock, ChevronRight, Folder, GraduationCap, History, Settings, Sparkles, Star, StickyNote, UserPlus } from "@/components/icons";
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
  const [query, setQuery] = useState("");
  const rewards = useRewards();
  const { data: me } = useMe();

  const groups = [
    { label: "Every day", items: [
      { href: "/today", label: "Today", hint: "Your next assignment and everything to do", icon: Sun },
      { href: "/calendar", label: "Calendar", hint: "Plan your day, week and month", icon: CalendarDays },
      { href: "/inbox", label: "Inbox", hint: "Announcements and messages from teachers", icon: Mail },
    ] },
    {
      label: "Your work",
      items: [
        { href: "/courses", label: "Classes", hint: "Assignments, materials and discussions", icon: BookOpen },
        { href: "/completed", label: "Done", hint: "Finished assignments and tasks", icon: CheckCircle2 },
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
      label: "Progress & personalization",
      items: [
        { href: "/rewards?tab=shop", label: "Shop", hint: "Spend earned gems on themes and more", icon: ShoppingBag },
        { href: "/rewards?tab=locker", label: "My collection", hint: "Use the things you have unlocked", icon: Sparkles },
        { href: "/rewards", label: "Rewards", hint: rewards.enabled ? "Your progress, milestones and earned gems" : "Off. Tap to turn on", icon: Sparkles },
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
        { href: "/updates", label: "What’s new", hint: "The latest Docket improvements", icon: Sparkles },
      ],
    },
  ];

  const visibleGroups = groups.map(group => ({ ...group, items: group.items.filter(item => (query.trim() || (group.label !== "Every day" && !["/invite", "/guide"].includes(item.href))) && `${item.label} ${item.hint} ${group.label}`.toLowerCase().includes(query.trim().toLowerCase())) })).filter(group => group.items.length);

  return (
    <Page>
      <PageHeading title="Explore Docket" subtitle="Find a page or make Docket feel like yours." actions={<button onClick={() => openUi("themes")} className="glass-control inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold"><Palette className="size-4" /> Theme studio</button>} />
      <label className="glass-field flex min-h-12 items-center gap-3 rounded-full px-4">
        <Search className="size-4 shrink-0 text-foreground-muted" />
        <input type="search" aria-label="Find a page" placeholder="Find a page, like Shop or Grades" value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent py-3 text-[16px] outline-none placeholder:text-foreground-subtle" />
      </label>
      {visibleGroups.length === 0 && <p role="status" className="py-8 text-center text-[14px] text-foreground-muted">No pages match “{query}”. Try a shorter name.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {visibleGroups.map((g) => (
          <SectionCard key={g.label} title={g.label}>
            {g.items.map((item) => (
              <Link key={item.href} href={item.href} className="group flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 transition-colors hover:bg-overlay-hover">
                <item.icon className="size-[18px] shrink-0 text-foreground-subtle transition-colors group-hover:text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium text-foreground">{item.label}</span>
                  <span className="block text-[13px] leading-relaxed text-foreground-muted">{item.hint}</span>
                </span>
                {"count" in item && typeof item.count === "number" && item.count > 0 && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[12px] font-semibold tabular-nums text-danger">{item.count}</span>}
                <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
              </Link>
            ))}
          </SectionCard>
        ))}
      </div>
    </Page>
  );
}
