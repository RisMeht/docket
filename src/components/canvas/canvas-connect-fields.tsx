"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, ClipboardPaste, ExternalLink, ShieldCheck, Search, Loader2, GraduationCap } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CanvasTokenGuide } from "@/components/canvas/canvas-token-guide";
import { canvasHost } from "@/lib/canvas/host";
import { QuickConnect, canUseBookmark } from "@/components/onboarding/quick-connect";

interface Props {
  baseUrl: string;
  onBaseUrlChange: (v: string) => void;
  token: string;
  onTokenChange: (v: string) => void;
  autoFocusUrl?: boolean;
  mode?: "signin" | "connect";
  onConnect?: () => void;
  submitLabel?: string;
  onStageChange?: (stage: 0 | 1 | 2) => void;
  /** Prefill the school search (e.g. from the student's email domain). */
  initialSchoolQuery?: string;
  /** The token's expiry date the student picks in Canvas (YYYY-MM-DD). */
  onExpiresOnChange?: (value: string | null) => void;
  /** Which way the student is connecting, so the page can show the matching demo. */
  onMethodChange?: (method: "quick" | "guide" | "oauth" | null) => void;
  /** Bump to step back one screen, like the Back and Change links do. */
  backTick?: number;
}

const noSubscribe = () => () => {};

/** A Canvas personal access token looks like "1234~" + a long code. */
const TOKEN_SHAPE = /^\d+~[A-Za-z0-9]{40,}$/;

/** The date to pick in Canvas: the latest the school allows (Nueva caps
 * tokens at 30 days), otherwise about four months. */
export function suggestedTokenExpiry(host: string | null) {
  const days = host === "nuevaschool.instructure.com" ? 29 : 120;
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
interface SchoolHit { name: string; domain: string; verified: boolean | null }

function SchoolFinder({ onChoose, autoFocus, initialQuery, autoContinue }: { onChoose: (host: string) => void; autoFocus?: boolean; initialQuery?: string; autoContinue?: boolean }) {
  const id = useId();
  const [query, setQuery] = useState(initialQuery ?? "");
  const guessed = !!initialQuery && query === initialQuery;
  const [result, setResult] = useState<{ query: string; hits: SchoolHit[]; error?: boolean } | null>(null);
  const q = query.trim();
  const host = canvasHost(q);
  const searching = !host && q.length >= 2 && result?.query !== q;
  // Fewer clicks: when the school is already known (picked on the landing
  // page, or one clear match for the email), go straight on. "Change" on
  // the next screen comes back here.
  const auto = useRef(false);
  useEffect(() => {
    if (auto.current || !guessed || !autoContinue) return;
    const only = result?.query === q && result.hits.length === 1 && result.hits[0].verified ? canvasHost(result.hits[0].domain) : null;
    const pick = host ?? only;
    if (pick) { auto.current = true; onChoose(pick); }
  }, [guessed, host, result, q, onChoose, autoContinue]);

  useEffect(() => {
    if (host || q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/canvas/schools?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (!res.ok) throw new Error("School search unavailable");
        const data = await res.json();
        if (!controller.signal.aborted) setResult({ query: q, hits: (data.results ?? []).filter((h: SchoolHit) => h.verified !== false && canvasHost(h.domain)) });
      } catch {
        if (!controller.signal.aborted) setResult({ query: q, hits: [], error: true });
      }
    }, 160);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [q, host]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label htmlFor={id} className="mb-2 block text-[14px] font-medium text-foreground">School name or Canvas link</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-foreground-muted" />
          <Input id={id} type="text" className="h-11 pl-10 text-[16px]" placeholder="Your school, or paste your Canvas link" value={query} autoFocus={autoFocus} autoComplete="off" autoCapitalize="none" spellCheck={false}
            onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const top = result?.query === q ? result.hits[0] : undefined; if (host) onChoose(host); else if (top) onChoose(canvasHost(top.domain)); } }} aria-describedby={`${id}-hint`} />
        </div>
        <p id={`${id}-hint`} className="mt-2 text-[13px] leading-relaxed text-foreground-muted">Any link from your school&apos;s Canvas works, including a class or assignment.</p>
      </div>
      {host ? (
        <Button type="button" className="h-auto min-h-11 whitespace-normal py-2.5" onClick={() => onChoose(host)}>Continue with <span className="min-w-0 truncate">{host}</span> <ArrowRight /></Button>
      ) : searching ? (
        <p role="status" className="flex min-h-11 items-center gap-2 text-[14px] text-foreground-muted"><Loader2 className="size-4 animate-spin" /> Finding your school…</p>
      ) : result?.query === q && q.length >= 2 ? (
        result.hits.length ? <>{guessed && <p className="text-[14px] font-medium text-foreground">We found your school from your email. Is this it?</p>}<ul className="flex flex-col gap-2" aria-label="Schools">{result.hits.map((h) => <li key={h.domain}>
          <button type="button" onClick={() => onChoose(canvasHost(h.domain))} className="glass-control flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-md)] px-3.5 py-3 text-left hover:bg-overlay-hover focus-visible:outline-2 focus-visible:outline-accent">
            <GraduationCap className="size-5 shrink-0 text-foreground-muted" /><span className="min-w-0 flex-1"><span className="block text-[14px] font-semibold text-foreground">{h.name}</span><span className="block truncate text-[13px] text-foreground-muted">{h.domain}</span></span><ArrowRight className="size-4 shrink-0" />
          </button>
        </li>)}</ul></> : <p role="status" className="rounded-[var(--radius-md)] bg-overlay-hover p-3 text-[14px] leading-relaxed text-foreground-muted">{result.error ? "School search couldn't load." : "We couldn't find that school."} Open Canvas as usual, copy the address at the top of your browser, and paste it above.</p>
      ) : null}
      <details className="text-[13px] leading-relaxed text-foreground-muted"><summary className="cursor-pointer py-1 font-medium text-foreground">Where do I find my Canvas link?</summary><p className="mt-2">Open Canvas in your browser and copy the address bar. It usually looks like yourschool.instructure.com. A school website or Google sign-in link won&apos;t work.</p></details>
    </div>
  );
}

