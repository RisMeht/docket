"use client";

import { Fragment, Suspense, useCallback, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, Zap, Users, MessagesSquare, Megaphone, BarChart3, Mail, Bug, Sparkles, Power, ScrollText, Search, ArrowLeft, Star, Layers, Heart, Eye, TrendingUp, Crown } from "@/components/icons";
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
import { BugReportsTab, UsersTab } from "@/components/admin/legacy";
import { AnalyticsTab } from "@/components/admin/analytics-tab";
import { EmailTab } from "@/components/admin/email-tab";
import { FeaturesSection, GuidesSection, RewardsSection } from "@/components/admin/growth";
import { CommandK } from "@/components/admin/command-k";
import { useAnalytics, useOverview } from "@/components/admin/data";

// Grouped by what you're there to do: run it, know the students, talk to
// them, the game, the product, and the switches.
const SECTIONS = [
  { id: "overview", group: "Command", label: "Overview", icon: LayoutDashboard, desc: "Everything that matters right now, on one screen." },
  { id: "watch", group: "Command", label: "Watch", icon: Eye, desc: "Who's in Docket right now, what's been happening, and each student's day in numbers." },
  { id: "health", group: "Command", label: "Health", icon: Heart, desc: "Signups, Canvas connections, coursework and reach at a glance." },
  { id: "users", group: "Students", label: "Students", icon: Users, desc: "Everyone, searchable. Click anyone for the full picture." },
  { id: "retention", group: "Students", label: "Retention", icon: TrendingUp, desc: "Who's sticking, who's slipping and who's gone quiet, with a health score for everyone." },
  { id: "guides", group: "Students", label: "Guides", icon: Star, desc: "Reward your best students at three levels: Rising, Guide and OG. Docket suggests who's ready." },
  { id: "messages", group: "Talk", label: "Messages", icon: MessagesSquare, desc: "Private conversations. Students can reply from Docket." },
  { id: "feedback", group: "Talk", label: "Feedback", icon: Bug, desc: "Bug reports sent from inside the app." },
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

  return (
    <div className="flex min-h-dvh">
      <aside className="admin-rail sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col gap-1 border-r border-border px-3 py-4 lg:flex">
        <div className="mb-3 flex items-center gap-2 px-2">
          <DocketWordmark size={21} />
          <span className="flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-300 to-orange-400 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
            <Crown className="size-3" /> Owner
          </span>
        </div>
        <button onClick={() => setKOpen(true)} className="glass-field mb-2 flex h-9 items-center gap-2 rounded-[12px] px-3 text-[13px] text-foreground-subtle">
          <Search className="size-3.5" /> Jump to…
          <kbd className="ml-auto rounded bg-overlay-hover px-1.5 text-[11px]">⌘K</kbd>
        </button>
        <nav className="flex flex-col gap-0.5 overflow-y-auto">
          {SECTIONS.map((s, i) => (<Fragment key={s.id}>
            {s.group !== SECTIONS[i - 1]?.group && <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground-subtle first:pt-1">{s.group}</p>}
            <button
              onClick={() => go(s.id)}
              className={cn(
                "relative flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-[14px] font-medium transition-colors",
                section === s.id ? "text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground"
              )}
            >
              {section === s.id && <motion.span layoutId="admin-nav" className="glass-pill absolute inset-0 rounded-[12px]" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              <s.icon className={cn("relative size-4", section === s.id && "text-accent")} />
              <span className="relative">{s.label}</span>
              {!!badge[s.id] && (
                <span className={cn("relative ml-auto rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums", s.id === "watch" ? "bg-success/15 text-success" : "bg-accent text-accent-foreground")}>{badge[s.id]}</span>
              )}
            </button>
          </Fragment>))}
        </nav>
        <Link href="/today" className="mt-auto flex items-center gap-2 rounded-[12px] px-3 py-2 text-[13px] font-medium text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to Docket
        </Link>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Phones and small screens: a scrolling chip bar instead of the rail. */}
        <div className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl lg:hidden">
          <div className="flex items-center gap-2 px-4 pt-3">
            <DocketWordmark size={19} />
            <button onClick={() => setKOpen(true)} className="ml-auto flex size-8 items-center justify-center rounded-full bg-overlay-hover" aria-label="Search">
              <Search className="size-4" />
            </button>
            <Link href="/today" className="text-[13px] font-medium text-foreground-muted">
              Exit
            </Link>
          </div>
          <div className="flex gap-1 overflow-x-auto px-3 py-2">
            {SECTIONS.map((s) => (
              <button key={s.id} onClick={() => go(s.id)} className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold", section === s.id ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted")}>
                <s.icon className="size-3.5" />
                {s.label}
                {!!badge[s.id] && <span className="text-[11px] opacity-70">{badge[s.id]}</span>}
              </button>
            ))}
          </div>
        </div>

        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          <div className="mb-6">
            <h1 className="text-[30px] font-semibold tracking-tight text-foreground">{meta.label}</h1>
            <p className="mt-1 text-[14px] text-foreground-muted">{meta.desc}</p>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={section} initial={{ y: 10 }} animate={{ y: 0 }} exit={{ y: -6 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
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
              {section === "analytics" && <AnalyticsTab />}
              {section === "email" && <EmailTab />}
              {section === "feedback" && <BugReportsTab />}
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
