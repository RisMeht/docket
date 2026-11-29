"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { Megaphone, AlertTriangle, LayoutDashboard, Trash2, Copy, Bug, Palmtree, UserPlus, Wrench, PartyPopper, Lightbulb, Send, Clock, Users, Star, Gift, Play, ShoppingBag } from "@/components/icons";
import { ReviewCard } from "@/components/review-card";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BannerStrip, PopupCard, type BroadcastItem } from "@/components/broadcasts";
import { Card, Chip, Empty, timeAgo } from "@/components/admin/ui";
import { useAnalytics } from "@/components/admin/data";
import { CTA_ACTIONS, CTA_PAGES } from "@/lib/cta-actions";
import { RELEASES } from "@/lib/changelog";
import { useMe } from "@/lib/hooks";
import { broadcastIdeas } from "@/lib/broadcast-ideas";

type Kind = "popup" | "banner" | "urgent" | "review" | "invite" | "rate";
/** Kinds that are a star rating, with no button of their own. */
const isRating = (k: Kind) => k === "review" || k === "rate";
type Row = BroadcastItem & { audience: string; startsAt: string; endsAt: string | null; createdAt: string; status: "live" | "scheduled" | "expired" | "ended"; reach: number; seen: number; dismissed: number; clicked: number };

const AUDIENCES = [
  { id: "all", label: "Everyone", hint: "Every active student" },
  { id: "active7", label: "Active this week", hint: "Opened Docket in the last 7 days" },
  { id: "dormant14", label: "Gone quiet", hint: "Haven't been back in 2 weeks" },
  { id: "never_used", label: "Never opened it", hint: "Signed up, never used it" },
  { id: "no_canvas", label: "No Canvas yet", hint: "Haven't connected Canvas" },
  { id: "canvas_stale", label: "Canvas needs a fix", hint: "Sync broken or stale" },
  { id: "picked", label: "Pick students", hint: "Choose exactly who" },
];

const KINDS = [
  { id: "popup", label: "Pop-up", hint: "A window they see once", icon: Megaphone },
  { id: "banner", label: "Banner", hint: "A strip under the top bar", icon: LayoutDashboard },
  { id: "urgent", label: "Urgent", hint: "Red, can't be closed", icon: AlertTriangle },
  { id: "review", label: "Review", hint: "Stars and a comment", icon: Star },
  { id: "rate", label: "Rating check-in", hint: "1-5 and a feature wish, must answer", icon: Lightbulb },
  { id: "invite", label: "Invite push", hint: "Leaderboard and thanks", icon: Gift },
] as const;

