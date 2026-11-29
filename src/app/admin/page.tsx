"use client";

import { Fragment, Suspense, useCallback, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, Zap, Users, MessagesSquare, Megaphone, BarChart3, Mail, Bug, Sparkles, Power, ScrollText, Search, ArrowLeft, Star, Layers, Heart, Eye, TrendingUp, Crown, Gift, Plus, X, ChevronDown } from "@/components/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { GrowthSection } from "@/components/admin/growth-referrals";
import { DocketWordmark } from "@/components/logo";
import { cn } from "@/lib/utils";
import { OverviewSection } from "@/components/admin/overview";
import { HealthSection } from "@/components/admin/health";
import { WatchSection } from "@/components/admin/watch";
import { RetentionSection } from "@/components/admin/retention";
import { LeaguesSection } from "@/components/admin/leagues";
import { UsersSection } from "@/components/admin/users";
import { UserDrawer } from "@/components/admin/user-drawer";
import { MessagesSection } from "@/components/admin/messages";
import { BroadcastsSection } from "@/components/admin/broadcasts";
import { AiSection, AuditSection, SiteSection } from "@/components/admin/system";
import { UsersTab } from "@/components/admin/legacy";
import { FeedbackSection } from "@/components/admin/feedback";
import { AnalyticsTab } from "@/components/admin/analytics-tab";
import { EmailTab } from "@/components/admin/email-tab";
import { FeaturesSection, GuidesSection, RewardsSection } from "@/components/admin/growth";
import { CommandK } from "@/components/admin/command-k";
import { useAnalytics, useOverview } from "@/components/admin/data";

// Grouped by what you're there to do: run it, know the students, talk to
// them, the game, the product, and the switches.
const SECTIONS = [
  { id: "overview", group: "Today", label: "Overview", icon: LayoutDashboard, desc: "What needs you, what's happening and how Docket is doing." },
  { id: "watch", group: "Today", label: "Watch", icon: Eye, desc: "Who's in Docket right now, what's been happening, and each student's day in numbers." },
  { id: "health", group: "Today", label: "Health", icon: Heart, desc: "Signups, Canvas connections, coursework and reach at a glance." },
  { id: "users", group: "Students", label: "Students", icon: Users, desc: "Everyone, searchable. Click anyone for the full picture." },
  { id: "retention", group: "Students", label: "Retention", icon: TrendingUp, desc: "Who's sticking, who's slipping and who's gone quiet, with a health score for everyone." },
  { id: "guides", group: "Students", label: "Guides", icon: Star, desc: "Reward your best students at three levels: Rising, Guide and OG. Docket suggests who's ready." },
  { id: "growth", group: "Students", label: "Growth", icon: Gift, desc: "Invites, Ambassadors, the leaderboard and the gems boost." },
  { id: "messages", group: "Talk", label: "Messages", icon: MessagesSquare, desc: "Private conversations. Students can reply from Docket." },
  { id: "feedback", group: "Talk", label: "Feedback", icon: Bug, desc: "Bug reports, ideas and ratings from students. Set a status, reply, and tell them when it's fixed." },
  { id: "broadcasts", group: "Talk", label: "Broadcasts", icon: Megaphone, desc: "Pop-ups, banners and urgent notices, targeted and scheduled." },
  { id: "email", group: "Talk", label: "Email", icon: Mail, desc: "Designed emails to everyone, a segment, or hand-picked students." },
  { id: "leagues", group: "Game", label: "Leagues", icon: Crown, desc: "Every league this week, live, with owner moves up and down." },
  { id: "rewards", group: "Game", label: "Rewards", icon: Sparkles, desc: "Streaks, levels, badges and the shop." },
  { id: "analytics", group: "Product", label: "Analytics", icon: BarChart3, desc: "Usage, cohorts and day-by-day numbers in depth." },
  { id: "features", group: "Product", label: "Features", icon: Layers, desc: "Which parts of Docket students actually use." },
  { id: "ai", group: "Product", label: "AI usage", icon: Zap, desc: "Assistant questions, tokens and cost." },
  { id: "site", group: "System", label: "Site", icon: Power, desc: "Switches, maintenance mode and accounts." },
  { id: "audit", group: "System", label: "Audit log", icon: ScrollText, desc: "A record of every admin action." },
] as const;
// Old links (and muscle memory) for sections that were renamed.
const RENAMED: Record<string, string> = { live: "watch" };
type SectionId = (typeof SECTIONS)[number]["id"];

export default function AdminPage() {
  return (
    <Suspense>
      <Admin />
    </Suspense>
  );
}

