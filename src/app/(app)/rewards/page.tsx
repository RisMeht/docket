"use client";
import { CALM_EASE, CALM_TRANSITION } from "@/lib/motion";
import { useLastDefined } from "@/lib/use-last-defined";
import { Suspense, useMemo, useState } from "react";
import { DateTime } from "luxon";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ContentTransition } from "@/components/motion/content-transition";
import { Check, ArrowRight, ChevronLeft, Crown, Palette, Settings, ShieldCheck, Star, Target, Users } from "@/components/icons";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { LoadError } from "@/components/load-error";
import { LeagueTab } from "@/components/rewards/league-tab";
import { FriendsTab } from "@/components/rewards/friends-tab";
import { Advent, HolidayHero } from "@/components/rewards/holiday-tab";
import { WinterHub } from "@/components/rewards/winter/winter-hub";
import { WinterBanner } from "@/components/rewards/winter/winter-banner";
import { CaneIcon } from "@/components/rewards/winter/cane";
import { GuideHub } from "@/components/rewards/guide-hub";
import { RewardsSettings } from "@/components/rewards/settings-panel";
import { HowXp } from "@/components/rewards/home";
import { ProgressPage } from "@/components/rewards/progress";
import { Style, STYLE_LEGACY, type StyleSection } from "@/components/rewards/style";
import type { Group } from "@/components/rewards/customize";
import type { Department } from "@/lib/rewards/shop";
import { ArtWearerProvider } from "@/components/rewards/item-art";
import "@/styles/rewards.css";
import { PageHeading } from "@/components/page-heading";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Gem, GemAmount, Medal, tierFor } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import { SHOP } from "@/lib/rewards/catalog";
import { useMe } from "@/lib/hooks";
import { openUi } from "@/lib/ui-bus";
import { useTurnOffRewards } from "@/lib/use-turn-off-rewards";
import { type BadgeStatus } from "@/lib/rewards/engine";
import { cn } from "@/lib/utils";

type Tab = "overview" | "style" | "league" | "invite" | "refer" | "badges" | "history" | "guide" | "advent" | "winter";

/**
 * Rewards is five places, each one thing: Progress (today: level, quests,
 * streak), League (this week's standings), Friends (buddy streaks and
 * requests), Awards (every award) and Style (your look and Docket's). A
 * few pages open from them (inviting, your XP, Guides, the advent
 * calendar) and you come back with Back. Every older `?tab=` still opens
 * the place it belongs to. Guides get a sixth place, Guide, for their
 * dashboard; everyone else finds their path to it in Rewards settings.
 */
type Place = "progress" | "league" | "friends" | "awards" | "style" | "guide";
const PLACE_TAB: Record<Place, Tab> = { progress: "overview", league: "league", friends: "invite", awards: "badges", style: "style", guide: "guide" };
type Page = { tab: Tab; label: string };
const PAGES: Page[] = [
  { tab: "refer", label: "Invite friends" },
  { tab: "history", label: "XP history" },
  { tab: "advent", label: "Advent calendar" },
  { tab: "winter", label: "Winter Break" },
];
const TABS = new Set<string>([...Object.values(PLACE_TAB), ...PAGES.map((p) => p.tab)]);
/** Where Back goes from each page. */
const BACK: Partial<Record<Tab, { tab: Tab; label: string }>> = { refer: { tab: "invite", label: "Friends" } };
/** Old addresses from Rewards 1 and 2. */
const LEGACY: Record<string, { tab: Tab; section?: string }> = {
  shop: { tab: "style", section: "shop" }, avatar: { tab: "style", section: "avatar" }, browse: { tab: "style", section: "shop" }, sets: { tab: "style", section: "shop" }, useful: { tab: "overview" },
  profile: { tab: "style", section: "profile" }, me: { tab: "style", section: "profile" }, locker: { tab: "style", section: "locker" }, collection: { tab: "style", section: "collection" },
  workspace: { tab: "style", section: "docket" }, celebrate: { tab: "style", section: "docket" }, background: { tab: "style", section: "docket" }, effects: { tab: "style", section: "docket" }, themes: { tab: "style", section: "docket" },
  pet: { tab: "style", section: "companion" }, market: { tab: "style", section: "shop" },
  pass: { tab: "overview" }, compete: { tab: "league" }, friends: { tab: "invite" }, awards: { tab: "badges" }, quests: { tab: "overview" },
};
const SECTIONS = new Set<string>(["shop", "locker", "customize"]);
/** A Style address (?s=), old or new, as a view and a department. */
function styleTarget(s: string | null | undefined): { section: StyleSection; dept?: Department; group?: Group } {
  if (s && SECTIONS.has(s)) return { section: s as StyleSection };
  if (s && STYLE_LEGACY[s]) return STYLE_LEGACY[s];
  return { section: "customize" };
}
type R = ReturnType<typeof useRewards>;
const helpLink = "flex h-9 items-center rounded-full px-2.5 text-[14px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground";
const EASE = CALM_EASE;
const SPRING = { ...CALM_TRANSITION } as const;