type Group = "ask" | "announce" | "help" | "back" | "grow" | "heads-up";
const GROUPS: { id: Group; label: string }[] = [
  { id: "ask", label: "Ask" },
  { id: "announce", label: "Announce" },
  { id: "help", label: "Help" },
  { id: "back", label: "Bring back" },
  { id: "grow", label: "Grow" },
  { id: "heads-up", label: "Heads-up" },
];
type Template = { id: string; group: Group; label: string; hint: string; icon: typeof Megaphone; kind: Kind; title: string; body: string; ctaLabel: string; cta: string; audience: string; push?: boolean; duration?: (typeof DURATIONS)[number]["id"] };
const latest = RELEASES[0];
const TEMPLATES: Template[] = [
  // Ask
  { id: "rate", group: "ask", label: "Rating check-in", hint: "Must rate 1-5 and name a feature", icon: Lightbulb, kind: "rate", title: "Quick check-in: how's Docket?", body: "Rate Docket from 1 to 5 and tell me one feature you'd love. It takes 15 seconds, and the most wanted ideas get built first.", ctaLabel: "", cta: "", audience: "active7", duration: "7d" },
  { id: "review", group: "ask", label: "Ask for a review", hint: "Stars and a comment, skippable", icon: Star, kind: "review", title: "Enjoying Docket?", body: "Tap a star and tell me what you think. It takes 10 seconds and helps me make Docket better for you.", ctaLabel: "", cta: "", audience: "all" },
  { id: "ideas", group: "ask", label: "What should I build?", hint: "Opens the idea form", icon: Lightbulb, kind: "banner", title: "What should I build next?", body: "Tell me one thing you wish Docket did. The most asked-for ideas get built first.", ctaLabel: "Share an idea", cta: "docket:idea", audience: "active7", duration: "3d" },
  { id: "feedback", group: "ask", label: "Ask for feedback", hint: "Opens the bug form", icon: Bug, kind: "banner", title: "Something bugging you? Tell me", body: "Bugs, ideas, anything. It goes straight to me, and you'll see my answer.", ctaLabel: "Send feedback", cta: "docket:bug", audience: "active7" },
  // Announce
  { id: "release", group: "announce", label: "New release", hint: `What's new in v${latest.version}`, icon: Megaphone, kind: "popup", title: `What's new in Docket ${latest.version}`, body: latest.items.slice(0, 4).map((x) => `• ${x}`).join("\n"), ctaLabel: "See what's new", cta: "docket:updates", audience: "all" },
  { id: "fixed", group: "announce", label: "You asked, I fixed it", hint: "Close the loop on reports", icon: Wrench, kind: "popup", title: "You asked, I fixed it", body: "Thanks to everyone who reported bugs this week. Here's what's fixed:\n• \n• \n• \nKeep them coming.", ctaLabel: "Report another", cta: "docket:bug", audience: "all" },
  { id: "friends", group: "announce", label: "Friends are here", hint: "Friends and buddy streaks", icon: UserPlus, kind: "popup", title: "Add your friends on Docket", body: "You can now add anyone already on Docket as a friend. Finish something on the same days to build a buddy streak, and you both earn gems at 3, 7, 14 and 30 days. Cheer each other on and see who's having the best week.", ctaLabel: "Find friends", cta: "/friends", audience: "all", push: true },
  { id: "holidays", group: "announce", label: "Happy holidays", hint: "Holidays on Docket, from Dec 1", icon: Gift, kind: "popup", title: "Happy holidays from Docket", body: "Finish work to earn candy canes and spend them in the Winter Market on holiday-only pieces. Open an advent door every day until the 24th, try the new Christmas Eve background, and invite a friend for double gems and a holiday gift for you both.", ctaLabel: "Open Holidays", cta: "/rewards?tab=advent", audience: "all", push: true },
  { id: "shop", group: "announce", label: "New in the shop", hint: "Point at fresh items", icon: ShoppingBag, kind: "banner", title: "New in the shop", body: "Fresh pieces just landed. Take a look before they rotate out.", ctaLabel: "Open the shop", cta: "/rewards?tab=browse", audience: "active7", duration: "3d" },
  // Help
  { id: "tip", group: "help", label: "Quick tip", hint: "Point at a feature", icon: Lightbulb, kind: "banner", title: "Tip: ask the assistant to plan your night", body: "Try “what should I do first tonight?”", ctaLabel: "Try it", cta: "docket:assistant", audience: "active7" },
  { id: "finals", group: "help", label: "Finals are coming", hint: "Plan study days for tests", icon: Clock, kind: "popup", title: "Finals are coming. Let's plan them", body: "Tell Docket when each test is and it spreads short study sessions over the days before, around everything else you have due.", ctaLabel: "Plan my studying", cta: "docket:study", audience: "active7", push: true, duration: "7d" },
  { id: "week", group: "help", label: "Sunday reset", hint: "Look at the week ahead", icon: Clock, kind: "banner", title: "Sunday reset: see your week", body: "Two minutes now saves a stressful Wednesday. Here's everything due in the next two weeks.", ctaLabel: "See my weeks", cta: "docket:workload", audience: "active7", duration: "1d" },
  { id: "canvas", group: "help", label: "Connect Canvas", hint: "For students without it", icon: UserPlus, kind: "popup", title: "Bring in your assignments", body: "Connect Canvas once and everything due shows up here automatically.", ctaLabel: "Connect Canvas", cta: "/settings?tab=connections", audience: "no_canvas" },
  { id: "fix", group: "help", label: "Fix your sync", hint: "Canvas sync is broken", icon: Wrench, kind: "banner", title: "Your Canvas connection needs a refresh", body: "Your assignments may be out of date. It takes a minute to fix.", ctaLabel: "Fix it", cta: "/settings?tab=connections", audience: "canvas_stale" },
  // Bring back
  { id: "back", group: "back", label: "Welcome back", hint: "For quiet students", icon: PartyPopper, kind: "popup", title: "Good to see you again", body: "A lot has improved while you were away. Take a look.", ctaLabel: "See what's new", cta: "docket:updates", audience: "dormant14" },
  { id: "start", group: "back", label: "Finish setting up", hint: "Signed up, never used it", icon: Play, kind: "popup", title: "Let's get you set up", body: "A two-minute tour shows you where everything is, and Docket does the rest.", ctaLabel: "Start the tour", cta: "docket:tour", audience: "never_used" },
  // Grow
  { id: "invite", group: "grow", label: "Invite push", hint: "Double gems weekend", icon: Gift, kind: "invite", title: "Double gems on every invite this weekend", body: "Bring a friend to Docket and you both get 600 gems instead of 300. 3 friends makes you an Ambassador, and the top 3 inviters this month win prizes.", ctaLabel: "Invite friends", cta: "/invite", audience: "all", push: true },
  // Heads-up
  { id: "maintenance", group: "heads-up", label: "Maintenance", hint: "Urgent heads-up", icon: Palmtree, kind: "urgent", title: "Docket will be down briefly tonight", body: "A short update at 11 pm. Your work is safe.", ctaLabel: "", cta: "", audience: "all", push: true },
  { id: "canvas-down", group: "heads-up", label: "Canvas is having trouble", hint: "When Canvas itself is down", icon: AlertTriangle, kind: "banner", title: "Canvas is having trouble right now", body: "New assignments may show up late. Everything already in Docket is safe, and it catches up on its own.", ctaLabel: "", cta: "", audience: "all", duration: "1d" },
];

