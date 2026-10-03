"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, ClipboardPaste, ExternalLink, PlayCircle, ShieldCheck, Search, Loader2, GraduationCap, HelpCircle } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CanvasTokenGuide } from "@/components/canvas/canvas-token-guide";

/** Best-effort normalization so a student can type almost anything and get
 * a usable Canvas host: strips a pasted protocol/path, and — since most
 * schools run Instructure-hosted Canvas — turns a bare school name with no
 * dot in it into a `<name>.instructure.com` guess. Anything that already
 * looks like a real domain (has a dot) is left alone. */
export function guessCanvasHost(raw: string): string {
  let v = raw.trim();
  if (!v) return v;
  v = v.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  if (v && !v.includes(".")) v = `${v}.instructure.com`;
  return v;
}

interface Props {
  baseUrl: string;
  onBaseUrlChange: (v: string) => void;
  token: string;
  onTokenChange: (v: string) => void;
  autoFocusUrl?: boolean;
}

/** The Canvas URL + access-token inputs shared by the "Continue with
 * Canvas" sign-in dialog, onboarding, and Settings' Connect Canvas card.
 * Canvas has no cross-institution OAuth a third-party app can use (that
 * needs each school's admin to register a developer key), so a personal
 * access token is the actual trust anchor no matter what — this makes
 * *generating* that token as close to one click as possible: as soon as
 * the URL looks like a real Canvas host, a button opens the exact Canvas
 * settings page in a new tab, and the token field is ready and focused
 * the moment they tab back. */
function StepCard({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-border bg-surface/60 p-3.5">
      <div className="mb-2.5 flex items-center gap-2.5">
        <span
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold transition-colors",
            done ? "bg-success text-white" : "bg-accent text-accent-foreground"
          )}
        >
          {done ? <Check className="size-3.5" strokeWidth={3} /> : n}
        </span>
        <p className="text-[14px] font-semibold text-foreground">{title}</p>
      </div>
      {children}
    </div>
  );
}

interface SchoolHit {
  name: string;
  domain: string;
  verified: boolean | null;
}

