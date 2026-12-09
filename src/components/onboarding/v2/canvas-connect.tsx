"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, ClipboardPaste, ExternalLink, Loader2, Lock } from "@/components/icons";
import { classifyPaste, pasteHint, type PasteKind } from "@/lib/canvas/feed-link";
import { connectErrorText, connectPathFor, connectWithExtension, isInstructureHost, pingExtension, tokenSettingsUrl, watchForExtension, type ConnectErrorReason, type ExtensionInfo } from "@/lib/canvas/extension-connect";
import { CHROME_EXTENSION_URL } from "@/lib/seo";
import { track } from "@/lib/marketing-analytics";
import { FeedConnect } from "@/components/onboarding/v2/feed-connect";
import { TokenDemo } from "@/components/onboarding/v2/connect-demos";

/*
 * Connect, the one-click way. With the Docket extension: "Connect Canvas"
 * opens the student's Canvas, a small Docket card there asks, and on Allow
 * the extension makes a Canvas key and hands it to Docket itself (or syncs
 * from the Canvas sign-in where a school blocks student keys). Without it:
 * one install step, then it notices the extension and carries on. Other
 * browsers and managed devices get a guided access key. The Calendar Feed
 * (due dates only: no grades, missing or done) stays as the last resort.
 */

export type ConnectMode = "check" | "ext" | "install" | "old" | "manual" | "feed";
export type Deferred = { promise: Promise<Response>; resolve: (r: Response) => void };

