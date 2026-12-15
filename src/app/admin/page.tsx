"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { GrowthSection } from "@/components/admin/growth-referrals";
import { OverviewSection } from "@/components/admin/overview";
import { HealthSection } from "@/components/admin/health";
import { WatchSection } from "@/components/admin/watch";
import { RetentionSection } from "@/components/admin/retention";
import { LeaguesSection } from "@/components/admin/leagues";
import { UsersSection } from "@/components/admin/users";
import { UserDrawer } from "@/components/admin/user-drawer";
import { MessagesSection } from "@/components/admin/messages";
import { ComposeSection } from "@/components/admin/compose";
import { SentSection } from "@/components/admin/sent";
import { TemplatesSection } from "@/components/admin/templates";
import { AiSection, AuditSection, SiteSection } from "@/components/admin/system";
import { UsersTab } from "@/components/admin/legacy";
import { FeedbackSection } from "@/components/admin/feedback";
import { ReportsSection } from "@/components/admin/reports";
import { SafetySection } from "@/components/admin/safety";
import { AnalyticsTab } from "@/components/admin/analytics-tab";
import { EmailTab } from "@/components/admin/email-tab";
import { FeaturesSection, GuidesSection, RewardsSection } from "@/components/admin/growth";
import { ShopAdminSection } from "@/components/admin/shop-admin";
import { CommandK } from "@/components/admin/command-k";
import { AdminShell } from "@/components/admin/shell";
import { VIEWS, resolveView } from "@/components/admin/nav";
import { usePulse } from "@/components/admin/data";

export default function AdminPage() {
  return (
    <Suspense>
      <Admin />
    </Suspense>
  );
}

function Admin() {
  const pathname = usePathname();
  const params = useSearchParams();
  const view = resolveView(params.get("s"));
  const userId = params.get("u");
  const [kOpen, setKOpen] = useState(false);
  const [preset, setPreset] = useState<{ ids: string[]; n: number } | null>(null);
  const { data: pulse } = usePulse();

  const setParams = useCallback(
    (next: Record<string, string | null>) => {
      const p = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(next)) {
        if (v === null) p.delete(k);
        else p.set(k, v);
      }
      // pushState, not router.push: Next keeps useSearchParams in sync without
      // a server round trip, so switching views is instant and doesn't run
      // the admin check (and a database query) on every click.
      window.history.pushState(null, "", `${pathname}?${p.toString()}`);
    },
    [params, pathname]
  );
  const go = useCallback(
    (id: string) => {
      setParams({ s: id });
      window.scrollTo({ top: 0 });
    },
    [setParams]
  );
  const openUser = useCallback((id: string) => setParams({ u: id }), [setParams]);
  const toCompose = useCallback(
    (kind: "message" | "broadcast", ids: string[]) => {
      setPreset({ ids, n: Date.now() });
      setParams({ s: kind === "message" ? "messages" : "broadcasts", u: null });
    },
    [setParams]
  );

  // ⌘K opens search; C composes, unless you're typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "c" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        toCompose("broadcast", []);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toCompose]);

  const s = view.id;
  return (
    <AdminShell view={view} go={go} onSearch={() => setKOpen(true)} onCompose={() => toCompose("broadcast", [])} pulse={pulse}>
      <div key={s} className="admin-view">
        {s === "overview" && <OverviewSection openUser={openUser} go={go} onBulk={toCompose} />}
        {s === "health" && <HealthSection go={go} openUser={openUser} />}
        {s === "watch" && <WatchSection openUser={openUser} />}
        {s === "retention" && <RetentionSection openUser={openUser} onBulk={toCompose} />}
        {s === "leagues" && <LeaguesSection openUser={openUser} />}
        {s === "users" && <UsersSection openUser={openUser} onBulk={toCompose} />}
        {s === "messages" && <MessagesSection key={preset?.n ?? 0} preset={preset?.ids ?? null} />}
        {s === "broadcasts" && <ComposeSection key={preset?.n ?? 0} preset={preset?.ids ?? null} go={go} />}
        {s === "sent" && <SentSection go={go} />}
        {s === "templates" && <TemplatesSection go={go} />}
        {s === "rewards" && <RewardsSection openUser={openUser} go={go} />}
        {s === "shop" && <ShopAdminSection />}
        {s === "features" && <FeaturesSection />}
        {s === "guides" && <GuidesSection openUser={openUser} />}
        {s === "growth" && <GrowthSection openUser={openUser} go={go} />}
        {s === "analytics" && <AnalyticsTab go={go} />}
        {s === "email" && <EmailTab />}
        {s === "feedback" && <FeedbackSection openUser={openUser} go={go} />}
        {s === "reports" && <ReportsSection openUser={openUser} />}
        {s === "safety" && <SafetySection openUser={openUser} />}
        {s === "ai" && <AiSection openUser={openUser} />}
        {s === "site" && (
          <div className="flex flex-col gap-6">
            <SiteSection />
            <div>
              <h2 className="mb-3 text-[16px] font-semibold text-foreground">Accounts</h2>
              <UsersTab />
            </div>
          </div>
        )}
        {s === "audit" && <AuditSection openUser={openUser} />}
      </div>

      <UserDrawer userId={userId} onClose={() => setParams({ u: null })} onPopup={(ids) => toCompose("broadcast", ids)} />
      <CommandK
        open={kOpen}
        onOpenChange={setKOpen}
        sections={VIEWS.map((v) => ({ id: v.id, label: v.area === "home" && v.id === "overview" ? "Home" : `${v.areaLabel}: ${v.label}` }))}
        go={go}
        openUser={openUser}
        newMessage={() => toCompose("message", [])}
        newBroadcast={() => toCompose("broadcast", [])}
      />
    </AdminShell>
  );
}
