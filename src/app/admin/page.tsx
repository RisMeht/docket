"use client";

import { Suspense, useCallback, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, Zap, Users, MessagesSquare, Megaphone, BarChart3, Mail, Bug, Sparkles, Power, ScrollText, Search, ShieldCheck, ArrowLeft, Star, Layers } from "@/components/icons";
import { DocketWordmark } from "@/components/logo";
import { cn } from "@/lib/utils";
import { OverviewSection } from "@/components/admin/overview";
import { LiveSection } from "@/components/admin/live";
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

const SECTIONS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, desc: "How Docket is doing right now." },
  { id: "live", label: "Live", icon: Zap, desc: "Who has Docket open this minute, and where." },
  { id: "users", label: "Students", icon: Users, desc: "Everyone, searchable. Click anyone for the full picture." },
  { id: "messages", label: "Messages", icon: MessagesSquare, desc: "Private conversations. Students can reply from Docket." },
  { id: "broadcasts", label: "Broadcasts", icon: Megaphone, desc: "Pop-ups, banners and urgent notices, targeted and scheduled." },
  { id: "rewards", label: "Rewards", icon: Sparkles, desc: "Streaks, levels, badges, the shop and this week's leagues." },
  { id: "features", label: "Features", icon: Layers, desc: "Which parts of Docket students actually use." },
  { id: "guides", label: "Guides", icon: Star, desc: "Your loyal students: promote them and hear their ideas." },
  { id: "analytics", label: "Analytics", icon: BarChart3, desc: "Retention, cohorts and usage in depth." },
  { id: "email", label: "Email", icon: Mail, desc: "Designed emails to everyone, a segment, or hand-picked students." },
  { id: "feedback", label: "Feedback", icon: Bug, desc: "Bug reports sent from inside the app." },
  { id: "ai", label: "AI usage", icon: Sparkles, desc: "Assistant questions, tokens and cost." },
  { id: "site", label: "Site", icon: Power, desc: "Switches, maintenance mode and accounts." },
  { id: "audit", label: "Audit log", icon: ScrollText, desc: "A record of every admin action." },
] as const;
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
  const section = (SECTIONS.find((s) => s.id === params.get("s"))?.id ?? "overview") as SectionId;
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
    live: data?.live.people,
    messages: ov?.attention.unreadReplies,
    feedback: ov?.attention.openBugs,
  };

  return (
    <div className="flex min-h-dvh">
      <aside className="admin-rail sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col gap-1 border-r border-border px-3 py-4 lg:flex">
        <div className="mb-3 flex items-center gap-2 px-2">
          <DocketWordmark size={21} />
          <span className="flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-bold text-accent">
            <ShieldCheck className="size-3" /> Admin
          </span>
        </div>
        <button onClick={() => setKOpen(true)} className="glass-field mb-2 flex h-9 items-center gap-2 rounded-[12px] px-3 text-[12.5px] text-foreground-subtle">
          <Search className="size-3.5" /> Jump to…
          <kbd className="ml-auto rounded bg-overlay-hover px-1.5 text-[10.5px]">⌘K</kbd>
        </button>
        <nav className="flex flex-col gap-0.5">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => go(s.id)}
              className={cn(
                "relative flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-[13.5px] font-medium transition-colors",
                section === s.id ? "text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground"
              )}
            >
              {section === s.id && <motion.span layoutId="admin-nav" className="absolute inset-0 rounded-[12px] bg-surface shadow-[var(--shadow-sm)]" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              <s.icon className={cn("relative size-4", section === s.id && "text-accent")} />
              <span className="relative">{s.label}</span>
              {!!badge[s.id] && (
                <span className={cn("relative ml-auto rounded-full px-1.5 py-px text-[10.5px] font-bold tabular-nums", s.id === "live" ? "bg-success/15 text-success" : "bg-accent text-accent-foreground")}>{badge[s.id]}</span>
              )}
            </button>
          ))}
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
            <Link href="/today" className="text-[12.5px] font-medium text-foreground-muted">
              Exit
            </Link>
          </div>
          <div className="flex gap-1 overflow-x-auto px-3 py-2">
            {SECTIONS.map((s) => (
              <button key={s.id} onClick={() => go(s.id)} className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold", section === s.id ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted")}>
                <s.icon className="size-3.5" />
                {s.label}
                {!!badge[s.id] && <span className="text-[10.5px] opacity-70">{badge[s.id]}</span>}
              </button>
            ))}
          </div>
        </div>

        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          <div className="mb-6">
            <h1 className="text-[28px] font-bold tracking-tight text-foreground">{meta.label}</h1>
            <p className="mt-1 text-[13.5px] text-foreground-muted">{meta.desc}</p>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={section} initial={{ y: 10 }} animate={{ y: 0 }} exit={{ y: -6 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
              {section === "overview" && <OverviewSection openUser={openUser} go={go} />}
              {section === "live" && <LiveSection openUser={openUser} />}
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