const noSubscribe = () => () => {};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export function CanvasConnect({ host, busy, error, onMode, onExtensionAllowed, onToken, onFeed, onOtherWays }: {
  host: string;
  busy: boolean;
  error: string | null;
  onMode: (m: ConnectMode) => void;
  /** The student chose Allow in Canvas: the page moves to Building and waits
   * on this. `cancel` stops the connect (Building gave up on it). */
  onExtensionAllowed: (result: Promise<Response>, cancel: () => void) => void;
  onToken: (token: string) => void;
  onFeed: (url: string, host: string) => void;
  onOtherWays: () => void;
}) {
  const ua = useSyncExternalStore(noSubscribe, () => navigator.userAgent, () => "");
  const extensionWorks = !!ua && connectPathFor(ua) === "extension" && isInstructureHost(host);
  const [mode, setModeState] = useState<ConnectMode>("check");
  const setMode = useCallback((m: ConnectMode) => { setModeState(m); onMode(m); }, [onMode]);
  const [ext, setExt] = useState<{ kind: "idle" } | { kind: "waiting"; stage?: "signin" | "ask" } | { kind: "error"; reason: ConnectErrorReason; message?: string }>({ kind: "idle" });
  const [installing, setInstalling] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  // Set once Allow hands the connect to Building. This panel unmounts then,
  // and must not cancel it: that used to close Canvas before the key was
  // sent, leaving Building waiting forever.
  const handedOff = useRef(false);

  // Which path: is the extension here (and new enough)?
  useEffect(() => {
    if (!ua) return;
    let live = true;
    if (!extensionWorks) {
      const t = setTimeout(() => setMode("manual"), 0);
      return () => clearTimeout(t);
    }
    void pingExtension(window).then((info) => {
      if (!live) return;
      setMode(!info ? "install" : info.canConnect ? "ext" : "old");
    });
    return () => { live = false; };
  }, [ua, extensionWorks, setMode]);

  const start = useCallback(() => {
    cancel.current?.();
    handedOff.current = false;
    setExt({ kind: "waiting" });
    track("canvas_connect_started", { method: "extension" });
    let deferred: Deferred | null = null;
    const stop = connectWithExtension(window, host, (e) => {
      if (e.stage === "signin" || e.stage === "ask") setExt({ kind: "waiting", stage: e.stage });
      else if (e.stage === "opened") setExt({ kind: "waiting" });
      else if (e.stage === "allowed") {
        let resolve!: (r: Response) => void;
        const promise = new Promise<Response>((r) => { resolve = r; });
        deferred = { promise, resolve };
        handedOff.current = true;
        onExtensionAllowed(promise, stop);
      } else if (e.stage === "done") {
        const body = { coursesFound: e.data?.coursesFound ?? 0, assignmentsFound: e.data?.assignmentsFound ?? 0, via: e.via };
        if (deferred) deferred.resolve(json(200, body));
        else { handedOff.current = true; onExtensionAllowed(Promise.resolve(json(200, body)), stop); }
      } else if (e.stage === "error") {
        const words = connectErrorText(e);
        if (deferred) deferred.resolve(json(400, { error: `${words.title}. ${words.body}` }));
        else setExt({ kind: "error", reason: e.reason, message: e.message });
        if (e.reason === "unsupported-host") setMode("manual");
      }
    });
    cancel.current = stop;
  }, [host, onExtensionAllowed, setMode]);
  useEffect(() => () => { if (!handedOff.current) cancel.current?.(); }, []);

  // Installing: notice the extension the moment it arrives, then carry on.
  useEffect(() => {
    if (mode !== "install") return;
    return watchForExtension(window, (info: ExtensionInfo) => {
      if (!info.canConnect) { setMode("old"); return; }
      setMode("ext");
      if (installing) start();
    });
  }, [mode, installing, start, setMode]);

  const recheck = useCallback(() => {
    setMode("check");
    void pingExtension(window).then((i) => setMode(!i ? "install" : i.canConnect ? "ext" : "old"));
  }, [setMode]);

  const ways = (
    <div className="ob2-ways">
      {mode !== "manual" && mode !== "feed" && <button type="button" onClick={() => { cancel.current?.(); setExt({ kind: "idle" }); setMode("manual"); }} className="ob2-link">Can&apos;t add extensions? Use an access key <ArrowRight className="size-3.5" /></button>}
      {mode === "manual" && extensionWorks && <button type="button" onClick={recheck} className="ob2-link">Use one-click connect instead <ArrowRight className="size-3.5" /></button>}
      {mode === "manual" && <button type="button" onClick={() => setMode("feed")} className="ob2-link">Only need due dates? Calendar Feed</button>}
      {mode === "manual" && <button type="button" onClick={onOtherWays} className="ob2-link">School sign-in or bookmark</button>}
    </div>
  );

  if (mode === "feed") return <FeedConnect host={host} busy={busy} error={error} onFeed={onFeed} onToken={onToken} onOtherWays={extensionWorks ? recheck : () => setMode("manual")} />;

  const err = error ? { title: "Canvas didn't connect", body: error } : ext.kind === "error" ? connectErrorText(ext) : null;

  return (
    <div className="ob2-connect-main">
      {mode === "check" && <p className="ob2-hint"><span className="ob2-spin" /> Getting things ready…</p>}

      {mode === "ext" && (ext.kind === "waiting" ? (
        <div className="ob2-wait glass ob2-rise" role="status">
          <span className="ob2-pulse"><ExternalLink className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <b>{ext.stage === "signin" ? "Waiting for you to log in to Canvas…" : ext.stage === "ask" ? "Choose Allow in Canvas…" : "Opening your Canvas…"}</b>
            <small>{ext.stage === "signin" ? "Log in like normal in the Canvas tab. Docket asks to connect right after, then brings you back here." : ext.stage === "ask" ? "Choose Allow on the Docket card. The tab closes and this page carries on by itself." : "Log in if Canvas asks, then choose Allow on the Docket card. This page carries on by itself."}</small>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" onClick={start} className="glass-control inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-semibold text-foreground">Open Canvas again</button>
              <button type="button" onClick={() => { cancel.current?.(); setExt({ kind: "idle" }); }} className="ob2-link">Cancel</button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <motion.button layoutId="ob2-cta" layout="position" transition={{ type: "spring", stiffness: 380, damping: 36, mass: 0.9 }} type="button" onClick={start} disabled={busy} autoFocus className="glass-tint ob2-cta">Connect Canvas <ArrowRight className="size-4" /></motion.button>
          <p className="ob2-hint"><Lock className="mt-0.5 size-3.5 shrink-0" />Opens your Canvas in a new tab. Docket never sees your password.</p>
        </>
      ))}

      {mode === "install" && (
        <ol className="ob2-steps">
          <li className="ob2-steprow ob2-rise">
            <span className="ob2-num">1</span>
            <div className="min-w-0 flex-1">
              <p>Add Docket for Canvas to Chrome</p>
              <small>Free, and it only runs on Canvas and Docket.</small>
              <a href={CHROME_EXTENSION_URL} target="_blank" rel="noopener noreferrer" data-track="extension_install_clicked" data-track-placement="onboarding" onClick={() => setInstalling(true)} className="glass-tint mt-2.5 inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold text-accent-foreground">
                Add to Chrome <ExternalLink className="size-3.5" />
              </a>
            </div>
          </li>
          <li className="ob2-steprow ob2-rise" style={{ animationDelay: "60ms" }}>
            <span className="ob2-num">{installing ? <Loader2 className="size-3.5 animate-spin" /> : 2}</span>
            <div className="min-w-0"><p>{installing ? "Waiting for the extension…" : "Come back here"}</p><small>{installing ? "Come back to this tab once it's added. Docket notices and opens Canvas for you." : "Docket notices the extension and opens your Canvas. No reload."}</small></div>
          </li>
        </ol>
      )}

      {mode === "old" && (
        <div className="ob2-wait glass ob2-rise">
          <span className="ob2-pulse"><Check className="size-4" weight="bold" /></span>
          <div className="min-w-0"><b>Your Docket extension needs an update</b><small>Chrome updates it by itself within a day. Until then, an access key works and brings in the same things.</small>
            <button type="button" onClick={() => setMode("manual")} className="glass-control mt-2.5 inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-semibold text-foreground">Use an access key</button>
          </div>
        </div>
      )}

      {mode === "manual" && <TokenGuide host={host} busy={busy} onToken={onToken} onFeed={onFeed} />}

      {err && (
        <div role="alert" className="ob2-error">
          <p className="text-[14px] font-semibold text-foreground">{err.title}</p>
          <p className="mt-0.5 text-[13.5px] leading-relaxed text-foreground-muted">{err.body}</p>
          {mode === "ext" && <button type="button" onClick={start} className="glass-control mt-2.5 inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-semibold text-foreground">Try again</button>}
        </div>
      )}
      {mode !== "check" && ways}
    </div>
  );
}

