"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Check, ExternalLink, Loader2 } from "@/components/icons";
import { bookmarkletHref, isCanvasTokenMessage } from "@/lib/canvas/bookmarklet";
import { nativeApp } from "@/lib/native-app";
import { cn } from "@/lib/utils";

const ADDED_KEY = "docket-connect-bookmark";

const noSubscribe = () => () => {};
function readAdded() {
  try { return localStorage.getItem(ADDED_KEY) === "1"; } catch { return false; }
}

/** Phones and tablets have no bookmarks bar to drag to. The Mac and
 * iPhone apps don't need one: they run the same script themselves. */
export function canUseBookmark() {
  if (typeof window === "undefined") return true;
  if (nativeApp()) return true;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

/**
 * Three moves, no token to copy: drag "Connect Docket" to the bookmarks bar,
 * open Canvas, click the bookmark. The bookmark makes the token on Canvas
 * and posts it back to this tab (see lib/canvas/bookmarklet.ts).
 */
export function QuickConnect(props: {
  host: string;
  onToken: (token: string, host: string, expiresOn: string | null) => void;
  onBlocked: () => void;
}) {
  const native = useSyncExternalStore(noSubscribe, () => !!nativeApp(), () => false);
  return native ? <AppConnect {...props} /> : <BookmarkConnect {...props} />;
}

function BookmarkConnect({ host, onToken, onBlocked }: {
  host: string;
  onToken: (token: string, host: string, expiresOn: string | null) => void;
  onBlocked: () => void;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  const canvasTab = useRef<Window | null>(null);
  const remembered = useSyncExternalStore(noSubscribe, readAdded, () => false);
  const [addedNow, setAdded] = useState(false);
  const added = addedNow || remembered;
  const [opened, setOpened] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [stuck, setStuck] = useState(false);
  const mac = useSyncExternalStore(noSubscribe, () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent), () => true);

  // React refuses javascript: links in JSX, so the href is set directly.
  useEffect(() => {
    link.current?.setAttribute("href", bookmarkletHref(window.location.origin));
  }, []);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (!isCanvasTokenMessage(event.data)) return;
      // Only the school's own Canvas may hand over a token, so a page the
      // Canvas tab later wanders to can't connect a lookalike.
      if (event.origin !== `https://${host}` || event.data.host !== host) return;
      if (event.data.token) onToken(event.data.token, host, event.data.expires ?? null);
      else onBlocked();
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [host, onToken, onBlocked]);

  function markAdded() {
    setAdded(true);
    try { localStorage.setItem(ADDED_KEY, "1"); } catch { /* fine */ }
  }

  function openCanvas() {
    canvasTab.current = window.open(`https://${host}/`, "docket-canvas");
    setOpened(true);
    setStuck(false);
  }

  // Back on this tab a while after opening Canvas with nothing received:
  // say what to check instead of leaving a spinner.
  useEffect(() => {
    if (!opened) return;
    let timer = 0;
    const back = () => {
      if (document.visibilityState !== "visible") return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setStuck(true), 2500);
    };
    document.addEventListener("visibilitychange", back);
    return () => { document.removeEventListener("visibilitychange", back); window.clearTimeout(timer); };
  }, [opened]);

  const step = !added ? 0 : !opened ? 1 : 2;

  return (
    <>
    {dragging && <div aria-hidden className="qc-drop"><span className="qc-drop-arrow">↑</span> Drop it on your bookmarks bar, right above this page</div>}
    <ol className="quick-connect flex flex-col gap-2.5">
      <li className={cn("qc-step", step === 0 && "is-active", added && "is-done")}>
        <StepMark done={added} n={1} />
        <div className="min-w-0 flex-1">
          <p className="qc-title">Drag this button to your bookmarks bar</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <a
              ref={link}
              draggable
              onDragStart={() => setDragging(true)}
              onDragEnd={(e) => { setDragging(false); if (e.dataTransfer.dropEffect !== "none") markAdded(); }}
              onClick={(e) => { e.preventDefault(); toast("Drag it up to your bookmarks bar instead."); }}
              className="qc-bookmark"
              aria-describedby="qc-bar-hint"
              aria-label="Connect Docket"
            >
              {/* The bookmark takes the link's text as its name; the emoji
                  is the only icon a bookmarklet can carry. */}
              <span className="qc-emoji">☑️</span><span className="sr-only">&nbsp;</span>Connect Docket
            </a>
            {!added && <button type="button" onClick={markAdded} className="text-[13px] font-medium text-foreground-muted hover:text-foreground">I&apos;ve added it</button>}
          </div>
          <p id="qc-bar-hint" className="mt-2.5 text-[13px] leading-relaxed text-foreground-muted">No bookmarks bar? Press <kbd className="qc-kbd">{mac ? "⌘" : "Ctrl"}</kbd> <kbd className="qc-kbd">Shift</kbd> <kbd className="qc-kbd">B</kbd> to show it.</p>
        </div>
      </li>
      <li className={cn("qc-step", step === 1 && "is-active", opened && "is-done")}>
        <StepMark done={opened} n={2} />
        <div className="min-w-0 flex-1">
          <p className="qc-title">Open your Canvas</p>
          <button type="button" onClick={openCanvas} className={cn("qc-open mt-3", step === 1 && "is-primary")}>Open {host.replace(/\.instructure\.com$/, "")} Canvas <ExternalLink className="size-4" /></button>
        </div>
      </li>
      <li className={cn("qc-step", step === 2 && "is-active")}>
        <StepMark done={false} n={3} />
        <div className="min-w-0 flex-1">
          <p className="qc-title">Click <span className="qc-chip">☑️ Connect Docket</span> on Canvas</p>
          {opened && stuck ? <div role="status" className="mt-2 rounded-[14px] bg-overlay-hover p-3 text-[14px] leading-relaxed text-foreground-muted">
              <p className="font-medium text-foreground">Nothing yet. On the Canvas tab, click <b>Connect Docket</b> in your bookmarks bar.</p>
              <p className="mt-1">Dragged it before today&apos;s update? Drag the button above again so you have the newest one.</p>
              <button type="button" onClick={openCanvas} className="mt-2 font-semibold text-accent hover:underline">Open Canvas again</button>
            </div>
            : opened ? <p role="status" className="mt-2 flex items-center gap-2 text-[14px] text-foreground-muted"><Loader2 className="size-4 animate-spin" /> Waiting for Canvas. This tab connects by itself.</p>
            : <p className="mt-1.5 text-[14px] text-foreground-muted">Docket makes your Canvas key and comes right back.</p>}
        </div>
      </li>
    </ol>
    </>
  );
}