function Admin() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const asked = params.get("s");
  const section = (SECTIONS.find((s) => s.id === (asked && RENAMED[asked] ? RENAMED[asked] : asked))?.id ?? "overview") as SectionId;
  const userId = params.get("u");
  const [kOpen, setKOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [preset, setPreset] = useState<{ ids: string[]; n: number } | null>(null);
  const { data } = useAnalytics();
  const { data: ov } = useOverview();

  const setParams = useCallback(
    (next: Record<string, string | null>) => {
      const p = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(next)) {
        if (v === null) p.delete(k);
        else p.set(k, v);
      }
      router.push(`${pathname}?${p.toString()}`, { scroll: false });
    },
    [params, pathname, router]
  );
  const go = useCallback((id: string) => setParams({ s: id }), [setParams]);
  const openUser = useCallback((id: string) => setParams({ u: id }), [setParams]);
  const toCompose = useCallback(
    (kind: "message" | "broadcast", ids: string[]) => {
      setPreset({ ids, n: Date.now() });
      setParams({ s: kind === "message" ? "messages" : "broadcasts", u: null });
    },
    [setParams]
  );

  const meta = SECTIONS.find((s) => s.id === section)!;
  const badge: Partial<Record<SectionId, number>> = {
    watch: data?.live.people,
    messages: ov?.attention.unreadReplies,
    feedback: ov?.attention.openBugs,
  };

  const groups = SECTIONS.reduce<{ name: string; items: (typeof SECTIONS)[number][] }[]>((acc, x) => {
    const g = acc.find((y) => y.name === x.group);
    if (g) g.items.push(x);
    else acc.push({ name: x.group, items: [x] });
    return acc;
  }, []);
  const live = data?.live.people ?? 0;
  const newActions = [
    { label: "Pop-up or banner", icon: Megaphone, run: () => toCompose("broadcast", []) },
    { label: "Invite push", icon: Gift, run: () => { try { sessionStorage.setItem("docket-admin-template", "invite"); } catch {} go("broadcasts"); } },
    { label: "Message", icon: MessagesSquare, run: () => toCompose("message", []) },
    { label: "Email", icon: Mail, run: () => go("email") },
  ];

  return (
    <div className="flex min-h-dvh">
      <aside className="admin-rail sticky top-0 hidden h-dvh w-[252px] shrink-0 flex-col border-r border-[var(--admin-line)] lg:flex">
        <div className="flex items-center gap-2 px-5 pb-3 pt-5">
          <DocketWordmark size={20} />
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">Command</span>
        </div>
        <div className="px-3">
          <button onClick={() => setKOpen(true)} className="admin-card flex h-9 w-full items-center gap-2 rounded-[12px] px-3 text-[13px] text-foreground-muted">
            <Search className="size-3.5" /> Search
            <kbd className="ml-auto rounded-md bg-overlay-hover px-1.5 text-[11px] text-foreground-subtle">⌘K</kbd>
          </button>
        </div>
        <nav className="mt-2 flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3">
          {groups.map((g) => (
            <Fragment key={g.name}>
              <p className="px-3 pb-0.5 pt-3 text-[12px] font-semibold text-foreground-subtle">{g.name}</p>
              {g.items.map((s) => (
                <button
                  key={s.id}
                  onClick={() => go(s.id)}
                  aria-current={section === s.id ? "page" : undefined}
                  className={cn("relative flex items-center gap-2.5 rounded-[11px] px-3 py-[6px] text-[14px] font-medium transition-colors", section === s.id ? "text-accent" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}
                >
                  {section === s.id && <motion.span layoutId="admin-nav" className="absolute inset-0 rounded-[11px] bg-accent-soft" transition={{ type: "spring", stiffness: 520, damping: 42 }} />}
                  <s.icon className="relative size-[17px]" weight={section === s.id ? "bold" : undefined} />
                  <span className="relative">{s.label}</span>
                  {!!badge[s.id] && <span className={cn("relative ml-auto min-w-5 rounded-full px-1.5 py-px text-center text-[11px] font-semibold tabular-nums", s.id === "watch" ? "bg-success/15 text-success" : "bg-accent text-accent-foreground")}>{badge[s.id]}</span>}
                </button>
              ))}
            </Fragment>
          ))}
        </nav>
        <div className="border-t border-[var(--admin-line)] p-3">
          <Link href="/today" className="flex items-center gap-2 rounded-[11px] px-3 py-2 text-[13px] font-medium text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
            <ArrowLeft className="size-4" /> Back to Docket
          </Link>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="admin-head sticky top-0 z-30 border-b border-[var(--admin-line)] backdrop-blur-xl">
          <div className="mx-auto flex w-full max-w-[1280px] items-center gap-3 px-4 py-3 sm:px-6 lg:px-10">
            <div className="flex items-center gap-2 lg:hidden">
              <DocketWordmark size={18} />
            </div>
            <button onClick={() => setNavOpen(true)} className="flex min-w-0 items-center gap-1.5 rounded-full bg-overlay-hover px-3 py-1.5 text-[13px] font-semibold text-foreground lg:hidden">
              <meta.icon className="size-4 text-accent" /> <span className="truncate">{meta.label}</span> <ChevronDown className="size-3.5 text-foreground-subtle" />
            </button>
            <p className="hidden text-[13px] text-foreground-subtle lg:block">
              {meta.group} <span className="px-1">/</span> <span className="font-semibold text-foreground">{meta.label}</span>
            </p>
            <div className="ml-auto flex items-center gap-2">
              <button onClick={() => go("watch")} className="flex items-center gap-1.5 rounded-full bg-overlay-hover px-3 py-1.5 text-[13px] font-semibold text-foreground" title="Who's in Docket right now">
                <span className="relative flex size-2">
                  {live > 0 && <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60" />}
                  <span className={cn("relative size-2 rounded-full", live > 0 ? "bg-success" : "bg-foreground-subtle")} />
                </span>
                <span className="tabular-nums">{live}</span>
                <span className="hidden text-foreground-muted sm:inline">online</span>
              </button>
              <button onClick={() => setKOpen(true)} className="grid size-8 place-items-center rounded-full bg-overlay-hover lg:hidden" aria-label="Search">
                <Search className="size-4" />
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex h-8 items-center gap-1.5 rounded-full bg-accent px-3.5 text-[13px] font-semibold text-accent-foreground transition-[opacity,scale] hover:opacity-95 active:scale-[0.97]">
                    <Plus className="size-4" weight="bold" /> <span className="hidden sm:inline">New</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  {newActions.map((a) => (
                    <DropdownMenuItem key={a.label} onClick={a.run}>
                      <a.icon className="size-3.5 text-accent" /> {a.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mb-6">
            <h1 className="text-[28px] font-semibold tracking-tight text-foreground sm:text-[32px]">{meta.label}</h1>
            <p className="mt-1 max-w-[70ch] text-[14px] text-foreground-muted">{meta.desc}</p>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={section} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}>
              {section === "overview" && <OverviewSection openUser={openUser} go={go} />}
              {section === "health" && <HealthSection go={go} openUser={openUser} />}
              {section === "watch" && <WatchSection openUser={openUser} />}
              {section === "retention" && <RetentionSection openUser={openUser} onBulk={toCompose} />}
              {section === "leagues" && <LeaguesSection openUser={openUser} />}
              {section === "users" && <UsersSection openUser={openUser} onBulk={toCompose} />}
              {section === "messages" && <MessagesSection key={preset?.n ?? 0} preset={preset?.ids ?? null} />}
              {section === "broadcasts" && <BroadcastsSection key={preset?.n ?? 0} preset={preset?.ids ?? null} />}
              {section === "rewards" && <RewardsSection openUser={openUser} />}
              {section === "features" && <FeaturesSection />}
              {section === "guides" && <GuidesSection openUser={openUser} />}
              {section === "growth" && <GrowthSection openUser={openUser} go={go} />}
              {section === "analytics" && <AnalyticsTab />}
              {section === "email" && <EmailTab />}
              {section === "feedback" && <FeedbackSection openUser={openUser} go={go} />}
              {section === "ai" && <AiSection openUser={openUser} />}
              {section === "site" && (
                <div className="flex flex-col gap-6">
                  <SiteSection />
                  <div>
                    <h2 className="mb-3 text-[16px] font-semibold text-foreground">Accounts</h2>
                    <UsersTab />
                  </div>
                </div>
              )}
              {section === "audit" && <AuditSection openUser={openUser} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Phones: every section in a sheet, grouped, instead of a chip bar. */}
      <AnimatePresence>
        {navOpen && (
          <motion.div key="admin-nav-sheet" className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <button aria-label="Close" onClick={() => setNavOpen(false)} className="absolute inset-0 bg-black/30 backdrop-blur-sm" />
            <motion.nav initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }} className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[28px] bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3">
              <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-overlay-hover-strong" />
              <div className="mb-1 flex items-center justify-between">
                <p className="text-[16px] font-semibold text-foreground">Sections</p>
                <button onClick={() => setNavOpen(false)} className="grid size-8 place-items-center rounded-full bg-overlay-hover" aria-label="Close">
                  <X className="size-4" />
                </button>
              </div>
              {groups.map((g) => (
                <div key={g.name} className="mt-3">
                  <p className="mb-1.5 text-[12px] font-semibold text-foreground-subtle">{g.name}</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {g.items.map((s) => (
                      <button key={s.id} onClick={() => { go(s.id); setNavOpen(false); }} className={cn("flex items-center gap-2 rounded-[14px] px-3 py-2.5 text-left text-[14px] font-medium", section === s.id ? "bg-accent-soft text-accent" : "bg-overlay-hover text-foreground")}>
                        <s.icon className="size-4 shrink-0" />
                        <span className="min-w-0 flex-1 truncate">{s.label}</span>
                        {!!badge[s.id] && <span className="text-[11px] font-semibold tabular-nums opacity-70">{badge[s.id]}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <Link href="/today" className="mt-4 flex items-center justify-center gap-2 rounded-full bg-overlay-hover py-2.5 text-[14px] font-semibold text-foreground">
                <ArrowLeft className="size-4" /> Back to Docket
              </Link>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      <UserDrawer userId={userId} onClose={() => setParams({ u: null })} onPopup={(ids) => toCompose("broadcast", ids)} />
      <CommandK
        open={kOpen}
        onOpenChange={setKOpen}
        sections={SECTIONS.map((s) => ({ id: s.id, label: s.label }))}
        users={data?.users ?? []}
        go={go}
        openUser={openUser}
        newMessage={() => toCompose("message", [])}
        newBroadcast={() => toCompose("broadcast", [])}
      />
    </div>
  );
}