/** The backup: make a key by hand in Canvas settings and paste it. A pasted
 * key connects by itself. */
function TokenGuide({ host, busy, onToken, onFeed }: { host: string; busy: boolean; onToken: (t: string) => void; onFeed: (url: string, host: string) => void }) {
  const id = useId();
  const [value, setValue] = useState("");
  const [opened, setOpened] = useState(false);
  const kind: PasteKind = classifyPaste(value);
  const hint = kind.kind === "feed" ? null : pasteHint(kind, host);
  const ready = kind.kind === "token" || kind.kind === "feed";
  const inputRef = useRef<HTMLInputElement>(null);

  const sent = useRef("");
  useEffect(() => {
    if (busy || !ready) return;
    const key = kind.kind === "token" ? kind.token : kind.kind === "feed" ? kind.url : "";
    if (!key || sent.current === key) return;
    const t = setTimeout(() => {
      sent.current = key;
      if (kind.kind === "token") onToken(kind.token);
      else if (kind.kind === "feed") onFeed(kind.url, kind.host);
    }, 450);
    return () => clearTimeout(t);
  }, [kind, ready, busy, onToken, onFeed]);
  useEffect(() => { if (!busy) sent.current = ""; }, [busy]);

  // Back from Canvas with the key copied: fill it in if the browser allows.
  useEffect(() => {
    const back = async () => {
      if (document.visibilityState !== "visible" || value) return;
      try {
        const perm = await navigator.permissions?.query({ name: "clipboard-read" as PermissionName });
        if (perm?.state !== "granted") return;
        const text = (await navigator.clipboard.readText()).trim();
        if (classifyPaste(text).kind === "token") setValue(text);
      } catch { /* they paste it instead */ }
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [value]);

  async function paste() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) setValue(text); else inputRef.current?.focus();
    } catch { inputRef.current?.focus(); }
  }

  return (
    <div className="flex min-h-0 flex-col">
      <div className="ob2-phone-visual" data-optional=""><TokenDemo host={host} compact /></div>
      <ol className="ob2-steps">
        <li className="ob2-steprow ob2-rise">
          <span className="ob2-num" data-done={opened ? "" : undefined}>{opened ? <Check className="size-3.5" weight="bold" /> : 1}</span>
          <div className="min-w-0 flex-1">
            <p>Open your Canvas settings</p>
            <a href={tokenSettingsUrl(host)} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)} className="glass-control mt-2 inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-foreground">
              Open Settings <ExternalLink className="size-3.5" />
            </a>
          </div>
        </li>
        <li className="ob2-steprow ob2-rise" style={{ animationDelay: "60ms" }}>
          <span className="ob2-num">2</span>
          <div className="min-w-0"><p>Click <b className="font-semibold">+ New Access Token</b></p><small>Under Approved Integrations. Type Docket as the purpose, then Generate Token.</small></div>
        </li>
        <li className="ob2-steprow ob2-rise" style={{ animationDelay: "120ms" }}>
          <span className="ob2-num">3</span>
          <div className="min-w-0 flex-1">
            <label htmlFor={id} className="block text-[15px] text-foreground">Copy the token and paste it here</label>
            <div className="ob2-field mt-2" data-state={ready ? "ok" : hint ? "warn" : undefined}>
              <input ref={inputRef} id={id} value={value} onChange={(e) => setValue(e.target.value)} disabled={busy} autoComplete="off" autoCapitalize="none" spellCheck={false}
                placeholder="1234~…" aria-describedby={`${id}-hint`} />
              {ready ? <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--success,#22a35a)] text-white"><Check className="size-4" weight="bold" /></span>
                : <button type="button" onClick={paste} className="glass-control inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground"><ClipboardPaste className="size-4" /> Paste</button>}
            </div>
            <p id={`${id}-hint`} className="ob2-hint" data-tone={hint ? "warn" : undefined} aria-live="polite">
              {busy ? <><span className="ob2-spin" /> Connecting…</> : hint ?? (ready ? "Got it. Connecting…" : <><Lock className="mt-0.5 size-3.5 shrink-0" />Encrypted on Docket&apos;s server, never shown again.</>)}
            </p>
          </div>
        </li>
      </ol>
    </div>
  );
}