/** Step 1: type a school name (or paste any Canvas link) and pick it. */
function SchoolFinder({ onBaseUrlChange, autoFocus }: { onBaseUrlChange: (v: string) => void; autoFocus?: boolean }) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SchoolHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [confirmed, setConfirmed] = useState<SchoolHit | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (confirmed || q.length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/canvas/schools?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        if (!cancelled) setHits(data.results ?? []);
      } catch {
        if (!cancelled) setHits([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, confirmed]);

  function choose(h: SchoolHit) {
    setConfirmed(h);
    onBaseUrlChange(h.domain);
  }

  if (confirmed) {
    return (
      <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-success/30 bg-success-soft px-3.5 py-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-success text-white">
          <Check className="size-4" strokeWidth={3} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-foreground">{confirmed.name}</p>
          <p className="truncate text-[12.5px] text-foreground-muted">{confirmed.domain}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setConfirmed(null);
            setQuery("");
            setHits(null);
            onBaseUrlChange("");
          }}
          className="shrink-0 text-[12.5px] font-semibold text-accent hover:underline"
        >
          Change
        </button>
      </div>
    );
  }

  const q = query.trim();
  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-foreground-subtle" />
        <Input
          className="h-11 pl-10 text-[15px]"
          placeholder="Type your school's name, e.g. Nueva"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length < 2) setHits(null);
          }}
        />
        {searching && <Loader2 className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-foreground-subtle" />}
      </div>

      {q.length >= 2 && hits && hits.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {hits.map((h) => (
            <li key={h.domain}>
              <button
                type="button"
                onClick={() => choose(h)}
                className="glass-control flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3.5 py-2.5 text-left transition-[filter] hover:brightness-[1.04]"
              >
                <GraduationCap className="size-4 shrink-0 text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold text-foreground">{h.name}</span>
                  <span className="block truncate text-[12px] text-foreground-muted">{h.domain}</span>
                </span>
                <span className="shrink-0 rounded-[var(--radius-pill)] bg-accent px-2.5 py-1 text-[11.5px] font-semibold text-accent-foreground">This one</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.length >= 2 && hits && hits.length === 0 && !searching && (
        <p className="mt-2 text-[12.5px] text-foreground-muted">Couldn&apos;t find that school. Paste your Canvas web address instead. Here&apos;s where to find it:</p>
      )}

      <button type="button" onClick={() => setShowHelp((v) => !v)} className="mt-2.5 flex items-center gap-1.5 text-[12.5px] font-medium text-accent hover:underline">
        <HelpCircle className="size-3.5" /> Where do I find my Canvas address?
      </button>
      {(showHelp || (q.length >= 2 && hits?.length === 0 && !searching)) && (
        <div className="mt-2 rounded-[var(--radius-md)] border border-border bg-surface p-3 text-[12.5px] text-foreground-muted">
          <p className="mb-2">Open Canvas like you normally do and look at the address bar at the very top of your browser:</p>
          <div className="flex items-center gap-1 overflow-hidden rounded-[var(--radius-pill)] border border-border bg-background px-3 py-1.5 font-mono text-[12px]">
            <span className="text-foreground-subtle">https://</span>
            <span className="rounded-md bg-accent px-1.5 py-0.5 font-semibold text-accent-foreground">yourschool.instructure.com</span>
            <span className="truncate text-foreground-subtle">/courses/12345</span>
          </div>
          <p className="mt-2">The highlighted part is your Canvas address. Type it above, or paste the whole link.</p>
        </div>
      )}
    </div>
  );
}

export function CanvasConnectFields({ baseUrl, onBaseUrlChange, token, onTokenChange, autoFocusUrl }: Props) {
  const tokenRef = useRef<HTMLInputElement>(null);
  const [showGuide, setShowGuide] = useState(true);
  const host = guessCanvasHost(baseUrl);
  const readyToOpen = host.includes(".") && host.length > 3;
  const tokenLooksRight = token.trim().length >= 20;

  async function pasteFromClipboard() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) onTokenChange(text);
      else toast.error("Your clipboard is empty. Copy the token in Canvas first.");
    } catch {
      tokenRef.current?.focus();
      toast("Press ⌘V (or Ctrl+V) to paste");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <StepCard n={1} title="Find your school" done={readyToOpen}>
        <SchoolFinder onBaseUrlChange={onBaseUrlChange} autoFocus={autoFocusUrl} />
      </StepCard>

      <StepCard n={2} title="Get your Canvas token (watch this, 20 sec)" done={tokenLooksRight}>
        {readyToOpen ? (
          <a
            href={`https://${host}/profile/settings`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setTimeout(() => tokenRef.current?.focus(), 300)}
            className="mb-3 flex items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-3.5 py-2.5 text-[14px] font-semibold text-accent-foreground shadow-[var(--shadow-glow)] transition-[filter] hover:brightness-105"
          >
            Open my Canvas settings <ExternalLink className="size-4" />
          </a>
        ) : (
          <p className="mb-3 text-[12.5px] text-foreground-muted">Pick your school above and a button that opens the exact Canvas page appears here.</p>
        )}
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="mb-2 flex items-center gap-1.5 text-[12.5px] font-medium text-accent hover:underline"
        >
          <PlayCircle className="size-3.5" /> {showGuide ? "Hide" : "Watch"} the walkthrough
        </button>
        {showGuide && <CanvasTokenGuide />}
      </StepCard>

      <StepCard n={3} title="Paste your token here" done={tokenLooksRight}>
        <div className="flex gap-2">
          <Input
            ref={tokenRef}
            type="password"
            placeholder="Paste your Canvas token"
            value={token}
            onChange={(e) => onTokenChange(e.target.value)}
          />
          <Button type="button" variant="secondary" onClick={pasteFromClipboard} className="shrink-0">
            <ClipboardPaste /> Paste
          </Button>
        </div>
        <p className="mt-1.5 flex items-start gap-1.5 text-[12px] text-foreground-subtle">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
          Encrypted and stored safely. Canvas only shows the token once, so paste it right away.
        </p>
      </StepCard>
    </div>
  );
}
