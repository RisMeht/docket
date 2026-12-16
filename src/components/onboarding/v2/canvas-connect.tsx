"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import useSWR from "swr";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Bookmark, Check, ClipboardPaste, Copy, ExternalLink, Loader2, Lock } from "@/components/icons";
import { classifyPaste, pasteHint, type PasteKind } from "@/lib/canvas/feed-link";
import { connectErrorText, connectWithExtension, isInstructureHost, pingExtension, tokenSettingsUrl, watchForExtension, type ConnectErrorReason, type ExtensionInfo } from "@/lib/canvas/extension-connect";
import { bookmarkletHref } from "@/lib/canvas/bookmarklet";
import { funnel } from "@/lib/funnel-client";
import { BOOKMARK_ACK, BOOKMARK_RUN_MS, BOOKMARK_WAIT_MS, CONNECT_CHANNEL, EXTENSION_BRIDGE_MS, bookmarkStyle, deviceFrom, firstWay, giveUpAfter, readBookmarkMessage, wayNumber, type Device, type Way } from "@/lib/canvas/connect-ladder";
import { CHROME_EXTENSION_URL } from "@/lib/seo";
import { canvasHost } from "@/lib/canvas/host";
import { track } from "@/lib/marketing-analytics";
import { FeedConnect } from "@/components/onboarding/v2/feed-connect";
import { BookmarkDemo, TokenDemo } from "@/components/onboarding/v2/connect-demos";

/*
 * Connect: three ways, tried in order so no student gets stuck.
 *
 *   1. Extension. "Connect Canvas" opens the student's Canvas, a small Docket
 *      card there asks, and on Allow the extension makes a Canvas key and
 *      hands it to Docket itself.
 *   2. Bookmark. Where extensions are blocked (or don't exist: Safari,
 *      Firefox, iPad), the "Connect Docket" bookmark does the same on Canvas.
 *   3. Access key. Made by hand in Canvas settings and pasted here.
 *
 * Each way hands over to the next by itself when it can tell it isn't
 * working (lib/canvas/connect-ladder.ts has the rules). The Calendar Feed
 * (due dates only: no grades, missing or done) stays the hidden last resort.
 */

export type ConnectMode = "check" | "ext" | "install" | "old" | "blocked" | "bookmark" | "manual" | "feed";
/** Why the extension isn't the way: shapes the words on the card. */
export type BlockedReason = "school" | "browser" | "host" | "chromebook" | "install" | "bridge";
/** Why the access key came up after the bookmark. */
type ManualReason = "timeout" | "error" | "button" | null;
export type Deferred = { promise: Promise<Response>; resolve: (r: Response) => void };
export type TokenOpts = { via?: "token" | "bookmark"; expiresOn?: string | null; /** The Canvas the bookmark answered from (a school's own address can forward to another). */ host?: string };

const noSubscribe = () => () => {};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const BLOCKS_KEY = "docket-school-blocks-extensions";
const readBlocks = () => { try { return localStorage.getItem(BLOCKS_KEY) === "1"; } catch { return false; } };
const serverDevice: Device = { phone: false, tablet: false, chromium: true, chromebook: false, safari: false };
let cachedDevice: Device | null = null;
const readDevice = () => (cachedDevice ??= deviceFrom(navigator.userAgent, navigator.maxTouchPoints || 0));
// The way a student was on, per school, so coming back from a failed connect
// (Building gives up and returns here) lands on the same way.
const lastWay = new Map<string, ConnectMode>();

export const BLOCKED_COPY: Record<BlockedReason, { title: string; line: string }> = {
  school: { title: "Extensions blocked? No problem.", line: "Lots of schools block extensions. There's another way that takes 30 seconds." },
  chromebook: { title: "Extensions blocked? No problem.", line: "Lots of schools block extensions. There's another way that takes 30 seconds." },
  install: { title: "Extensions blocked? No problem.", line: "Lots of schools block extensions. There's another way that takes 30 seconds." },
  bridge: { title: "Extensions blocked? No problem.", line: "Lots of schools block extensions. There's another way that takes 30 seconds." },
  browser: { title: "No extension? No problem.", line: "Docket's extension is for Chrome, Edge and Brave. There's another way that takes 30 seconds." },
  host: { title: "No extension? No problem.", line: "The extension works on instructure.com Canvas addresses. There's another way that takes 30 seconds." },
};

