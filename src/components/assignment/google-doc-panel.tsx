"use client";

import { useCallback, useEffect, useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { AlertCircle, ExternalLink, Info, RefreshCw } from "@/components/icons";
import { cn } from "@/lib/utils";
import type { DocExportFormat } from "@/lib/submission-types";

export type DocRoute = { type: "online_upload"; format: DocExportFormat } | { type: "online_url" };
export type AssignmentGoogleDoc = { id: string; name: string; url: string; modifiedAt: string; words: number };
type Status = { configured: boolean; connected: boolean; email: string | null };

/** A request that keeps Docket's own error message (and whether Google
 * needs connecting again) instead of a bare status code. */
async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Couldn't reach Google Docs. Try again in a moment."), { reconnect: !!data.reconnect });
  return data as T;
}

const CHANNEL = "docket-google-docs";

export function useGoogleDocsStatus(enabled = true) {
  const { data, mutate } = useSWR<Status>(enabled ? "/api/google-docs" : null, (u: string) => call<Status>(u), { revalidateOnFocus: true, shouldRetryOnError: false });
  return { status: data, refreshStatus: mutate };
}

/** Everything the submit panel needs to know about this assignment's Doc.
 * The Doc refreshes whenever the student comes back from editing it. */
export function useAssignmentDoc(assignmentId: string, enabled: boolean) {
  const { status, refreshStatus } = useGoogleDocsStatus(enabled);
  const key = enabled && status?.connected ? `/api/google-docs/assignments/${assignmentId}` : null;
  const { data, error, isValidating, mutate } = useSWR<{ doc: AssignmentGoogleDoc | null }, Error & { reconnect?: boolean }>(key, (u: string) => call(u), {
    revalidateOnFocus: true,
    shouldRetryOnError: false,
    focusThrottleInterval: 2000,
  });
  const [connecting, setConnecting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Google's sign-in page cuts the pop-up off from the window that opened
  // it, so the pop-up announces itself on a same-origin channel instead.
  useEffect(() => {
    if (!enabled) return;
    const done = (msg: unknown) => {
      const m = msg as { type?: string; ok?: boolean; message?: string | null } | null;
      if (m?.type !== CHANNEL) return;
      setConnecting(false);
      setActionError(m.ok ? null : m.message ?? null);
      void refreshStatus();
    };
    const onMessage = (e: MessageEvent) => e.origin === location.origin && done(e.data);
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel(CHANNEL);
      bc.onmessage = (e) => done(e.data);
    } catch {}
    window.addEventListener("message", onMessage);
    // Coming back to the window settles a pop-up that was simply closed.
    const onFocus = () => setTimeout(() => setConnecting(false), 1200);
    window.addEventListener("focus", onFocus);
    return () => {
      bc?.close();
      window.removeEventListener("message", onMessage);
      window.removeEventListener("focus", onFocus);
    };
  }, [enabled, refreshStatus]);

  const connect = useCallback(() => {
    setActionError(null);
    const w = 480;
    const h = 640;
    const left = Math.max(0, window.screenX + (window.outerWidth - w) / 2);
    const top = Math.max(0, window.screenY + (window.outerHeight - h) / 2);
    const url = `/api/google-docs/connect${status?.email ? `?hint=${encodeURIComponent(status.email)}` : ""}`;
    const popup = window.open(url, "docket-google-docs", `popup,width=${w},height=${h},left=${left},top=${top}`);
    if (!popup) {
      setActionError("Your browser blocked the Google window. Allow pop-ups for Docket and try again.");
      return;
    }
    setConnecting(true);
  }, [status]);

  const switchAccount = useCallback(async () => {
    await fetch("/api/google-docs", { method: "DELETE" }).catch(() => {});
    await refreshStatus();
    connect();
  }, [connect, refreshStatus]);

  /** Makes the Doc and opens it in a new tab. The tab opens right away,
   * inside the tap, so the browser doesn't treat it as a pop-up. */
  const create = useCallback(async () => {
    if (creating) return;
    setCreating(true);
    setActionError(null);
    const tab = window.open("", "_blank");
    try {
      const { doc } = await call<{ doc: AssignmentGoogleDoc }>(`/api/google-docs/assignments/${assignmentId}`, { method: "POST" });
      await mutate({ doc }, { revalidate: false });
      if (tab) {
        tab.opener = null;
        tab.location.href = doc.url;
      }
    } catch (err) {
      tab?.close();
      const e = err as Error & { reconnect?: boolean };
      if (e.reconnect) void refreshStatus();
      setActionError(e.message);
    } finally {
      setCreating(false);
    }
  }, [assignmentId, creating, mutate, refreshStatus]);

  // A lost grant shows the connect step again rather than a dead end.
  useEffect(() => {
    if (error?.reconnect) void refreshStatus();
  }, [error, refreshStatus]);

  return {
    status,
    doc: data?.doc ?? null,
    loading: !!key && data === undefined && !error,
    refreshing: isValidating,
    error: actionError ?? (error && !error.reconnect ? error.message : null),
    connecting,
    creating,
    connect,
    switchAccount,
    create,
    refresh: () => void mutate(),
  };
}