const PAGE_OPTIONS = [...CTA_PAGES, { id: "/settings?tab=connections", label: "Settings · Connections" }];

const START_PRESETS = [
  { id: "now", label: "Now" },
  { id: "tonight", label: "Tonight 6 pm" },
  { id: "tomorrow", label: "Tomorrow 8 am" },
  { id: "custom", label: "Pick a time" },
] as const;
const DURATIONS = [
  { id: "1h", label: "1 hour", ms: 3_600_000 },
  { id: "1d", label: "1 day", ms: 86_400_000 },
  { id: "3d", label: "3 days", ms: 3 * 86_400_000 },
  { id: "7d", label: "1 week", ms: 7 * 86_400_000 },
  { id: "none", label: "Until I end it", ms: 0 },
] as const;

/** Read at click time, never during render. */
const nowMs = () => Date.now();
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
function startFor(preset: (typeof START_PRESETS)[number]["id"], custom: string): Date | null {
  const d = new Date();
  if (preset === "now") return null;
  if (preset === "tonight") {
    d.setHours(18, 0, 0, 0);
    if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
    return d;
  }
  if (preset === "tomorrow") {
    d.setDate(d.getDate() + 1);
    d.setHours(8, 0, 0, 0);
    return d;
  }
  return custom ? new Date(custom) : null;
}

