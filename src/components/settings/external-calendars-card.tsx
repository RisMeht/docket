"use client";
import { CALM_TRANSITION } from "@/lib/motion";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Link2, Trash2, Plus, ExternalLink, ClipboardPaste, AlertCircle, Loader2, Lightbulb, CalendarPlus } from "@/components/icons";
import { motion } from "framer-motion";
import { Panel } from "@/components/settings/panel";
import { useIcsCalendars, type IcsCalendarConnectionDTO } from "@/lib/hooks";
import { relativeSyncLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

type Provider = IcsCalendarConnectionDTO["provider"];

const PROVIDERS: { key: Provider; label: string }[] = [
  { key: "google", label: "Google" },
  { key: "apple", label: "Apple / iCloud" },
  { key: "outlook", label: "Outlook" },
  { key: "other", label: "Other" },
];

const PROVIDER_LABEL: Record<Provider, string> = { google: "Google Calendar", outlook: "Outlook Calendar", apple: "Apple Calendar", other: "Calendar" };

/** Plain, numbered steps — the exact words on the buttons to look for. */
const STEPS: Record<Provider, { open?: { label: string; href: string }; steps: React.ReactNode[]; tip?: React.ReactNode }> = {
  google: {
    open: { label: "Open Google Calendar settings", href: "https://calendar.google.com/calendar/u/0/r/settings" },
    steps: [
      <>On the left, under <b>Settings for my calendars</b>, click the calendar you want (e.g. <b>School</b> or <b>Cross Country</b>).</>,
      <>Click <b>Integrate calendar</b> just below it in the left menu.</>,
      <>Find <b>Secret address in iCal format</b>, click the copy button next to it (the address is longer than the box), and copy it. A public calendar&rsquo;s <b>Public URL</b>, embed code or calendar ID works too.</>,
      <>Come back here and click <b>Paste link</b> below.</>,
    ],
    tip: <>Use the <b>secret</b> address. On a school Google account, &ldquo;public&rdquo; often only means public inside the school, so the public address won&rsquo;t work from Docket. If there&rsquo;s no secret address at all, your school has turned it off. Add each calendar (School, Cross Country…) separately.</>,
  },
  apple: {
    steps: [
      <>Open the <b>Calendar</b> app on your Mac (or iCloud.com).</>,
      <>Right-click the calendar in the sidebar → <b>Share Calendar…</b></>,
      <>Tick <b>Public Calendar</b>, then copy the link that appears.</>,
      <>Click <b>Paste link</b> below. Docket fixes the &ldquo;webcal://&rdquo; part automatically.</>,
    ],
  },
  outlook: {
    open: { label: "Open Outlook calendar settings", href: "https://outlook.live.com/calendar/0/options/calendar/SharedCalendars" },
    steps: [
      <>In Outlook settings, go to <b>Calendar → Shared calendars</b>.</>,
      <>Under <b>Publish a calendar</b>, pick your calendar and <b>Can view all details</b>, then <b>Publish</b>.</>,
      <>Copy the <b>ICS</b> link.</>,
      <>Click <b>Paste link</b> below.</>,
    ],
  },
  other: {
    steps: [<>Find your calendar&apos;s <b>iCal / .ics</b> subscription link and copy it.</>, <>Click <b>Paste link</b> below.</>],
  },
};

function detectProvider(url: string): Provider | null {
  if (/calendar\.google\.com/.test(url)) return "google";
  if (/icloud\.com|^webcal:/i.test(url)) return "apple";
  if (/outlook\.(live|office|office365)\.com/.test(url)) return "outlook";
  return null;
}

export function ExternalCalendarsCard({ index = 0 }: { index?: number }) {
  const { connections, mutate } = useIcsCalendars();
  const [adding, setAdding] = useState(connections.length === 0);
  const [provider, setProvider] = useState<Provider>("google");
  // The step-by-step guide is there when you need it, folded when you don't.
  const [showGuide, setShowGuide] = useState(false);
  const [label, setLabel] = useState("");
  const [icsUrl, setIcsUrl] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const guide = STEPS[provider];
  const looksWrong = icsUrl.trim() !== "" && !/^(https?|webcal):\/\//i.test(icsUrl.trim());
  const publicGoogle = provider === "google" && /calendar\.google\.com/.test(icsUrl) && /\/public\//.test(icsUrl);

  function takeLink(text: string) {
    const url = text.trim();
    setIcsUrl(url);
    const p = detectProvider(url);
    if (p) setProvider(p);
  }

  async function paste() {
    try {
      takeLink(await navigator.clipboard.readText());
    } catch {
      toast("Press ⌘V in the link box to paste");
    }
  }

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setConnecting(true);
    try {
      const res = await fetch("/api/ics-calendars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, label: label.trim() || PROVIDER_LABEL[provider], icsUrl: icsUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't connect that calendar");
      await mutate();
      toast.success(`${label.trim() || PROVIDER_LABEL[provider]} is on your calendar now`);
      setIcsUrl("");
      setLabel("");
      setAdding(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't connect that calendar");
    } finally {
      setConnecting(false);
    }
  }

  async function disconnect(id: string) {
    setRemovingId(id);
    try {
      await fetch(`/api/ics-calendars/${id}`, { method: "DELETE" });
      await mutate();
      toast.success("Calendar removed");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <Panel
      icon={CalendarPlus}
      tint="#0ea5e9"
      title="Other calendars"
      description="Add a school, team or personal calendar with its iCal link. No Google sign-in needed, which helps if your school blocks it."
      index={index}
    >
        <div className="flex flex-col gap-3">
          {connections.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-[14px] border border-border bg-overlay-hover/40 px-3.5 py-3">
              {c.lastSyncError ? <AlertCircle className="size-5 shrink-0 text-danger" /> : <CheckCircle2 className="size-5 shrink-0 text-success" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-foreground">{c.label}</p>
                <p className={cn("truncate text-[12px]", c.lastSyncError ? "text-danger" : "text-foreground-subtle")}>
                  {c.lastSyncError ? `Couldn't read it: ${c.lastSyncError}` : `Connected · ${relativeSyncLabel(c.lastSyncedAt)}`}
                </p>
              </div>
              <button
                onClick={() => disconnect(c.id)}
                disabled={removingId === c.id}
                aria-label={`Remove ${c.label}`}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-danger/10 hover:text-danger"
              >
                {removingId === c.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              </button>
            </div>
          ))}

          {adding ? (
            <form onSubmit={connect} className="flex flex-col gap-4 rounded-[18px] border border-border p-4">
              {/* 1. Where the calendar lives */}
              <div className="flex flex-wrap gap-1.5">
                {PROVIDERS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setProvider(p.key)}
                    className={cn(
                      "relative h-8 rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-300",
                      provider === p.key ? "text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground"
                    )}
                  >
                    {provider === p.key && <motion.span layoutId="ics-provider" className="absolute inset-0 rounded-full bg-foreground" transition={{ ...CALM_TRANSITION }} />}
                    <span className="relative">{p.label}</span>
                  </button>
                ))}
              </div>

              {/* 2. Exactly what to click (folded until asked for) */}
              <button type="button" onClick={() => setShowGuide((v) => !v)} aria-expanded={showGuide} className="flex w-fit items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline">
                <Lightbulb className="size-3.5" /> {showGuide ? "Hide the steps" : "How do I find the link?"}
              </button>
              {showGuide && <>
              <ol className="flex flex-col gap-2.5">
                {guide.steps.map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-[12px] font-semibold text-accent-foreground">{i + 1}</span>
                    <span className="pt-0.5 text-[14px] leading-relaxed text-foreground">{step}</span>
                  </li>
                ))}
              </ol>
              {guide.open && (
                <a
                  href={guide.open.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-control flex h-9 w-fit items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground transition-[filter] hover:brightness-[1.03]"
                >
                  {guide.open.label} <ExternalLink className="size-3.5" />
                </a>
              )}
              {guide.tip && (
                <p className="flex gap-2 rounded-[12px] bg-warning/10 px-3 py-2.5 text-[13px] leading-relaxed text-foreground">
                  <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-warning" />
                  <span>{guide.tip}</span>
                </p>
              )}
              </>}

              {/* 3. The link */}
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <input
                    value={icsUrl}
                    onChange={(e) => takeLink(e.target.value)}
                    placeholder="Paste the calendar link here"
                    className="glass-field h-11 min-w-0 flex-1 rounded-[12px] px-3.5 text-[14px] text-foreground outline-none placeholder:text-foreground-subtle"
                  />
                  <button
                    type="button"
                    onClick={paste}
                    className="glass-control flex h-11 shrink-0 items-center gap-1.5 rounded-[12px] px-3.5 text-[13px] font-semibold text-foreground"
                  >
                    <ClipboardPaste className="size-4" /> Paste link
                  </button>
                </div>
                {looksWrong && <p className="text-[12px] font-medium text-danger">That doesn&apos;t look like a link. It should start with https:// or webcal://</p>}
                {publicGoogle && <p className="text-[12px] font-medium text-warning">That&apos;s the public address, which only works for public calendars. Use the <b>secret</b> address if events don&apos;t show up.</p>}
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Name (optional), like School or Cross Country"
                  className="glass-field h-10 rounded-[12px] px-3.5 text-[14px] text-foreground outline-none placeholder:text-foreground-subtle"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={connecting || !icsUrl.trim() || looksWrong}
                  className="glass-tint flex h-10 items-center gap-1.5 rounded-full px-5 text-[14px] font-semibold text-accent-foreground transition-[filter,opacity] hover:brightness-105 disabled:opacity-50"
                >
                  {connecting ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
                  {connecting ? "Connecting…" : "Connect calendar"}
                </button>
                {connections.length > 0 && (
                  <button type="button" onClick={() => setAdding(false)} className="h-10 rounded-full px-4 text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">
                    Cancel
                  </button>
                )}
              </div>
            </form>
          ) : (
            <button
              onClick={() => setAdding(true)}
              className="glass-control flex h-10 w-fit items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-foreground"
            >
              <Plus className="size-4" /> Add another calendar
            </button>
          )}
        </div>
    </Panel>
  );
}