/**
 * In the Mac and iPhone apps: Canvas opens in an app window, the student
 * signs in, and the app makes the key with the same script the bookmark
 * runs, then hands it back here.
 */
function AppConnect({ host, onToken, onBlocked }: {
  host: string;
  onToken: (token: string, host: string, expiresOn: string | null) => void;
  onBlocked: () => void;
}) {
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    window.__docketNativeCanvas = (params) => {
      // The app only reads a key from the school's own Canvas; check it's
      // the school chosen here too.
      if (params.host !== host) return false;
      if (params.token) onToken(params.token, host, params.expires || null);
      else onBlocked();
      return true;
    };
    return () => { delete window.__docketNativeCanvas; };
  }, [host, onToken, onBlocked]);

  function openCanvas() {
    nativeApp()?.connectCanvas(host);
    setOpened(true);
  }

  return (
    <ol className="quick-connect flex flex-col gap-2.5">
      <li className={cn("qc-step", !opened && "is-active", opened && "is-done")}>
        <StepMark done={opened} n={1} />
        <div className="min-w-0 flex-1">
          <p className="qc-title">Open your Canvas</p>
          <button type="button" onClick={openCanvas} className={cn("qc-open mt-3", !opened && "is-primary")}>Open {host.replace(/\.instructure\.com$/, "")} Canvas</button>
        </div>
      </li>
      <li className={cn("qc-step", opened && "is-active")}>
        <StepMark done={false} n={2} />
        <div className="min-w-0 flex-1">
          <p className="qc-title">Sign in to Canvas</p>
          {opened ? <div role="status" className="mt-2 text-[14px] text-foreground-muted">
              <p className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> Docket connects as soon as you&apos;re in.</p>
              <button type="button" onClick={openCanvas} className="mt-2 font-semibold text-accent hover:underline">Open Canvas again</button>
            </div>
            : <p className="mt-1.5 text-[14px] text-foreground-muted">Docket makes your Canvas key and comes right back. Nothing to copy.</p>}
        </div>
      </li>
    </ol>
  );
}

function StepMark({ done, n }: { done: boolean; n: number }) {
  return <span aria-hidden className={cn("qc-mark", done && "is-done")}>{done ? <Check className="size-3.5" weight="bold" /> : n}</span>;
}