/** One task at a time, shared by sign-in, onboarding and Settings. */
export function CanvasConnectFields({ baseUrl, onBaseUrlChange, token, onTokenChange, autoFocusUrl, mode = "connect", onConnect, submitLabel = "Connect Canvas", onStageChange, initialSchoolQuery, onExpiresOnChange, onMethodChange, backTick = 0 }: Props) {
  const [stage, setStage] = useState<0 | 1 | 2>(() => canvasHost(baseUrl) ? token ? 2 : 1 : 0);
  const [manual, setManual] = useState(() => !!token);
  const tokenRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const { data: oauth, isLoading: checkingOAuth } = useSWR<{ baseUrl: string | null }>("/api/canvas/oauth-config", async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Connection options unavailable");
    return res.json();
  }, { revalidateOnFocus: false, shouldRetryOnError: false });
  const host = canvasHost(baseUrl);
  const useOAuth = !!host && !!oauth?.baseUrl && canvasHost(oauth.baseUrl) === host && !manual;
  useEffect(() => { onStageChange?.(stage); }, [stage, onStageChange]);
  // The bookmark needs a desktop browser; phones get the guided steps.
  const [choseByHand, setByHand] = useState(false);
  const [changedSchool, setChangedSchool] = useState(false);
  const [fromBookmark, setFromBookmark] = useState(false);
  const noBookmarks = useSyncExternalStore(noSubscribe, () => !canUseBookmark(), () => false);
  const byHand = choseByHand || noBookmarks;
  const method = stage !== 1 || checkingOAuth ? null : useOAuth ? "oauth" : byHand ? "guide" : "quick";
  useEffect(() => { onMethodChange?.(method); }, [method, onMethodChange]);
  // A Back press from the page (it clears the school itself when leaving Connect).
  const [seenBack, setSeenBack] = useState(backTick);
  if (seenBack !== backTick) {
    setSeenBack(backTick);
    if (stage === 2) setStage(1);
    else if (stage === 1) { setChangedSchool(true); setStage(0); }
  }
  const [expiresOn, setExpiresOn] = useState(() => isoDay(suggestedTokenExpiry(canvasHost(baseUrl))));
  useEffect(() => { onExpiresOnChange?.(expiresOn || null); }, [expiresOn, onExpiresOnChange]);

  // Connect the moment a complete token is pasted: no extra button to find.
  const submitted = useRef("");
  useEffect(() => {
    const t = token.trim();
    if (stage !== 2 || !TOKEN_SHAPE.test(t) || submitted.current === t) return;
    submitted.current = t;
    const timer = setTimeout(() => { if (onConnect) onConnect(); else tokenRef.current?.form?.requestSubmit(); }, 350);
    return () => clearTimeout(timer);
  }, [token, stage, onConnect]);

  // Coming back from the Canvas tab with a token already copied: if the
  // browser already lets Docket read the clipboard, fill it in and go.
  useEffect(() => {
    if (stage === 0) return;
    const back = async () => {
      if (document.visibilityState !== "visible" || token) return;
      try {
        const perm = await navigator.permissions?.query({ name: "clipboard-read" as PermissionName });
        if (perm?.state !== "granted") return;
        const value = (await navigator.clipboard.readText()).trim();
        if (TOKEN_SHAPE.test(value)) { onTokenChange(value); setStage(2); toast.success("Found your token. Connecting…"); }
      } catch { /* the student pastes it instead */ }
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [stage, token, onTokenChange]);
  const oauthHref = `/api/auth/canvas/oauth?mode=${mode}&tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}&returnTo=${mode === "connect" && typeof window !== "undefined" && window.location.pathname === "/settings" ? "settings" : "today"}`;

  async function pasteFromClipboard() {
    try {
      const value = (await navigator.clipboard.readText()).trim();
      if (value) { onTokenChange(value); if (!TOKEN_SHAPE.test(value)) toast("That doesn't look like a whole token. Copy the full code beside Token in Canvas."); }
      else toast("Copy the token in Canvas first, then paste it here.");
    } catch { tokenRef.current?.focus(); toast("Paste into the token field using your keyboard or the Paste menu."); }
  }

  return (
    <div className="canvas-connect-fields flex flex-col gap-4">
      {stage !== 1 && <div className="canvas-connect-progress flex items-center gap-2 text-[13px] text-foreground-muted" aria-label={`Canvas setup: ${stage === 0 ? "Choose school" : useOAuth ? "Sign in" : "Connect"}`}>
        <span className={stage === 0 ? "font-semibold text-foreground" : ""}>School</span><span aria-hidden="true">/</span><span>{useOAuth ? "Sign in" : "Canvas"}</span>{!useOAuth && <><span aria-hidden="true">/</span><span className={stage === 2 ? "font-semibold text-foreground" : ""}>Connect</span></>}
      </div>}
      {stage === 0 ? <SchoolFinder autoFocus={autoFocusUrl} initialQuery={initialSchoolQuery} autoContinue={!changedSchool && mode === "connect"} onChoose={(value) => { onBaseUrlChange(value); onTokenChange(""); setManual(false); setExpiresOn(isoDay(suggestedTokenExpiry(value))); setStage(1); }} /> : (
        <>
          <div className="flex items-center gap-2 rounded-[var(--radius-md)] bg-overlay-hover px-3 py-2.5">
            <Check className="size-4 shrink-0 text-success" /><p className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{host}</p>
            <button type="button" className="min-h-8 shrink-0 px-1 text-[13px] font-medium text-accent hover:underline" onClick={() => { setChangedSchool(true); setStage(0); onBaseUrlChange(""); onTokenChange(""); }}>Change</button>
          </div>
          {checkingOAuth && stage === 1 ? <p role="status" className="flex items-center gap-2 py-4 text-[14px] text-foreground-muted"><Loader2 className="size-4 animate-spin" /> Checking connection options…</p> : useOAuth ? <div className="canvas-setup-step flex flex-col gap-4">
            <p className="text-[14px] leading-relaxed text-foreground-muted">Sign in at your school&apos;s Canvas and approve Docket. We&apos;ll bring you right back with your classes connected.</p>
            <Button asChild size="lg"><a href={oauthHref}>Continue to Canvas <ArrowRight /></a></Button>
            <p className="flex items-start gap-2 text-[13px] text-foreground-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0" />Your password stays with your school. No token to copy.</p>
            <button type="button" onClick={() => setManual(true)} className="self-start text-[13px] text-foreground-muted hover:underline">Use an access token instead</button>
          </div> : stage === 1 && !byHand ? <div className="canvas-setup-step flex flex-col gap-4">
            <QuickConnect host={host!} onToken={(value, _host, exp) => { onTokenChange(value); if (exp) setExpiresOn(exp); setFromBookmark(true); setStage(2); }}
              onBlocked={() => { setByHand(true); toast("Your school doesn't allow the quick way. These steps work instead."); }} />
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              <button type="button" className="py-1 text-[13px] font-medium text-foreground-muted hover:text-foreground hover:underline" onClick={() => setByHand(true)}>Make a token by hand instead</button>
              <button type="button" className="py-1 text-[13px] font-medium text-foreground-muted hover:text-foreground hover:underline" onClick={() => setStage(2)}>I already have a token</button>
            </div>
          </div> : stage === 1 ? <div className="canvas-setup-step flex flex-col gap-3">
            <Button asChild size="lg"><a href={`https://${host}/profile/settings#access_tokens`} target="_blank" rel="noopener noreferrer">Open my Canvas settings <ExternalLink /></a></Button>
            <p className="text-[13px] leading-relaxed text-foreground-muted">This skips straight to the right page in a new tab. Keep this tab open: the steps below wait for you.</p>
            <CanvasTokenGuide schoolHost={host} expiryDate={expiresOn ? new Date(`${expiresOn}T12:00:00`) : null} onDone={() => setStage(2)} />
            <button type="button" className="self-start py-1 text-[13px] font-medium text-accent hover:underline" onClick={() => setStage(2)}>I already have a token <ArrowRight className="inline size-3.5" /></button>
          </div> : <div className="canvas-setup-step flex flex-col gap-4">
            <div>
              <label htmlFor={id} className="mb-2 block text-[14px] font-medium text-foreground">Paste your Canvas token</label>
              <div className="flex gap-2">
                <Input id={id} ref={tokenRef} type="password" className="h-11 min-w-0 text-[16px]" autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false} onKeyDown={(event) => { if (event.key === "Enter" && onConnect && token.trim().length >= 20) { event.preventDefault(); onConnect(); } }} placeholder="Your token" value={token} onChange={(e) => onTokenChange(e.target.value.trim())} aria-describedby={`${id}-privacy`} />
                <Button type="button" variant="secondary" className="h-11 shrink-0" onClick={pasteFromClipboard}><ClipboardPaste /> Paste</Button>
              </div>
              <p id={`${id}-privacy`} className="mt-2 flex items-start gap-1.5 text-[13px] leading-relaxed text-foreground-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0" />Paste it and Docket connects by itself. Your token is encrypted when stored.</p>
            </div>
            {!fromBookmark && <label className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] bg-overlay-hover px-3.5 py-2.5 text-[13px] text-foreground-muted">
              <span>Expiry date you picked <span className="text-foreground-subtle">(so we can remind you)</span></span>
              <input type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} className="min-h-9 rounded-[10px] bg-surface px-2 text-[14px] font-medium text-foreground" />
            </label>}
            <Button type={onConnect ? "button" : "submit"} onClick={onConnect} size="lg" disabled={!host || token.trim().length < 20}>{submitLabel} <ArrowRight /></Button>
            <button type="button" className="self-start py-1 text-[13px] font-medium text-foreground-muted hover:underline" onClick={() => setStage(1)}><ArrowLeft className="mr-1 inline size-3.5" /> Back to instructions</button>
          </div>}
        </>
      )}
    </div>
  );
}
