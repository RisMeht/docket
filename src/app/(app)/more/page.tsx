"use client";

import Link from "next/link";
import { useState } from "react";
import { openUi } from "@/lib/ui-bus";
import { Sun, Mail, Search, SlidersHorizontal, ShoppingBag, Palette, BookOpen, CheckCircle2, EyeOff, AlertTriangle, BarChart3, CalendarDays, CalendarClock, ChevronRight, Folder, GraduationCap, History, Settings, Sparkles, Star, StickyNote, UserPlus } from "@/components/icons";
import { useAssignments } from "@/lib/hooks";
import { useRewards } from "@/lib/use-rewards";
import { useMe } from "@/lib/hooks";
import { countMissing } from "@/lib/counts";
import { Page } from "@/components/layout/page";
import { PageHeading } from "@/components/page-heading";
import { SectionCard } from "@/components/layout/section-card";

/** A small, searchable home for occasional tools on every device. */
export default function MorePage() {
  const { assignments, hiddenCount } = useAssignments();
  const missing = countMissing(assignments);
  const [query, setQuery] = useState("");
  const rewards = useRewards();
  const { data: me } = useMe();

  const groups = [
    { label: "Your space", items: [
      { href: "/notes", label: "Notes", hint: "Your own notes, saved as you type", icon: StickyNote },
      { href: "/rewards", label: "Rewards & shop", hint: rewards.enabled ? "Earned gems, themes and your collection" : "Rewards are off. Your progress is saved", icon: ShoppingBag },
      { href: "/settings", label: "Settings", hint: "Account, Canvas and notifications", icon: Settings },
      { href: "/rewards?tab=overview", label: "Progress", hint: "Your Rewards milestones and earned gems", icon: Sparkles },
      { href: "/rewards?tab=locker", label: "My collection", hint: "Use the things you have unlocked", icon: Sparkles },
      { href: "/rewards?tab=invite", label: "Invite friends", hint: "Invite a friend to Docket", icon: UserPlus },
      { href: "/rewards?tab=guide", label: me?.user?.isGuide ? "Guide dashboard" : "Docket Guides", hint: "Guide tools and community", icon: Star },
      { href: "/analytics", label: "Insights", hint: "Your workload over time", icon: BarChart3 },
      { href: "/updates", label: "What’s new", hint: "The latest Docket improvements", icon: Sparkles },
    ] },
    { label: "From school", items: [
      { href: "/grades", label: "Grades", hint: "Every class, with what-if scores", icon: GraduationCap },
      { href: "/files", label: "My files", hint: "Your Canvas files", icon: Folder },
      { href: "/activity", label: "Recent activity", hint: "Grades, feedback and teacher updates", icon: History },
      { href: "/office-hours", label: "Office hours", hint: "Book a time your teacher has opened", icon: CalendarClock },
      { href: "/today", label: "Today", hint: "Everything to do, including Missing and Done", icon: Sun },
      { href: "/calendar", label: "Calendar", hint: "Plan your day, week and month", icon: CalendarDays },
      { href: "/inbox", label: "Inbox", hint: "Announcements and teacher messages", icon: Mail },
      { href: "/courses", label: "Classes", hint: "Assignments, grades and class materials", icon: BookOpen },
      { href: "/completed", label: "Done", hint: "Finished assignments and tasks", icon: CheckCircle2 },
      { href: "/upcoming", label: "Upcoming", hint: "Everything coming up, soonest first", icon: CalendarDays },
      { href: "/missing", label: "Missing", hint: "Past due and not turned in", icon: AlertTriangle, count: missing },
      { href: "/starred", label: "Starred", hint: "What you pinned", icon: Star },
      { href: "/hidden", label: "Hidden", hint: hiddenCount ? `${hiddenCount} hidden assignments` : "Assignments you have hidden", icon: EyeOff },
    ] },
  ];
  const defaults = new Set(["/notes", "/rewards", "/settings", "/rewards?tab=invite", "/rewards?tab=guide", "/grades", "/files", "/activity", "/office-hours"]);
  const search = query.trim().toLowerCase();
  const visibleGroups = groups.map(group => ({ ...group, items: group.items.filter(item => search ? `${item.label} ${item.hint} ${group.label}`.toLowerCase().includes(search) : defaults.has(item.href)) })).filter(group => group.items.length);

  return (
    <Page>
      <PageHeading title="More" subtitle="Your other tools, together in one place." actions={<div className="flex flex-wrap gap-2"><button onClick={() => openUi("sidebar")} className="glass-control inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold"><SlidersHorizontal className="size-4" /> Customize sidebar</button><button onClick={() => openUi("themes")} className="glass-control inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold"><Palette className="size-4" /> Theme studio</button></div>} />
      <label className="glass-field flex min-h-12 items-center gap-3 rounded-full px-4">
        <Search className="size-4 shrink-0 text-foreground-muted" />
        <input type="search" aria-label="Find a page" placeholder="Find any page or tool" value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent py-3 text-[16px] outline-none placeholder:text-foreground-subtle" />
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