function Rewards() {
  const r = useRewards();
  const { data: me } = useMe();
  const params = useSearchParams();
  const asked = params.get("tab") ?? "overview";
  const legacy = LEGACY[asked];
  const wanted: Tab = legacy?.tab ?? (TABS.has(asked) ? (asked as Tab) : "overview");
  const target = styleTarget(params.get("s") ?? legacy?.section);
  const section = target.section;
  const tab: Tab = (!r.holiday && wanted === "advent") || (!r.winter && wanted === "winter" && r.ready) ? "overview" : wanted;
  const page = PAGES.find((p) => p.tab === tab) ?? null;
  const place: Place = tab === "style" ? "style" : tab === "league" ? "league" : tab === "invite" || tab === "refer" ? "friends" : tab === "badges" ? "awards" : tab === "guide" ? "guide" : "progress";
  const back = page ? (page.tab === "advent" && r.winter ? { tab: "winter" as Tab, label: "Winter Break" } : BACK[page.tab] ?? { tab: "overview" as Tab, label: "Progress" }) : null;
  const go = (value: string, s?: string) => {
    const t: Tab = LEGACY[value]?.tab ?? (TABS.has(value) ? (value as Tab) : "overview");
    const sec = s ?? LEGACY[value]?.section;
    const q = new URLSearchParams();
    if (t !== "overview") q.set("tab", t);
    if (t === "style" && sec) q.set("s", sec);
    window.history.pushState(null, "", q.size ? `/rewards?${q}` : "/rewards");
    // Jump (not glide) back up only if you'd scrolled away.
    const main = document.querySelector("main");
    if (main && main.scrollTop > 160) main.scrollTo({ top: 0 });
  };
  const setSection = (s: StyleSection) => window.history.replaceState(null, "", `/rewards?tab=style&s=${s}`);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const { data: friendCount } = useSWR<{ friends: number; requests: number; messages?: number }>(r.enabled && !r.shared ? "/api/friends?count=1" : null, fetcher, { revalidateOnFocus: true, dedupingInterval: 60_000 });
  const asks = (friendCount?.requests ?? 0) + (friendCount?.messages ?? 0);
  const turnOff = useTurnOffRewards();
  const name = me?.user?.name ?? "";
  const initials = (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

  if (r.error && !r.state) return <div className="px-4 py-6"><LoadError title="Rewards" retry={r.retry} /></div>;

  if (r.shared) {
    return (
      <div className="mx-auto max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
        <PageHeading title="Rewards" subtitle="Rewards are for your own workspace. Switch back to earn XP." />
      </div>
    );
  }
  if (r.state && !r.enabled) {
    return (
      <div className="glass rw-card mx-4 mt-10 flex max-w-xl flex-col items-center gap-4 p-8 text-center sm:mx-auto">
        <Gem className="size-14 opacity-60" />
        <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-foreground">Rewards are off</h1>
        <p className="text-[15px] leading-relaxed text-foreground-muted">XP, streaks and Style are hidden everywhere, so Docket is just your planner. Your progress is saved if you ever want it back.</p>
        <button onClick={() => void r.setPrefs({ enabled: true })} className="rw-btn">Turn Rewards on</button>
      </div>
    );
  }
  if (!r.progress || !r.state) {
    return (
      <div className="mx-auto w-full max-w-[1080px] px-4 pt-5 md:px-8 md:pt-7 @container/rw">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="h-[60px] animate-pulse rounded-[26px] bg-overlay-hover" />
          <div className="h-32 animate-pulse rounded-[26px] bg-overlay-hover" />
          <div className="h-48 animate-pulse rounded-[26px] bg-overlay-hover" />
        </div>
      </div>
    );
  }

  const gifts = r.giftsWaiting.length;
  const stat = "flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[15px] font-semibold tabular-nums text-foreground transition-colors hover:bg-overlay-hover";
  const badge = (n: number, label: string) => <span className="grid min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-[18px] text-white" aria-label={label}>{n}</span>;
  // Icon beside the name when there's room; on a phone the icon sits above
  // a smaller name, the way an iOS tab bar does.
  const tabLabel = (Icon: typeof Target, text: string, on: boolean, color: string, extra?: React.ReactNode) => (
    <span className="relative flex flex-col items-center justify-center gap-0.5 @min-[34rem]/rw:flex-row @min-[34rem]/rw:gap-1.5">
      <Icon className="size-[19px] shrink-0" weight={on ? "bold" : "linear"} style={on ? { color } : undefined} />
      <span className="text-[11px] font-semibold @min-[34rem]/rw:text-[14px]">{text}</span>
      {extra && <span className="absolute -top-1 left-[calc(50%+6px)] @min-[34rem]/rw:static">{extra}</span>}
    </span>
  );

  return (
    <div className="rw-root @container/rw mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <div className="flex min-w-0 flex-col gap-4">
        {/* A large title with what you can spend and the settings beside
            it, then one row of the five places. */}
        <header className="flex flex-col gap-3">
          <div className="flex items-center gap-2 px-1">
            <h1 className="min-w-0 flex-1 truncate text-[28px] font-bold tracking-[-0.03em] text-foreground [text-shadow:0_1px_10px_var(--surface)]">Rewards</h1>
            <button type="button" onClick={() => go("style")} className={cn(stat, "glass-control")} aria-label={`${r.balance} gems`} title="Gems, spent in Style">
              <Gem className="size-[18px]" />
              <AnimatedNumber value={r.balance} />
            </button>
            {r.winter && (
              <button type="button" onClick={() => go("winter")} className={cn(stat, "glass-control")} aria-label={`${r.winter.balance} candy canes`} title="Candy canes, for Winter Break">
                <CaneIcon className="size-[18px]" />
                <AnimatedNumber value={r.winter.balance} />
              </button>
            )}
            <button type="button" onClick={() => setPrefsOpen(true)} aria-label="Rewards settings" title="Rewards settings" className="glass-control grid size-9 shrink-0 place-items-center rounded-full text-foreground-muted transition-colors hover:text-foreground">
              <Settings className="size-[18px]" />
            </button>
          </div>
          <SlidingSegment
            fill
            label="Rewards"
            value={place}
            onChange={(v) => go(PLACE_TAB[v as Place])}
            className="glass w-full p-1"
            itemClassName="px-1 py-1.5 @min-[34rem]/rw:py-2"
            options={[
              { value: "progress", label: tabLabel(Target, "Progress", place === "progress", "#f59e0b", gifts > 0 && badge(gifts, `${gifts} gifts waiting`)) },
              { value: "league", label: tabLabel(Crown, "League", place === "league", "#6366f1") },
              { value: "friends", label: tabLabel(Users, "Friends", place === "friends", "#10b981", asks > 0 && badge(asks, `${asks} friend requests`)) },
              { value: "awards", label: tabLabel(Star, "Awards", place === "awards", "#d97706") },
              { value: "style", label: tabLabel(Palette, "Style", place === "style", "#ec4899") },
              ...(me?.user?.isGuide || place === "guide" ? [{ value: "guide", label: tabLabel(ShieldCheck, "Guide", place === "guide", "#8b5cf6") }] : []),
            ]}
          />
        </header>

        {page && (
          <div className="flex min-h-11 items-center gap-2">
            <button type="button" onClick={() => go(back!.tab)} className="glass-control flex h-10 items-center gap-1 rounded-full pl-2.5 pr-4 text-[14px] font-semibold text-accent transition-transform active:scale-[0.97]">
              <ChevronLeft className="size-4" weight="bold" />
              {back!.label}
            </button>
            <h1 className="glass-lite min-w-0 truncate rounded-full px-4 py-2 text-[17px] font-semibold tracking-[-0.02em] text-foreground">{page.label}</h1>
          </div>
        )}

        <ArtWearerProvider value={{ name, avatar: r.avatar, streak: r.progress.streak }}>
        <ContentTransition key={tab} id={tab} className="flex flex-col gap-4">
          {tab === "overview" && r.winter && !r.winter.bannerHidden && <WinterBanner balance={r.winter.balance} onOpen={() => go("winter")} onHide={() => void r.hideWinterBanner()} />}
          {tab === "overview" && <ProgressPage r={r} go={go} name={name} />}
          {tab === "winter" && r.winter && <WinterHub r={r} go={go} />}
          {tab === "style" && <Style key={`${target.dept ?? "all"}-${target.group ?? ""}`} r={r} name={name} initials={initials} section={section} onSection={setSection} dept={target.dept} group={target.group} />}
          {tab === "advent" && r.holiday && <HolidayHero r={r} initials={initials} />}
          {tab === "advent" && r.holiday && <Advent r={r} />}
          {tab === "badges" && <Badges r={r} />}
          {tab === "history" && <History r={r} />}
          {tab === "league" && <LeagueTab />}
          {(tab === "invite" || tab === "refer") && <FriendsTab view={tab === "refer" ? "invite" : "friends"} onInvite={() => go("refer")} />}
          {tab === "guide" && <GuideHub embedded />}
        </ContentTransition>
        </ArtWearerProvider>
      </div>

      <HowXp open={howOpen} onOpenChange={setHowOpen} />
      <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
        <DialogContent className="max-w-md">
          <DialogTitle>Rewards settings</DialogTitle>
          <DialogDescription>Rewards are optional. Turn them off and Docket is just your planner.</DialogDescription>
          <div className="mt-2">
            <RewardsSettings hideMain />
          </div>
          {/* Help, then the way out, last and quiet. */}
          <div className="mt-1 flex flex-wrap gap-1">
            <button type="button" onClick={() => { setPrefsOpen(false); openUi("rewards-tour"); }} className={helpLink}>How Rewards works</button>
            <button type="button" onClick={() => { setPrefsOpen(false); setHowOpen(true); }} className={helpLink}>How XP works</button>
            <button type="button" onClick={() => { setPrefsOpen(false); go("guide"); }} className={helpLink}>Docket Guides</button>
          </div>
          <button onClick={() => { setPrefsOpen(false); turnOff(); }} className="mt-2 flex w-full items-center justify-between gap-3 rounded-[16px] bg-overlay-hover p-3.5 text-left hover:bg-overlay-hover-strong">
            <span>
              <span className="block text-[15px] font-semibold text-foreground">Turn off Rewards</span>
              <span className="block text-[13px] text-foreground-muted">Hides XP, streaks, gems and Style everywhere. Your progress is kept.</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-foreground-muted" />
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** One card per section, its heading inside the glass. Cards nested in it
 * lose their own surface (see .reward-section in globals.css). */
function Section({ title, hint, children }: { title: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="reward-section reward-glass rounded-[var(--radius-lg)]">
      <div className="flex min-h-11 items-center justify-between gap-3 px-5 pb-1 pt-4">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
        {hint && <span className="text-[13px] font-medium text-foreground-muted">{hint}</span>}
      </div>
      <div className="px-2 pb-3 sm:px-3">{children}</div>
    </section>
  );
}

// ------------------------------------------------------------- badges
const TIER_NAME = { bronze: "Bronze", silver: "Silver", gold: "Gold", diamond: "Diamond" } as const;
const TIER_COLOR = { bronze: "#c2410c", silver: "#64748b", gold: "#d97706", diamond: "#6366f1" } as const;
/** The title an award unlocks in the shop, if any. */
const titleFor = (badgeId: string) => SHOP.find((i) => i.badge === badgeId) ?? null;

function Badges({ r }: { r: R }) {
  const [open, setOpen] = useState<BadgeStatus | null>(null);
  const [filter, setFilter] = useState<"all" | "earned" | "left">("all");
  // Keep the badge on screen while its window animates closed.
  const shownBadge = useLastDefined(open);
  const all = r.progress!.badges;
  const groups = useMemo(() => {
    const out = new Map<string, BadgeStatus[]>();
    for (const b of all) out.set(b.group, [...(out.get(b.group) ?? []), b]);
    return [...out];
  }, [all]);
  const earnedN = all.filter((b) => b.earned).length;
  const gems = all.filter((b) => b.earned).reduce((n, b) => n + b.bonus, 0);
  const close = all.filter((b) => !b.earned).sort((a, b) => b.value / b.goal - a.value / a.goal).slice(0, 3);
  const pct = earnedN / Math.max(1, all.length);
  return (
    <>
      {/* One card: how many you have, the few you're closest to, and a
          filter for the list below. */}
      <section className="reward-glass rounded-[26px] p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[32px] font-bold leading-none tabular-nums tracking-[-0.04em] text-foreground">{earnedN}<span className="text-[18px] text-foreground-muted"> of {all.length}</span></p>
            <p className="mt-1 text-[14px] text-foreground-muted">awards earned, worth <span className="inline-flex items-center gap-1 align-[-2px] font-semibold text-foreground"><Gem className="size-3.5" />{gems.toLocaleString()}</span> so far</p>
          </div>
          <SlidingSegment size="sm" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "earned", label: "Earned" }, { value: "left", label: "To get" }]} />
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
          <motion.span className="block h-full origin-left rounded-full bg-amber-500" initial={false} animate={{ scaleX: Math.max(0.02, pct) }} transition={{ duration: 0.7, ease: EASE }} />
        </div>
        {close.length > 0 && (
          <>
            <h2 className="mt-5 text-[15px] font-semibold text-foreground">Closest</h2>
            <ul className="mt-2 grid gap-2 sm:grid-cols-3">
              {close.map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => setOpen(b)} className="hover-surface flex w-full items-center gap-3 rounded-[18px] bg-overlay-hover p-3 text-left">
                    <Medal id={b.id} tier={tierFor(b.bonus)} earned={false} progress={b.value / b.goal} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-foreground">{b.name}</span>
                      <span className="block text-[12px] tabular-nums text-foreground-muted">{b.goal - b.value} to go</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {groups.map(([group, badges]) => {
        const shown = badges.filter((b) => (filter === "earned" ? b.earned : filter === "left" ? !b.earned : true));
        if (!shown.length) return null;
        return (
          <Section key={group} title={group} hint={`${badges.filter((b) => b.earned).length} of ${badges.length}`}>
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
              {shown.map((b, i) => {
                const tier = tierFor(b.bonus);
                return (
                  <motion.li key={b.id} initial={false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...SPRING, delay: i * 0.03 }}>
                    <button onClick={() => setOpen(b)} className={cn("award-card group flex h-full w-full flex-col items-center gap-2 rounded-[20px] border px-3 pb-3.5 pt-4 text-center transition-[transform,border-color] duration-200 active:scale-[0.97]", b.earned ? "award-earned" : "border-border bg-surface/90")} style={{ ["--tier" as string]: TIER_COLOR[tier] }}>
                      <Medal id={b.id} tier={tier} earned={b.earned} progress={b.value / b.goal} size={60} />
                      <span className="block text-[14px] font-semibold leading-tight tracking-[-0.01em] text-foreground">{b.name}</span>
                      {b.earned ? (
                        <span className="mt-auto flex items-center gap-1 text-[12px] font-semibold text-foreground">
                          <Check className="size-3.5 text-success" weight="bold" /> Earned{r.prefs.showcase?.includes(b.id) ? " · pinned" : ""}
                        </span>
                      ) : (
                        <span className="mt-auto block w-full">
                          <span className="block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong"><span className="block h-full rounded-full" style={{ width: `${Math.max(3, (b.value / b.goal) * 100)}%`, background: TIER_COLOR[tier] }} /></span>
                          <span className="mt-1 flex items-center justify-center gap-1 text-[11px] tabular-nums text-foreground-muted">{b.value} / {b.goal} · <Gem className="size-3" />{b.bonus}</span>
                        </span>
                      )}
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </Section>
        );
      })}
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-xs text-center">
          {shownBadge && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <Medal id={shownBadge.id} tier={tierFor(shownBadge.bonus)} earned={shownBadge.earned} progress={shownBadge.value / shownBadge.goal} size={120} />
              <span className="mt-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white" style={{ background: TIER_COLOR[tierFor(shownBadge.bonus)] }}>{TIER_NAME[tierFor(shownBadge.bonus)]}</span>
              <DialogTitle className="mt-1 text-[24px]">{shownBadge.name}</DialogTitle>
              <DialogDescription>{shownBadge.desc}</DialogDescription>
              {shownBadge.earned ? (
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <Check className="size-3.5" weight="bold" /> Earned
                  </span>
                  {(() => {
                    const pins = r.prefs.showcase ?? [];
                    const pinned = pins.includes(shownBadge.id);
                    return (
                      <button
                        type="button"
                        disabled={!pinned && pins.length >= 3}
                        onClick={() => void r.setShowcase(pinned ? pins.filter((x) => x !== shownBadge.id) : [...pins, shownBadge.id])}
                        className={cn("rounded-full px-3 py-1 text-[13px] font-semibold disabled:opacity-50", pinned ? "bg-accent-soft text-accent" : "glass-tint text-accent-foreground")}
                      >
                        {pinned ? "Pinned to your profile" : pins.length >= 3 ? "Showcase is full" : "Pin to your profile"}
                      </button>
                    );
                  })()}
                </div>
              ) : (
                <div className="mt-1 w-full">
                  <div className="h-2 overflow-hidden rounded-full bg-overlay-hover-strong">
                    <motion.span className="origin-left block h-full rounded-full bg-accent" initial={false} animate={{ scaleX: Math.min(1, (shownBadge.value / shownBadge.goal)) }} transition={{ duration: 0.7, ease: EASE }} />
                  </div>
                  <p className="mt-1.5 text-[13px] tabular-nums text-foreground-muted">{shownBadge.value} of {shownBadge.goal}</p>
                </div>
              )}
              <div className="mt-2 w-full rounded-[16px] bg-overlay-hover p-3 text-left text-[13px]">
                <p className="flex items-center gap-1.5 font-semibold text-foreground"><Gem className="size-4" /> +{shownBadge.bonus} gems{shownBadge.earned ? " paid" : " when you earn it"}</p>
                {titleFor(shownBadge.id) && <p className="mt-1 text-foreground-muted">Also unlocks the <b className="text-foreground">{titleFor(shownBadge.id)!.name}</b> title. It can&apos;t be bought.</p>}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// ------------------------------------------------------------- history
function History({ r }: { r: R }) {
  const p = r.progress!;
  const rows = p.events.filter((e) => e.xp > 0).slice(0, 100);
  const groups = new Map<string, typeof rows>();
  for (const e of rows) groups.set(e.day, [...(groups.get(e.day) ?? []), e]);
  if (!rows.length) {
    return (
      <div className="glass rounded-[24px] p-10 text-center" style={{ position: "relative" }}>
        <Gem className="mx-auto size-10" />
        <p className="mt-3 text-[15px] font-semibold text-foreground">Nothing yet</p>
        <p className="mt-1 text-[13px] text-foreground-muted">Finish something and it shows up here.</p>
      </div>
    );
  }
  return (
    <Section title="XP history" hint={<GemAmount n={`${p.earned} total`} size="sm" />}>
      <div className="flex flex-col gap-5">
        {[...groups].map(([day, list]) => (
          <div key={day}>
            <p className="mb-2 flex justify-between px-1 text-[12px] font-semibold text-foreground-subtle">
              <span>{day === p.today ? "Today" : DateTime.fromISO(day).toFormat("cccc, LLL d")}</span>
              <span className="tabular-nums">+{list.reduce((n, e) => n + e.xp, 0)} XP</span>
            </p>
            <ul className="reward-glass overflow-hidden rounded-[22px]" style={{ position: "relative" }}>
              {list.map((e, i) => (
                <li key={i} className={cn("flex items-center gap-3 px-4 py-3 text-[14px]", i > 0 && "border-t border-border")}>
                  <Gem className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-foreground">{e.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-accent">+{e.xp}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

export default function RewardsPage() {
  return (
    <Suspense>
      <Rewards />
    </Suspense>
  );
}