export function BroadcastsSection({ preset }: { preset: string[] | null }) {
  const { data, mutate } = useSWR<{ broadcasts: Row[] }>("/api/admin/broadcasts", fetcher, { refreshInterval: 120_000 });
  const { data: counts } = useSWR<{ counts: Record<string, number> }>("/api/admin/broadcasts/audiences", fetcher, { revalidateOnFocus: false });
  const { data: a } = useAnalytics();
  const { data: me } = useMe();
  const users = a?.users ?? [];

  const [kind, setKind] = useState<Kind>("popup");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaKind, setCtaKind] = useState<"action" | "page" | "link">("action");
  const [ctaAction, setCtaAction] = useState<string>(CTA_ACTIONS[0].id);
  const [ctaPage, setCtaPage] = useState<string>(CTA_PAGES[0].id);
  const [ctaLink, setCtaLink] = useState("");
  const [aud, setAud] = useState(preset?.length ? "picked" : "all");
  const [picked, setPicked] = useState<string[]>(preset ?? []);
  const [startPreset, setStartPreset] = useState<(typeof START_PRESETS)[number]["id"]>("now");
  const [customStart, setCustomStart] = useState("");
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]["id"]>("1d");
  const [push, setPush] = useState(false);
  const [multiplier, setMultiplier] = useState(2);
  const [sending, setSending] = useState(false);
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [activeTemplate, setActiveTemplate] = useState<string | null>(null);
  const [group, setGroup] = useState<Group>("ask");

  const ctaUrl = ctaKind === "action" ? ctaAction : ctaKind === "page" ? ctaPage : ctaLink;
  const hasCta = !!ctaLabel.trim() && !!ctaUrl;
  const startsAt = startFor(startPreset, customStart);
  const [openedAt] = useState(nowMs);
  const endFrom = (base: number) => {
    const d = DURATIONS.find((x) => x.id === duration)!;
    return d.ms ? new Date(base + d.ms) : null;
  };
  // For display; the real end is computed at the moment you publish.
  const endsAt = endFrom(startsAt?.getTime() ?? openedAt);
  const reach = aud === "picked" ? picked.length : counts?.counts[aud];

  function applyTemplate(t: Template) {
    setActiveTemplate(t.id);
    setGroup(t.group);
    setKind(t.kind);
    setTitle(t.title);
    setBody(t.body);
    setCtaLabel(t.ctaLabel);
    if (t.cta.startsWith("docket:")) {
      setCtaKind("action");
      setCtaAction(t.cta);
    } else if (t.cta.startsWith("/") && PAGE_OPTIONS.some((p) => p.id === t.cta)) {
      setCtaKind("page");
      setCtaPage(t.cta);
    } else if (t.cta) {
      setCtaKind("link");
      setCtaLink(t.cta);
    }
    setAud(t.audience);
    setPush(!!t.push);
    if (t.duration) setDuration(t.duration);
    else if (t.kind === "urgent") setDuration("1h");
  }
  function reuse(r: Row) {
    setActiveTemplate(null);
    setKind(r.kind);
    setTitle(r.title);
    setBody(r.body);
    setCtaLabel(r.ctaLabel ?? "");
    if (r.ctaUrl?.startsWith("docket:")) {
      setCtaKind("action");
      setCtaAction(r.ctaUrl);
    } else if (r.ctaUrl?.startsWith("/")) {
      setCtaKind("page");
      setCtaPage(r.ctaUrl);
    } else if (r.ctaUrl) {
      setCtaKind("link");
      setCtaLink(r.ctaUrl);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast.success("Copied into the composer");
  }
  // "Announce this release" from the Overview drops a template here.
  useEffect(() => {
    try {
      const t = sessionStorage.getItem("docket-admin-template");
      if (!t) return;
      sessionStorage.removeItem("docket-admin-template");
      const found = TEMPLATES.find((x) => x.id === t);
      if (found) setTimeout(() => applyTemplate(found), 0);
    } catch {}
  }, []);

  const preview: BroadcastItem = { id: "preview", kind, title: title || "Your headline", body: body || (kind === "popup" ? "What you want them to know, in a sentence or two." : ""), ctaLabel: kind === "invite" ? ctaLabel || "Invite friends" : hasCta ? ctaLabel : null, ctaUrl: kind === "invite" ? "/invite" : hasCta ? ctaUrl : null, dismissible: kind !== "urgent" && kind !== "rate", endsAt };

  async function publish(onlyMe = false) {
    if (kind === "urgent" && !endsAt) return toast.error("Urgent notices need an end, since students can't close them");
    if (onlyMe && !me?.user?.id) return toast.error("Couldn't find your account");
    setSending(true);
    const res = await fetch("/api/admin/broadcasts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        title,
        body,
        ctaLabel: kind === "invite" ? ctaLabel || "Invite friends" : hasCta && !isRating(kind) ? ctaLabel : null,
        ctaUrl: kind === "invite" ? "/invite" : hasCta && !isRating(kind) ? ctaUrl : null,
        audience: onlyMe ? `users:${me!.user!.id}` : aud === "picked" ? `users:${picked.join(",")}` : aud,
        startsAt: !onlyMe && startsAt ? startsAt : undefined,
        endsAt: onlyMe ? new Date(nowMs() + 10 * 60_000) : endFrom(startsAt?.getTime() ?? nowMs()),
        push: onlyMe ? false : push,
        multiplier: kind === "invite" && !onlyMe ? multiplier : undefined,
      }),
    });
    setSending(false);
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(d.error ?? "Couldn't publish");
    if (onlyMe) toast.success("Showing on your account for 10 minutes. Reload to see it.");
    else {
      toast.success(startsAt && startsAt > new Date() ? "Scheduled" : `Live now${d.pushed ? ` · pushed to ${d.pushed}` : ""}`);
      setTitle("");
      setBody("");
      setCtaLabel("");
      setCtaLink("");
      setActiveTemplate(null);
    }
    void mutate();
  }

  async function end(id: string, del = false) {
    await fetch(`/api/admin/broadcasts/${id}`, { method: del ? "DELETE" : "PATCH" });
    void mutate();
  }

  const list = data?.broadcasts ?? [];
  const live = list.filter((b) => b.status === "live");
  const ideas = data && counts ? broadcastIdeas({ now: new Date(openedAt), counts: counts.counts, sent: list, latestVersion: latest.version }) : [];
  const canSend = !!title.trim() && !(aud === "picked" && !picked.length) && !sending;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {live.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-[18px] border border-success/25 bg-success/8 px-4 py-3">
          <span className="relative flex size-2.5">
            <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60" />
            <span className="relative size-2.5 rounded-full bg-success" />
          </span>
          <p className="text-[14px] font-semibold text-foreground">
            {live.length} live right now
            <span className="ml-2 font-normal text-foreground-muted">
              {live.reduce((n, b) => n + b.seen, 0)} views · {live.reduce((n, b) => n + b.clicked, 0)} clicks
            </span>
          </p>
        </div>
      )}

      {ideas.length > 0 && (
        <section className="min-w-0">
          <p className="mb-2.5 text-[12px] font-semibold text-foreground-subtle">Ideas for right now</p>
          <div className="grid gap-2.5 md:grid-cols-3">
            {ideas.map((idea) => {
              const t = TEMPLATES.find((x) => x.id === idea.template)!;
              return (
                <button
                  key={idea.template}
                  onClick={() => applyTemplate(t)}
                  className={cn(
                    "flex items-start gap-3 rounded-[18px] border p-3.5 text-left transition-[border-color,background-color,transform,scale] duration-200 active:scale-[0.98]",
                    activeTemplate === t.id ? "border-accent bg-accent-soft" : "border-border/70 bg-surface hover:border-border-strong"
                  )}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-accent-soft text-accent">
                    <t.icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-foreground">{t.label}</span>
                    <span className="block text-[12px] leading-snug text-foreground-muted">{idea.reason}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="min-w-0">
        <div className="mb-2.5 flex flex-wrap items-center gap-2">
          <p className="mr-1 text-[12px] font-semibold text-foreground-subtle">Start from a template</p>
          {GROUPS.map((g) => (
            <Pill key={g.id} on={group === g.id} onClick={() => setGroup(g.id)}>
              {g.label}
            </Pill>
          ))}
        </div>
        <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1.5 [scrollbar-width:none]">
          {TEMPLATES.filter((t) => t.group === group).map((t) => (
            <button
              key={t.id}
              onClick={() => applyTemplate(t)}
              className={cn(
                "group flex w-[188px] shrink-0 flex-col gap-2 rounded-[18px] border p-3.5 text-left transition-[border-color,background-color,transform,scale] duration-200 active:scale-[0.98]",
                activeTemplate === t.id ? "border-accent bg-accent-soft" : "border-border/70 bg-surface hover:border-border-strong"
              )}
            >
              <span className={cn("flex size-9 items-center justify-center rounded-[11px]", t.kind === "urgent" ? "bg-danger/12 text-danger" : "bg-accent-soft text-accent")}>
                <t.icon className="size-[18px]" />
              </span>
              <span>
                <span className="block text-[14px] font-semibold text-foreground">{t.label}</span>
                <span className="block text-[12px] leading-snug text-foreground-muted">{t.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card title="1 · Format">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  onClick={() => setKind(k.id)}
                  className={cn("flex flex-col items-start gap-1 rounded-[16px] border p-3 text-left transition-colors", kind === k.id ? (k.id === "urgent" ? "border-danger bg-danger/8" : "border-accent bg-accent-soft") : "border-border hover:bg-overlay-hover")}
                >
                  <k.icon className={cn("size-4", kind === k.id ? (k.id === "urgent" ? "text-danger" : "text-accent") : "text-foreground-subtle")} />
                  <span className="text-[13px] font-semibold text-foreground">{k.label}</span>
                  <span className="text-[11px] leading-snug text-foreground-muted">{k.hint}</span>
                </button>
              ))}
            </div>
          </Card>

          <Card title="2 · Message">
            <div className="flex flex-col gap-2.5">
              <div className="relative">
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Headline" className="glass-field h-12 w-full rounded-[14px] px-3.5 pr-14 text-[15px] font-semibold outline-none" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] tabular-nums text-foreground-subtle">{120 - title.length}</span>
              </div>
              <div className="relative">
                <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={2000} placeholder={kind === "popup" ? "What you want them to know" : "A line of detail (optional)"} className="glass-field w-full resize-none rounded-[14px] px-3.5 py-2.5 text-[14px] leading-relaxed outline-none" />
                <span className="absolute bottom-2 right-3 text-[11px] tabular-nums text-foreground-subtle">{body.length}/2000</span>
              </div>
            </div>
          </Card>

          {kind === "invite" && (
            <Card title="3 · Gems boost">
              <p className="mb-3 text-[13px] text-foreground-muted">Every friend who goes all in while this is up pays both people this much. It ends when the pop-up ends.</p>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3].map((m) => (
                  <button key={m} onClick={() => setMultiplier(m)} className={cn("rounded-full px-4 py-2 text-[13px] font-semibold transition-colors", multiplier === m ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
                    {m === 1 ? "No boost (300)" : `${m}x (${300 * m} gems each)`}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[12px] text-foreground-subtle">The pop-up shows this month&apos;s top inviters with a thank-you, live.</p>
            </Card>
          )}

          {!isRating(kind) && kind !== "invite" && (
          <Card title="3 · Button" action={<span className="text-[12px] text-foreground-subtle">optional</span>}>
            <div className="flex flex-col gap-2.5">
              <input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} maxLength={40} placeholder="Button label, e.g. Ask the assistant" className="glass-field h-10 w-full min-w-0 rounded-[12px] px-3 text-[13px] outline-none" />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.5fr]">
                <select value={ctaKind} onChange={(e) => setCtaKind(e.target.value as "action" | "page" | "link")} className="glass-field h-10 w-full min-w-0 rounded-[12px] px-3 text-[13px] outline-none">
                  <option value="action">Does something in the app</option>
                  <option value="page">Opens a page</option>
                  <option value="link">Opens a link</option>
                </select>
                {ctaKind === "action" ? (
                  <select value={ctaAction} onChange={(e) => setCtaAction(e.target.value)} className="glass-field h-10 w-full min-w-0 rounded-[12px] px-3 text-[13px] outline-none">
                    {CTA_ACTIONS.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                ) : ctaKind === "page" ? (
                  <select value={ctaPage} onChange={(e) => setCtaPage(e.target.value)} className="glass-field h-10 w-full min-w-0 rounded-[12px] px-3 text-[13px] outline-none">
                    {PAGE_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input value={ctaLink} onChange={(e) => setCtaLink(e.target.value)} placeholder="https://…" className="glass-field h-10 w-full min-w-0 rounded-[12px] px-3 text-[13px] outline-none" />
                )}
              </div>
            </div>
          </Card>

          )}

          <Card title={isRating(kind) ? "3 · Who sees it" : "4 · Who sees it"} action={reach != null ? <Chip tone="accent">{reach} {reach === 1 ? "student" : "students"}</Chip> : undefined}>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {AUDIENCES.map((x) => {
                const n = x.id === "picked" ? picked.length : counts?.counts[x.id];
                const on = aud === x.id;
                return (
                  <button
                    key={x.id}
                    onClick={() => setAud(x.id)}
                    className={cn("flex items-center gap-3 rounded-[14px] border px-3 py-2.5 text-left transition-colors", on ? "border-accent bg-accent-soft" : "border-border hover:bg-overlay-hover")}
                  >
                    <span className={cn("flex size-4 shrink-0 items-center justify-center rounded-full border-2", on ? "border-accent" : "border-border-strong")}>
                      {on && <span className="size-2 rounded-full bg-accent" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-foreground">{x.label}</span>
                      <span className="block truncate text-[12px] text-foreground-muted">{x.hint}</span>
                    </span>
                    {n != null && <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground-muted">{n}</span>}
                  </button>
                );
              })}
            </div>
            <AnimatePresence initial={false}>
              {aud === "picked" && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                  <div className="mt-3 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-[14px] border border-border p-2">
                    {users.map((u) => (
                      <button
                        key={u.id}
                        onClick={() => setPicked(picked.includes(u.id) ? picked.filter((x) => x !== u.id) : [...picked, u.id])}
                        className={cn("rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors", picked.includes(u.id) ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground-muted")}
                      >
                        {u.name}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>

          <Card title={isRating(kind) ? "4 · When" : "5 · When"}>
            <div className="flex flex-col gap-3">
              <div>
                <p className="mb-1.5 text-[12px] font-semibold text-foreground-muted">Starts</p>
                <div className="flex flex-wrap gap-1.5">
                  {START_PRESETS.map((p) => (
                    <Pill key={p.id} on={startPreset === p.id} onClick={() => setStartPreset(p.id)}>
                      {p.label}
                    </Pill>
                  ))}
                </div>
                {startPreset === "custom" && <input type="datetime-local" value={customStart} min={local(new Date())} onChange={(e) => setCustomStart(e.target.value)} className="glass-field mt-2 h-10 rounded-[12px] px-3 text-[13px] outline-none" />}
              </div>
              <div>
                <p className="mb-1.5 text-[12px] font-semibold text-foreground-muted">
                  Stays up for {kind === "urgent" && <span className="text-danger">(required)</span>}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DURATIONS.filter((d) => kind !== "urgent" || d.ms).map((d) => (
                    <Pill key={d.id} on={duration === d.id} onClick={() => setDuration(d.id)}>
                      {d.label}
                    </Pill>
                  ))}
                </div>
              </div>
              <p className="flex items-center gap-1.5 text-[12px] text-foreground-muted">
                <Clock className="size-3.5" />
                {startsAt ? `Starts ${startsAt.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}` : "Starts the moment you publish"}
                {endsAt ? ` · ends ${endsAt.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}` : " · until you end it"}
              </p>
              <label className="flex items-center gap-2 text-[13px] text-foreground-muted">
                <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} /> Also send it as a push notification
              </label>
            </div>
          </Card>
        </div>

        {/* The preview stays in view while you write. */}
        <div className="flex flex-col gap-4 xl:sticky xl:top-6">
          <Card
            title="What students see"
            action={
              <div className="inline-flex rounded-full bg-overlay-hover p-0.5">
                {(["desktop", "phone"] as const).map((d) => (
                  <button key={d} onClick={() => setDevice(d)} className={cn("rounded-full px-3 py-1 text-[12px] font-semibold capitalize", device === d ? "bg-surface text-foreground shadow-[var(--shadow-sm)]" : "text-foreground-muted")}>
                    {d}
                  </button>
                ))}
              </div>
            }
          >
            <div className="admin-preview relative flex min-h-[380px] items-center justify-center overflow-hidden rounded-[18px] p-4">
              <motion.div layout transition={{ type: "spring", stiffness: 380, damping: 36 }} className={cn("relative flex flex-col gap-3 overflow-hidden rounded-[20px] bg-background/70 p-3 shadow-[var(--shadow-md)]", device === "phone" ? "h-[560px] w-[270px]" : kind === "popup" || isRating(kind) || kind === "invite" ? "min-h-[600px] w-full" : "min-h-[340px] w-full")}>
                {kind === "popup" || isRating(kind) || kind === "invite" ? (
                  <>
                    <div className="h-8 rounded-[10px] bg-surface/80" />
                    <div className="h-14 rounded-[14px] bg-surface/60" />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 p-4">
                      <div className="max-h-full w-full max-w-[300px] overflow-y-auto rounded-[24px] bg-surface p-3.5 shadow-2xl">
                        {isRating(kind) ? <ReviewCard title={preview.title} body={body} required={kind === "rate"} onClose={() => {}} /> : <PopupCard b={preview} onClose={() => {}} />}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="h-8 rounded-[10px] bg-surface/80" />
                    <BannerStrip b={preview} onClose={() => {}} />
                    <div className="h-20 rounded-[16px] bg-surface/60" />
                    <div className="h-14 rounded-[16px] bg-surface/50" />
                  </>
                )}
              </motion.div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="mr-auto flex items-center gap-1.5 text-[13px] text-foreground-muted">
                <Users className="size-3.5" />
                {reach != null ? `Reaches ${reach} ${reach === 1 ? "student" : "students"}` : "Counting…"}
              </span>
              <button onClick={() => publish(true)} disabled={!canSend} className="glass-control flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-foreground disabled:opacity-50">
                <Send className="size-3.5" /> Show on my account
              </button>
              <button
                onClick={() => publish(false)}
                disabled={!canSend}
                className={cn("h-10 rounded-full px-6 text-[14px] font-semibold disabled:opacity-50", kind === "urgent" ? "bg-danger text-white" : "glass-tint text-accent-foreground")}
              >
                {startsAt && startsAt > new Date() ? "Schedule" : kind === "urgent" ? "Publish urgent notice" : "Publish"}
              </button>
            </div>
          </Card>
        </div>
      </div>

      <Card title="Sent and scheduled" action={<span className="text-[12px] text-foreground-subtle">{list.length} total</span>}>
        {list.length === 0 ? (
          <Empty>Nothing yet. Your first broadcast will show up here with how many saw it.</Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {list.map((b) => (
              <li key={b.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-[13px]", b.kind === "urgent" ? "bg-danger/12 text-danger" : "bg-accent-soft text-accent")}>
                  {b.kind === "urgent" ? <AlertTriangle className="size-[18px]" /> : b.kind === "banner" ? <LayoutDashboard className="size-[18px]" /> : b.kind === "review" ? <Star className="size-[18px]" /> : b.kind === "rate" ? <Lightbulb className="size-[18px]" /> : <Megaphone className="size-[18px]" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate text-[14px] font-semibold text-foreground">
                    <span className="truncate">{b.title}</span>
                    <Chip tone={b.status === "live" ? "good" : b.status === "scheduled" ? "accent" : "neutral"}>{b.status}</Chip>
                  </p>
                  <p className="mt-0.5 text-[12px] text-foreground-muted">
                    {b.kind} · {b.audience.startsWith("users:") ? `${b.audience.split(",").length} picked` : AUDIENCES.find((x) => x.id === b.audience)?.label ?? b.audience} · {timeAgo(b.createdAt)}
                    {b.endsAt ? ` · ends ${new Date(b.endsAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}
                  </p>
                  <Funnel reach={b.reach} seen={b.seen} clicked={b.clicked} dismissed={b.dismissed} rating={b.kind === "rate"} />
                </div>
                <div className="flex shrink-0 gap-1">
                  <button onClick={() => reuse(b)} title="Copy into the composer" className="rounded-full p-2 text-foreground-subtle hover:bg-overlay-hover hover:text-foreground" aria-label="Reuse">
                    <Copy className="size-4" />
                  </button>
                  {(b.status === "live" || b.status === "scheduled") && (
                    <button onClick={() => end(b.id)} className="rounded-full bg-overlay-hover px-3.5 py-1.5 text-[12px] font-semibold text-foreground hover:bg-overlay-hover-strong">
                      End
                    </button>
                  )}
                  <button onClick={() => confirm("Delete this broadcast and its stats?") && end(b.id, true)} className="rounded-full p-2 text-foreground-subtle hover:bg-danger/10 hover:text-danger" aria-label="Delete">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors", on ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
      {children}
    </button>
  );
}

/** Reach → saw it → clicked, as one stacked bar with the numbers under it. */
function Funnel({ reach, seen, clicked, dismissed, rating = false }: { reach: number; seen: number; clicked: number; dismissed: number; rating?: boolean }) {
  const pct = (n: number, d: number) => (d > 0 ? Math.min(100, Math.round((n / d) * 100)) : 0);
  return (
    <div className="mt-2.5">
      <div className="relative h-1.5 overflow-hidden rounded-full bg-overlay-hover">
        <span className="absolute inset-y-0 left-0 rounded-full bg-accent/35" style={{ width: `${pct(seen, reach)}%` }} />
        <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${pct(clicked, reach)}%` }} />
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-4 text-[12px] tabular-nums text-foreground-muted">
        <span><b className="text-foreground">{seen}</b> of {reach} saw it ({pct(seen, reach)}%)</span>
        <span><b className="text-foreground">{clicked}</b> {rating ? "answered" : "clicked"} ({pct(clicked, seen)}%)</span>
        {rating ? <span>{Math.max(0, seen - clicked)} still to answer</span> : <span><b className="text-foreground">{dismissed}</b> closed</span>}
      </p>
    </div>
  );
}
