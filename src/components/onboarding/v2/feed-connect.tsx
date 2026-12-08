"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Check, ClipboardPaste, ExternalLink, Lock } from "@/components/icons";
import { classifyPaste, pasteHint, calendarPageUrl, type PasteKind } from "@/lib/canvas/feed-link";
import { FeedDemo } from "@/components/onboarding/v2/feed-demo";

/**
 * Connect, the easy way: open Canvas Calendar (a deep link), click
 * "Calendar Feed", paste the link here. A complete feed link connects by
 * itself; anything else gets a one-line fix under the box. A pasted token
 * also works (it goes to the token connection).
 */
export function FeedConnect({ host, onFeed, onToken, onOtherWays, busy, error }: {
  host: string;
  onFeed: (url: string, host: string) => void;
  onToken: (token: string) => void;
  onOtherWays: () => void;
  busy: boolean;
  error: string | null;
}) {
  const id = useId();
  const [value, setValue] = useState("");
  const [opened, setOpened] = useState(false);
  const kind: PasteKind = classifyPaste(value);
  const hint = pasteHint(kind, host);
  const ready = kind.kind === "feed" || kind.kind === "token";
  const wrongSchool = kind.kind === "feed" && kind.host !== host;

  // A complete link connects on its own: no button to find.
  const sent = useRef("");
  useEffect(() => {
    if (busy || !ready) return;
    const key = kind.kind === "feed" ? kind.url : kind.token;
    if (sent.current === key) return;
    const t = setTimeout(() => {
      sent.current = key;
      if (kind.kind === "feed") onFeed(kind.url, kind.host);
      else if (kind.kind === "token") onToken(kind.token);
    }, 450);
    return () => clearTimeout(t);
  }, [kind, ready, busy, onFeed, onToken]);
  // After a failed try, editing the link lets it go again.
  useEffect(() => { if (error) sent.current = ""; }, [error]);

  // Back from the Canvas tab with the link copied: if the browser already
  // lets Docket read the clipboard, fill it in.
  useEffect(() => {
    const back = async () => {
      if (document.visibilityState !== "visible" || value) return;
      try {
        const perm = await navigator.permissions?.query({ name: "clipboard-read" as PermissionName });
        if (perm?.state !== "granted") return;
        const text = (await navigator.clipboard.readText()).trim();
        if (classifyPaste(text).kind === "feed") setValue(text);
      } catch { /* they paste it instead */ }
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [value]);

  async function paste() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) setValue(text);
      else inputRef.current?.focus();
    } catch {
      inputRef.current?.focus();
    }
  }
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex min-h-0 flex-col">
      <div className="ob2-phone-visual" data-optional=""><FeedDemo host={host} compact /></div>
      <ol className="ob2-steps">
        <li className="ob2-steprow ob2-rise">
          <span className="ob2-num" data-done={opened ? "" : undefined}>{opened ? <Check className="size-3.5" weight="bold" /> : 1}</span>
          <div className="min-w-0 flex-1">
            <p>Open your Canvas Calendar</p>
            <a href={calendarPageUrl(host)} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)} className="glass-control mt-2 inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-foreground">
              Open Calendar <ExternalLink className="size-3.5" />
            </a>
          </div>
        </li>
        <li className="ob2-steprow ob2-rise" style={{ animationDelay: "60ms" }}>
          <span className="ob2-num">2</span>
          <div className="min-w-0"><p>Click <b className="font-semibold">Calendar Feed</b> and copy the link</p><small>It&apos;s at the bottom right of the Calendar page.</small></div>
        </li>
        <li className="ob2-steprow ob2-rise" style={{ animationDelay: "120ms" }}>
          <span className="ob2-num">3</span>
          <div className="min-w-0 flex-1">
            <label htmlFor={id} className="block text-[15px] text-foreground">Paste it here</label>
            <div className="ob2-field mt-2" data-state={ready && !wrongSchool ? "ok" : hint ? "warn" : undefined}>
              <input ref={inputRef} id={id} value={value} onChange={(e) => setValue(e.target.value)} disabled={busy} autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="url"
                placeholder={`https://${host}/feeds/calendars/…`} aria-describedby={`${id}-hint`}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || !ready || busy) return;
                  e.preventDefault();
                  if (kind.kind === "feed") { sent.current = kind.url; onFeed(kind.url, kind.host); } else if (kind.kind === "token") { sent.current = kind.token; onToken(kind.token); }
                }} />
              {ready ? <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--success,#22a35a)] text-white"><Check className="size-4" weight="bold" /></span>
                : <button type="button" onClick={paste} className="glass-control inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground"><ClipboardPaste className="size-4" /> Paste</button>}
            </div>
            <p id={`${id}-hint`} className="ob2-hint" data-tone={hint ? "warn" : undefined} aria-live="polite">
              {busy ? <><span className="ob2-spin" /> Connecting…</>
                : hint ?? (wrongSchool && kind.kind === "feed" ? `That's from ${kind.host}. Docket will use that school.` : ready ? "Got it. Connecting…" : <><Lock className="mt-0.5 size-3.5 shrink-0" />Read-only. Docket sees due dates, never your password.</>)}
            </p>
          </div>
        </li>
      </ol>
      {error && (
        <div role="alert" className="ob2-error mt-3">
          <p className="text-[14px] font-semibold text-foreground">Canvas didn&apos;t connect</p>
          <p className="mt-0.5 text-[13.5px] leading-relaxed text-foreground-muted">{error}</p>
        </div>
      )}
      <button type="button" onClick={onOtherWays} className="ob2-link mt-3 self-start">More ways to connect (grades and turning in) <ArrowRight className="size-3.5" /></button>
    </div>
  );
}