export function CanvasConnect({ host, busy, error, pageTitle, autoStart, renew, onMode, onExtensionAllowed, onToken, onBookmarkSaved, onFeed }: {
  host: string;
  busy: boolean;
  error: string | null;
  /** The page shows the blocked card's title and line itself. */
  pageTitle?: boolean;
  /** Start the extension by itself once it's found (the student already
   * pressed Reconnect): no second click. */
  autoStart?: boolean;
  /** A fresh key for a school already connected: the extension (1.2+) makes
   * it without the Allow card. */
  renew?: boolean;
  onMode: (m: ConnectMode, reason?: BlockedReason) => void;
  /** The student chose Allow in Canvas: the page moves to Building and waits
   * on this. `cancel` stops the connect (Building gave up on it). */
  onExtensionAllowed: (result: Promise<Response>, cancel: () => void) => void;
  /** A key to save: pasted, or handed over by the bookmark. */
  onToken: (token: string, opts?: TokenOpts) => void;
  /** The bookmark's key was already saved by another Docket tab
   * (/canvas-connect): carry on into Building. */
  onBookmarkSaved: () => void;
  onFeed: (url: string, host: string) => void;
}) {
  const device = useSyncExternalStore(noSubscribe, readDevice, () => serverDevice);
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const extensionAvailable = device.chromium && isInstructureHost(host);
  const style = bookmarkStyle(device);
  const [mode, setModeState] = useState<ConnectMode>("check");
  const [blocked, setBlocked] = useState<BlockedReason>("school");
  const [manualWhy, setManualWhy] = useState<ManualReason>(null);
  const [oldExtension, setOldExtension] = useState(false);
  const setMode = useCallback((raw: ConnectMode, reason?: BlockedReason) => {
    // An out-of-date extension can't do one-click: go straight to the next
    // way (bookmark, or the key on a device without bookmarks) with a note.
    let m = raw;
    if (raw === "old") { setOldExtension(true); funnel("ext_outdated"); m = bookmarkStyle(readDevice()) === "none" ? "manual" : "bookmark"; }
    if (m === "ext") funnel("ext_detected");
    else if (m === "bookmark" || m === "blocked") funnel("bookmark_shown");
    else if (m === "manual") funnel("token_shown");
    if (reason) setBlocked(reason);
    if (m === "bookmark" || m === "manual" || m === "feed") lastWay.set(host, m); else if (m !== "blocked") lastWay.delete(host);
    setModeState(m);
    onMode(m, reason);
  }, [onMode, host]);
  const [ext, setExt] = useState<{ kind: "idle" } | { kind: "waiting"; stage?: "signin" | "ask" } | { kind: "error"; reason: ConnectErrorReason; message?: string }>({ kind: "idle" });
  const [installing, setInstalling] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  // Set once Allow hands the connect to Building. This panel unmounts then,
  // and must not cancel it: that used to close Canvas before the key was
  // sent, leaving Building waiting forever.
  const handedOff = useRef(false);

  // Which way first.
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const go = (way: Way, reason?: BlockedReason) => {
      if (!live) return;
      if (way === "extension") return;
      // Phones skip straight to the access key; a student who already said
      // their school blocks extensions skips the card.
      if (way === "manual") setMode("manual");
      else if (readBlocks()) setMode("bookmark");
      else setMode("blocked", reason);
    };
    const back = lastWay.get(host);
    if (back) {
      const t = setTimeout(() => { if (live) setMode(back); }, 0);
      return () => { live = false; clearTimeout(t); };
    }
    if (!extensionAvailable || readBlocks()) {
      const t = setTimeout(() => go(firstWay({ device, extensionHost: isInstructureHost(host), extension: "unknown", schoolBlocks: readBlocks() }), readBlocks() ? "school" : device.chromium ? "host" : "browser"), 0);
      return () => { live = false; clearTimeout(t); };
    }
    void pingExtension(window).then((info) => {
      if (!live) return;
      const way = firstWay({ device, extensionHost: true, extension: !info ? "missing" : info.canConnect ? "found" : "old" });
      if (way !== "extension") { go(way, "chromebook"); return; }
      setMode(!info ? "install" : info.canConnect ? "ext" : "old");
    });
    return () => { live = false; };
  }, [ready, device, host, extensionAvailable, setMode]);

  const toBookmark = useCallback(() => {
    cancel.current?.();
    setExt({ kind: "idle" });
    setMode(style === "none" ? "manual" : "bookmark");
  }, [setMode, style]);
  const toManual = useCallback((why: ManualReason) => { setManualWhy(why); setMode("manual"); }, [setMode]);
  // The student says their school blocks extensions: believe them and go
  // straight to the bookmark (the "No problem" card is for when Docket had
  // to work it out itself).
  const schoolBlocks = useCallback(() => {
    try { localStorage.setItem(BLOCKS_KEY, "1"); } catch { /* fine */ }
    cancel.current?.();
    setExt({ kind: "idle" });
    setBlocked("school");
    setMode(style === "none" ? "manual" : "bookmark");
  }, [setMode, style]);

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
        funnel("allow_clicked");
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
        // The extension bridge never answered: it's blocked or broken here.
        else if (e.reason === "extension") setMode("blocked", "bridge");
        else setExt({ kind: "error", reason: e.reason, message: e.message });
        if (e.reason === "unsupported-host") toBookmark();
      }
    }, { renew });
    cancel.current = stop;
  }, [host, renew, onExtensionAllowed, setMode, toBookmark]);
  useEffect(() => () => { if (!handedOff.current) cancel.current?.(); }, []);

  // Reconnect: the extension is here, so go straight to Canvas. Once only;
  // after that the student is in charge (Try again, Cancel).
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoStart || autoStarted.current || mode !== "ext" || busy) return;
    autoStarted.current = true;
    const t = setTimeout(start, 0);
    return () => clearTimeout(t);
  }, [autoStart, mode, busy, start]);

  // A school with Docket's Canvas sign-in set up gets that as one more way.
  const { data: oauth } = useSWR<{ baseUrl: string | null }>("/api/canvas/oauth-config", (u: string) => fetch(u).then((r) => r.json()), { revalidateOnFocus: false });
  const oauthHere = !!oauth?.baseUrl && canvasHost(oauth.baseUrl) === host;

  // Installing: notice the extension the moment it arrives, then carry on.
  // Back on this tab after the install step with no extension within the
  // bridge timeout: the Web Store or the extension is blocked here.
  // The clock starts at the Add to Chrome click; once it's run out and the
  // student is looking at this tab, one last check, then the card. (Chrome
  // shows "Blocked by your administrator" on the Web Store tab, and an
  // incognito window never runs the extension at all.) Still watched on
  // the card, so a slow install carries on by itself.
  const watching = mode === "install" || (mode === "blocked" && blocked === "install");
  useEffect(() => {
    if (!watching) return;
    let live = true;
    let due = false;
    const giveUp = () => { void pingExtension(window, 1200).then((info) => { if (live && !info && mode === "install") setMode("blocked", "install"); }); };
    const wait = giveUpAfter(EXTENSION_BRIDGE_MS, () => { due = true; if (document.visibilityState === "visible") giveUp(); });
    if (installing) wait.start();
    const back = () => { if (due && document.visibilityState === "visible") giveUp(); };
    document.addEventListener("visibilitychange", back);
    const stopWatch = watchForExtension(window, (info: ExtensionInfo) => {
      live = false;
      wait.stop();
      if (!info.canConnect) { setMode("old"); return; }
      setMode("ext");
      if (installing) start();
    });
    return () => { live = false; stopWatch(); wait.stop(); document.removeEventListener("visibilitychange", back); };
  }, [watching, mode, installing, start, setMode]);

  const recheck = useCallback(() => {
    try { localStorage.removeItem(BLOCKS_KEY); } catch { /* fine */ }
    setMode("check");
    void pingExtension(window).then((i) => setMode(!i ? "install" : i.canConnect ? "ext" : "old"));
  }, [setMode]);

  // The bookmark answers here: a key straight from the Canvas tab this page
  // opened, or word from /canvas-connect that it saved one. Listened for on
  // every way, so a late bookmark still connects after the key step shows.
  const [bookmarkNote, setBookmarkNote] = useState<string | null>(null);
  const [bookmarkRan, setBookmarkRan] = useState(false);
  const live = useRef({ onToken, onBookmarkSaved, busy, mode });
  useEffect(() => { live.current = { onToken, onBookmarkSaved, busy, mode }; });
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const got = readBookmarkMessage(event, host);
      if (!got) return;
      if (got.kind === "ran") { funnel("bookmark_ran"); setBookmarkRan(true); return; }
      if (got.kind === "token") {
        // Tell the bookmark the key arrived, so it doesn't post it again.
        try { (event.source as Window | null)?.postMessage({ source: BOOKMARK_ACK }, event.origin); } catch { /* it falls back to the form */ }
        if (!live.current.busy) live.current.onToken(got.token, { via: "bookmark", expiresOn: got.expires, host: got.host });
      } else if (got.kind === "error") {
        if (got.reason === "signin") setBookmarkNote("Log in to Canvas, then click Connect Docket in your bookmarks bar again.");
        else if (got.reason === "declined") setBookmarkNote("You chose Not now. Click Connect Docket on Canvas again when you're ready.");
        else if (live.current.mode === "bookmark") { setBookmarkNote(null); toManual("error"); }
      }
    };
    window.addEventListener("message", receive);
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(CONNECT_CHANNEL);
      channel.onmessage = (e) => {
        if (e.data?.type !== "connected" || live.current.busy) return;
        channel?.postMessage({ type: "waiting" });
        live.current.onBookmarkSaved();
      };
    } catch { /* no BroadcastChannel: the Canvas tab goes to Today instead */ }
    return () => { window.removeEventListener("message", receive); channel?.close(); };
  }, [host, toManual]);

  const wayHint = (way: Way) => {
    const { n, of } = wayNumber(way, device, extensionAvailable);
    return of > 1 ? <span className="ob2-way">Way {n} of {of}</span> : null;
  };

  if (mode === "feed") return <FeedConnect host={host} busy={busy} error={error} onFeed={onFeed} onToken={(t) => onToken(t)} onOtherWays={() => setMode("manual")} />;

  const err = error ? { title: "Canvas didn't connect", body: error } : ext.kind === "error" ? connectErrorText(ext) : null;
  const onExtensionStep = mode === "ext" || mode === "install" || mode === "old";

  return (
    <div className="ob2-connect-main">
      {mode === "check" && <p className="ob2-hint"><span className="ob2-spin" /> Getting things ready…</p>}

      {onExtensionStep && wayHint("extension")}

      {mode === "ext" && (ext.kind === "waiting" ? (
        <div className="ob2-wait glass ob2-rise" role="status">
          <span className="ob2-pulse"><ExternalLink className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <b>{ext.stage === "signin" ? "Waiting for you to log in to Canvas…" : ext.stage === "ask" ? "Choose Allow in Canvas…" : renew ? "Reconnecting through Canvas…" : "Opening your Canvas…"}</b>
            <small>{ext.stage === "signin" ? "Log in like normal in the Canvas tab. Docket asks to connect right after, then brings you back here." : ext.stage === "ask" ? "Choose Allow on the Docket card. The tab closes and this page carries on by itself." : renew ? "The extension is making a fresh connection. If Canvas shows a Docket card, choose Allow. This page carries on by itself." : "Log in if Canvas asks, then choose Allow on the Docket card. This page carries on by itself."}</small>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" onClick={start} className="glass-control inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-semibold text-foreground">Open Canvas again</button>
              <button type="button" onClick={() => { cancel.current?.(); setExt({ kind: "idle" }); }} className="ob2-link">Cancel</button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <motion.button layoutId="ob2-cta" layout="position" transition={{ type: "spring", stiffness: 380, damping: 36, mass: 0.9 }} type="button" onClick={start} disabled={busy} autoFocus className="glass-tint ob2-cta">{renew ? "Reconnect Canvas" : "Connect Canvas"} <ArrowRight className="size-4" /></motion.button>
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
              <a href={CHROME_EXTENSION_URL} target="_blank" rel="noopener noreferrer" data-track="extension_install_clicked" data-track-placement="onboarding" onClick={() => { setInstalling(true); funnel("ext_install_clicked"); }} className="glass-tint mt-2.5 inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold text-accent-foreground">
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

      {mode === "install" && (
        <div className="ob2-alt glass" data-attention={installing ? "" : undefined}>
          <span className="ob2-alt-icon" aria-hidden><Bookmark className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <b>{installing ? "Chrome says it's blocked?" : "School blocks extensions?"}</b>
            <span>{installing ? "That's your school, not you. Use the bookmark instead: 30 seconds, same everything." : "No problem. Use the bookmark instead: 30 seconds, same everything."}</span>
          </div>
          <button type="button" onClick={schoolBlocks} className="glass-control ob2-alt-btn">Use the bookmark <ArrowRight className="size-3.5" /></button>
        </div>
      )}

      {mode === "old" && (
        <div className="ob2-wait glass ob2-rise">
          <span className="ob2-pulse"><Check className="size-4" weight="bold" /></span>
          <div className="min-w-0"><b>Your Docket extension needs an update</b><small>Chrome updates it by itself within a day. Until then, the bookmark works and brings in the same things.</small>
            <button type="button" onClick={toBookmark} className="glass-control mt-2.5 inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-semibold text-foreground">Use the bookmark</button>
          </div>
        </div>
      )}

      {mode === "blocked" && (
        <div className="ob2-blocked glass" role="status">
          {!pageTitle && <><h3>{BLOCKED_COPY[blocked].title}</h3><p>{BLOCKED_COPY[blocked].line}</p></>}
          {pageTitle && <p>Drag a button to your bookmarks bar, open Canvas, click it. Same Allow card, same everything.</p>}
          <button type="button" onClick={toBookmark} autoFocus className="glass-tint ob2-cta">{style === "none" ? "Use an access key instead" : "Use the bookmark instead"} <ArrowRight className="size-4" /></button>
          {extensionAvailable && <button type="button" onClick={recheck} className="ob2-link -ml-2 self-start">Try the extension anyway</button>}
        </div>
      )}

      {oldExtension && (mode === "bookmark" || mode === "manual") && (
        <div className="ob2-kind" role="status">
          <b>Your Docket extension is out of date</b>
          <span>It can&apos;t do one-click yet, so use this way now. Chrome updates the extension by itself within a day.</span>
        </div>
      )}

      {mode === "bookmark" && (
        <BookmarkWay host={host} copy={style === "copy"} note={bookmarkNote} ran={bookmarkRan} hint={wayHint("bookmark")}
          onGiveUp={(why) => { if (why === "timeout") funnel("bookmark_timeout", bookmarkRan ? "no_allow" : "never_ran"); setBookmarkNote(null); toManual(why); }}
          onBack={extensionAvailable ? recheck : undefined} />
      )}

      {mode === "manual" && (
        <>
          {wayHint("manual")}
          {manualWhy ? (
            <div className="ob2-kind" role="status">
              <b>{manualWhy === "button" ? "No problem. This way takes about a minute." : manualWhy === "timeout" && !bookmarkRan ? "The bookmark didn't run. This way always works." : "Your school blocks that too. This way always works."}</b>
              <span>{manualWhy === "timeout" && !bookmarkRan ? "School Chromebooks often block bookmarks. Make a Canvas key and paste it here: about a minute, and it brings in everything." : "Make a Canvas key yourself and paste it here. It brings in everything the other ways do."}</span>
            </div>
          ) : device.chromebook && (
            <div className="ob2-kind" role="status">
              <b>On a school Chromebook, this way always works</b>
              <span>Make a Canvas key and paste it here: about a minute. Docket brings in your classes right after.</span>
            </div>
          )}
          <TokenGuide host={host} busy={busy} onToken={(t) => onToken(t, { via: "token" })} onFeed={onFeed} />
        </>
      )}

      {err && (
        <div role="alert" className="ob2-error">
          <p className="text-[14px] font-semibold text-foreground">{err.title}</p>
          <p className="mt-0.5 text-[13.5px] leading-relaxed text-foreground-muted">{err.body}</p>
          {mode === "ext" && <button type="button" onClick={start} className="glass-control mt-2.5 inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-semibold text-foreground">Try again</button>}
        </div>
      )}

      {(mode === "ext" || mode === "old") && (
        <div className="ob2-ways">
          <button type="button" onClick={schoolBlocks} className="ob2-link -ml-2 font-semibold text-foreground">My school blocks extensions <ArrowRight className="size-3.5" /></button>
        </div>
      )}
      {mode === "manual" && (
        <div className="ob2-ways">
          {style !== "none" && <button type="button" onClick={() => setMode("bookmark")} className="ob2-link -ml-2"><ArrowLeft className="size-3.5" /> Try the bookmark</button>}
          <button type="button" onClick={() => setMode("feed")} className="ob2-link">Only need due dates? Calendar Feed</button>
          {oauthHere && <a href={`/api/auth/canvas/oauth?mode=connect&returnTo=${typeof window !== "undefined" && window.location.pathname === "/settings" ? "settings" : "today"}`} className="ob2-link">Sign in with your school instead</a>}
        </div>
      )}
    </div>
  );
}

/**
 * Way 2: the "Connect Docket" bookmark. Drag it to the bookmarks bar (or,
 * on an iPad, save it by hand from a copied link), open Canvas, click it.
 * It answers this tab by itself; with no answer a minute after heading to
 * Canvas, the access key takes over.
 */
function BookmarkWay({ host, copy, note, ran, hint, onGiveUp, onBack }: {
  host: string;
  copy: boolean;
  note: string | null;
  /** The bookmark said it started on Canvas. */
  ran: boolean;
  hint: ReactNode;
  onGiveUp: (why: "timeout" | "button") => void;
  onBack?: () => void;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  const [added, setAdded] = useState(false);
  const [opened, setOpened] = useState(false);
  const mac = useSyncExternalStore(noSubscribe, () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent), () => true);
  const give = useRef(onGiveUp);
  useEffect(() => { give.current = onGiveUp; });

  // React refuses javascript: links in JSX, so the href is set directly.
  useEffect(() => { link.current?.setAttribute("href", bookmarkletHref(window.location.origin)); }, []);

  // From the moment the student heads to Canvas (Open Canvas, or leaving
  // this tab): the bookmark says it's running within seconds of a click.
  // No word in 20 seconds means it can't run here (school Chromebooks
  // often block bookmarks), so the key takes over; once it's running it
  // gets a minute for the Allow. The switch happens when the student is
  // looking at this tab, so nothing moves while they're in Canvas.
  useEffect(() => {
    let due = false;
    const fire = () => { if (document.visibilityState === "visible") give.current("timeout"); else due = true; };
    const wait = giveUpAfter(ran ? BOOKMARK_WAIT_MS : BOOKMARK_RUN_MS, fire);
    const seen = () => {
      if (document.visibilityState === "hidden") wait.start();
      else if (due) give.current("timeout");
    };
    document.addEventListener("visibilitychange", seen);
    if (opened || ran) wait.start();
    return () => { wait.stop(); document.removeEventListener("visibilitychange", seen); };
  }, [opened, ran]);

  function openCanvas() {
    window.open(`https://${host}/`, "docket-canvas");
    setOpened(true);
    track("canvas_connect_started", { method: "bookmark" });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(bookmarkletHref(window.location.origin));
      setAdded(true);
      toast("Link copied");
    } catch { toast("Couldn't copy. Use an access key instead."); }
  }

  const school = host.replace(/\.instructure\.com$/, "");

  return (
    <div className="flex min-h-0 flex-col gap-3">
      {hint}
      <div className="ob2-phone-visual" data-optional=""><BookmarkDemo host={host} compact /></div>
      <ol className="ob2-steps">
        <li className="ob2-steprow ob2-rise">
          <span className="ob2-num" data-done={added ? "" : undefined}>{added ? <Check className="size-3.5" weight="bold" /> : 1}</span>
          {copy ? (
            <div className="min-w-0 flex-1">
              <p>Save the bookmark</p>
              <small>Copy the link, bookmark this page (Share, then Add Bookmark), then edit that bookmark and paste the link as its address.</small>
              <button type="button" onClick={copyLink} className="glass-control mt-2 inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-foreground"><Copy className="size-3.5" /> Copy the link</button>
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <p>Drag this up to your bookmarks bar</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <a ref={link} draggable aria-label="Connect Docket" aria-describedby="ob2-bar-hint" className="ob2-bm"
                  onDragEnd={(e) => { if (e.dataTransfer.dropEffect !== "none") setAdded(true); }}
                  onClick={(e) => { e.preventDefault(); toast("Drag it up to your bookmarks bar instead."); }}>
                  {/* The bookmark takes the link's text as its name; the emoji
                      is the only icon a bookmarklet can carry. */}
                  <span aria-hidden>☑️</span>Connect Docket
                </a>
                {!added && <button type="button" onClick={() => setAdded(true)} className="ob2-link">I&apos;ve added it</button>}
              </div>
              <small id="ob2-bar-hint" className="mt-1.5">No bookmarks bar? Press <kbd className="ob2-kbd">{mac ? "⌘" : "Ctrl"}</kbd> <kbd className="ob2-kbd">Shift</kbd> <kbd className="ob2-kbd">B</kbd></small>
            </div>
          )}
        </li>
        <li className="ob2-steprow ob2-rise" style={{ animationDelay: "60ms" }}>
          <span className="ob2-num" data-done={opened ? "" : undefined}>{opened ? <Check className="size-3.5" weight="bold" /> : 2}</span>
          <div className="min-w-0 flex-1">
            <p>Open your Canvas</p>
            <button type="button" onClick={openCanvas} className={`${added && !opened ? "glass-tint text-accent-foreground" : "glass-control text-foreground"} mt-2 inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold`}>Open {school} Canvas <ExternalLink className="size-3.5" /></button>
          </div>
        </li>
        <li className="ob2-steprow ob2-rise" style={{ animationDelay: "120ms" }}>
          <span className="ob2-num">{opened ? <Loader2 className="size-3.5 animate-spin" /> : 3}</span>
          <div className="min-w-0 flex-1">
            <p>Click <b className="font-semibold">Connect Docket</b> on Canvas, then Allow</p>
            <small role="status" aria-live="polite">{note ?? (ran ? "Choose Allow on the Docket card in Canvas. This page carries on by itself." : opened ? "Waiting for Canvas. This page carries on by itself." : "Logged out of Canvas? Log in first, then click it.")}</small>
          </div>
        </li>
      </ol>
      <div className="ob2-ways">
        {onBack && <button type="button" onClick={onBack} className="ob2-link -ml-2"><ArrowLeft className="size-3.5" /> Back to the extension</button>}
        <button type="button" onClick={() => onGiveUp("button")} className="ob2-link">Bookmark didn&apos;t work <ArrowRight className="size-3.5" /></button>
      </div>
    </div>
  );
}

/** A date about four months out, as a suggestion for the key's expiry
 * (schools may cap it lower; Canvas says so if they do). */
function suggestedExpiry(now = new Date()) {
  const d = new Date(now.getTime() + 120 * 86_400_000);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/** Way 3: make a key by hand in Canvas settings and paste it. A pasted key
 * is checked with Canvas right away, then connects by itself. */
const KEY_CHECK_TIMEOUT_MS = 20_000;
const CONTACT_HREF = "mailto:hello@docketplanner.me?subject=Connecting%20Canvas";

function TokenGuide({ host, busy, onToken, onFeed }: { host: string; busy: boolean; onToken: (t: string) => void; onFeed: (url: string, host: string) => void }) {
  const id = useId();
  const [value, setValue] = useState("");
  const [opened, setOpened] = useState(false);
  const [check, setCheck] = useState<{ token: string; state: "checking" | "ok" | "bad"; text?: string; retry?: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const kind: PasteKind = classifyPaste(value);
  const hint = kind.kind === "feed" ? null : pasteHint(kind, host);
  const ready = kind.kind === "token" || kind.kind === "feed";
  const inputRef = useRef<HTMLInputElement>(null);
  const expiry = useSyncExternalStore(noSubscribe, () => suggestedExpiry(), () => "");

  // What to send, as plain strings: `kind` is a new object every render, and
  // with it in the effect's list the "Checking…" re-render cancelled its
  // own check, so a good key was never saved and the spinner never stopped
  // (3.8.2 to 3.23.2, the Providence reports).
  const key = kind.kind === "token" ? kind.token : kind.kind === "feed" ? kind.url : "";
  const feedHost = kind.kind === "feed" ? kind.host : "";
  const handlers = useRef({ onToken, onFeed });
  useEffect(() => { handlers.current = { onToken, onFeed }; });

  const sent = useRef("");
  useEffect(() => {
    if (busy || !key || sent.current === key) return;
    let live = true;
    let timedOut = false;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      sent.current = key;
      if (feedHost) { handlers.current.onFeed(key, feedHost); return; }
      // Check it with Canvas first, so a wrong key is caught right here.
      setCheck({ token: key, state: "checking" });
      funnel("token_pasted");
      const slow = setTimeout(() => { timedOut = true; ctrl.abort(); }, KEY_CHECK_TIMEOUT_MS);
      try {
        const res = await fetch("/api/canvas/token-check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ baseUrl: host, token: key }), signal: ctrl.signal });
        const data = (await res.json().catch(() => ({}))) as { name?: string; error?: string; code?: string };
        if (!live) return;
        if (!res.ok) {
          // Most refused keys were made on a different Canvas (a district has
          // more than one) or were cut short when copied: say so plainly.
          const refused = data.code ? data.code === "refused" : res.status === 401 || res.status === 422;
          funnel("connect_error", refused ? "key_refused" : "key_check_failed");
          setCheck({ token: key, state: "bad", retry: !refused, text: refused ? `Canvas said no to that key. Make sure you made it on ${host} (the Canvas you log in to), copy the whole key, and paste it again.` : data.error ?? "Canvas didn't answer. Try again." });
          sent.current = "";
          return;
        }
        funnel("token_checked");
        setCheck({ token: key, state: "ok", text: data.name ? `Works. Hi, ${data.name.split(" ")[0]}!` : "Works." });
      } catch {
        if (!live) return;
        if (timedOut) {
          funnel("connect_error", "key_check_timeout");
          setCheck({ token: key, state: "bad", retry: true, text: "Canvas is taking too long to answer." });
          sent.current = "";
          return;
        }
        // Offline for a moment: saving checks the key again anyway.
        setCheck({ token: key, state: "ok" });
      } finally {
        clearTimeout(slow);
      }
      handlers.current.onToken(key);
    }, 350);
    return () => { live = false; clearTimeout(t); ctrl.abort(); };
  }, [key, feedHost, busy, host, attempt]);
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

  const current = check && kind.kind === "token" && check.token === kind.token ? check : null;
  const state = current?.state === "bad" ? "warn" : ready ? "ok" : hint ? "warn" : undefined;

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
          <div className="min-w-0"><p>Click <b className="font-semibold">+ New Access Token</b></p><small>Under Approved Integrations. Purpose: <b className="font-semibold text-foreground">Docket</b>. Expires: {expiry ? <><b className="font-semibold text-foreground">{expiry}</b> (or the latest your school allows)</> : "a few months out"}. Then Generate Token.</small></div>
        </li>
        <li className="ob2-steprow ob2-rise" style={{ animationDelay: "120ms" }}>
          <span className="ob2-num">3</span>
          <div className="min-w-0 flex-1">
            <label htmlFor={id} className="block text-[15px] text-foreground">Copy the token and paste it here</label>
            <div className="ob2-field ob2-big-field mt-2" data-state={state}>
              <input ref={inputRef} id={id} value={value} onChange={(e) => setValue(e.target.value)} disabled={busy} autoComplete="off" autoCapitalize="none" spellCheck={false}
                placeholder="1234~…" aria-describedby={`${id}-hint`} aria-invalid={current?.state === "bad" || undefined} />
              {current?.state === "checking" ? <span className="grid size-9 shrink-0 place-items-center"><Loader2 className="size-4 animate-spin" /></span>
                : ready && current?.state !== "bad" ? <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--success,#22a35a)] text-white"><Check className="size-4" weight="bold" /></span>
                : <button type="button" onClick={paste} className="glass-control inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground"><ClipboardPaste className="size-4" /> Paste</button>}
            </div>
            <p id={`${id}-hint`} className="ob2-hint" data-tone={current?.state === "bad" || hint ? "warn" : undefined} aria-live="polite">
              {current?.state === "checking" ? <><span className="ob2-spin" /> Checking with Canvas…</>
                : current?.state === "bad" ? (current.retry ? current.text : `${current.text} Make sure you copied the whole token.`)
                : busy || current?.state === "ok" ? <><span className="ob2-spin" /> {current?.text ? `${current.text} Connecting…` : "Connecting…"}</>
                : hint ?? (ready ? "Got it. Connecting…" : <><Lock className="mt-0.5 size-3.5 shrink-0" />Encrypted on Docket&apos;s server, never shown again.</>)}
            </p>
            {current?.state === "bad" && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                {current.retry && <button type="button" onClick={() => { setCheck(null); setAttempt((n) => n + 1); }} className="glass-control inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-semibold text-foreground">Try again</button>}
                <a href={CONTACT_HREF} className="ob2-link -ml-2">Still stuck? Email us</a>
              </div>
            )}
          </div>
        </li>
      </ol>
    </div>
  );
}