/** Google Docs' own mark, drawn small: a blue page with text lines. */
export function DocsGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 32" className={className} aria-hidden>
      <path d="M2 0h14l8 8v21a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" fill="#4285F4" transform="translate(0 0)" />
      <path d="M16 0l8 8h-5a3 3 0 0 1-3-3z" fill="#A1C2FA" />
      <path d="M6 15h12M6 19h12M6 23h8" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function routeCopy(route: DocRoute) {
  if (route.type === "online_url") return { verb: "as a link your teacher can open", detail: "Turns in a link to your Doc. Docket sets it so anyone with the link can view it, never edit." };
  const kind = route.format === "docx" ? "Word file" : "PDF";
  return { verb: `as a ${kind}`, detail: `Turns in a ${kind} copy of your Doc as it is when you tap Turn in. You can keep editing until then.` };
}

export function GoogleDocPanel({ route, state, disabled }: { route: DocRoute; state: ReturnType<typeof useAssignmentDoc>; disabled: boolean }) {
  const { status, doc, loading, refreshing, error, connecting, creating, connect, switchAccount, create, refresh } = state;
  const copy = routeCopy(route);

  const edited = doc ? DateTime.fromISO(doc.modifiedAt) : null;
  const editedLabel = edited ? (DateTime.now().diff(edited).as("minutes") < 1 ? "Edited just now" : `Edited ${edited.toRelative()}`) : null;

  return (
    <div className="glass-control flex flex-col gap-3 rounded-[20px] p-4">
      {doc ? (
        <>
          <div className="flex items-start gap-3 px-1">
            <DocsGlyph className="mt-0.5 h-8 w-6 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 break-words text-[14px] font-semibold leading-snug text-foreground">{doc.name}</span>
              <span className="mt-0.5 block text-[12px] tabular-nums text-foreground-subtle">
                {editedLabel} · {doc.words.toLocaleString()} {doc.words === 1 ? "word" : "words"}
              </span>
            </span>
            <button
              type="button"
              onClick={refresh}
              disabled={disabled}
              aria-label="Check for changes"
              title="Check for changes"
              className="-mr-1 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground disabled:opacity-50"
            >
              <RefreshCw className={cn("size-4", refreshing && "animate-spin [animation-duration:900ms]")} />
            </button>
          </div>
          <a
            href={doc.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={disabled}
            className={cn(
              "flex h-10 items-center justify-center gap-2 rounded-full bg-overlay-hover text-[14px] font-semibold text-foreground transition-[background-color,scale] hover:bg-overlay-hover-strong active:scale-[0.98]",
              disabled && "pointer-events-none opacity-60"
            )}
          >
            Open in Google Docs <ExternalLink className="size-3.5 text-foreground-subtle" />
          </a>
          {doc.words === 0 && (
            <p className="flex gap-1.5 px-1 text-[12px] leading-snug text-warning">
              <AlertCircle className="mt-px size-3.5 shrink-0" />
              This Doc looks empty. Add your work in Google Docs before you turn it in.
            </p>
          )}
          <p className="flex gap-1.5 px-1 text-[12px] leading-snug text-foreground-muted">
            <Info className="mt-px size-3.5 shrink-0 text-foreground-subtle" />
            {copy.detail}
          </p>
        </>
      ) : (
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <DocsGlyph className="h-9 w-7" />
          <p className="mt-1 text-[16px] font-semibold tracking-tight text-foreground">Write it in Google Docs</p>
          <p className="max-w-[34ch] text-[13px] leading-snug text-foreground-muted">
            Docket makes a Doc for this assignment, keeps it here, and turns it in {copy.verb}.
          </p>
          {status?.connected ? (
            <button
              type="button"
              onClick={() => void create()}
              disabled={disabled || creating || loading}
              className="glass-control mt-1.5 flex h-10 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold text-foreground transition-[transform,scale,opacity] active:scale-[0.98] disabled:opacity-60"
            >
              {loading ? "Looking for your Doc…" : creating ? "Creating your Doc…" : "Create Google Doc"}
            </button>
          ) : (
            <button
              type="button"
              onClick={connect}
              disabled={disabled || connecting || !status}
              className="glass-control mt-1.5 flex h-10 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold text-foreground transition-[transform,scale,opacity] active:scale-[0.98] disabled:opacity-60"
            >
              {connecting ? "Waiting for Google…" : "Connect Google Docs"}
            </button>
          )}
          <p className="text-[12px] text-foreground-subtle">
            {status?.connected ? (
              <>
                {status.email ?? "Google connected"} ·{" "}
                <button type="button" onClick={() => void switchAccount()} className="font-semibold text-accent hover:underline">
                  Switch
                </button>
              </>
            ) : (
              "Docket can only see the Docs it creates."
            )}
          </p>
        </div>
      )}
      {error && (
        <p className="flex gap-1.5 px-1 text-[12px] leading-snug text-danger">
          <AlertCircle className="mt-px size-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
