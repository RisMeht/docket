"use client";

import { useRef } from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { Input, Label } from "@/components/ui/input";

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
export function CanvasConnectFields({ baseUrl, onBaseUrlChange, token, onTokenChange, autoFocusUrl }: Props) {
  const tokenRef = useRef<HTMLInputElement>(null);
  const host = guessCanvasHost(baseUrl);
  const readyToOpen = host.includes(".") && host.length > 3;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Label className="mb-1.5 block">Canvas URL</Label>
        <Input
          placeholder="yourschool.instructure.com"
          value={baseUrl}
          onChange={(e) => onBaseUrlChange(e.target.value)}
          onBlur={() => {
            if (host && host !== baseUrl) onBaseUrlChange(host);
          }}
          autoFocus={autoFocusUrl}
        />
        <p className="mt-1.5 text-[11px] text-foreground-subtle">Just your school's Canvas web address — no need for https:// or the full path.</p>
      </div>

      {readyToOpen && (
        <a
          href={`https://${host}/profile/settings`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setTimeout(() => tokenRef.current?.focus(), 300)}
          className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-accent/25 bg-accent-soft/60 px-3.5 py-2.5 text-[13px] font-medium text-accent transition-colors hover:bg-accent-soft"
        >
          1. Open Canvas to get your token
          <ExternalLink className="size-3.5 shrink-0" />
        </a>
      )}

      <div>
        <Label className="mb-1.5 block">{readyToOpen ? "2. Paste the token" : "Access token"}</Label>
        <Input
          ref={tokenRef}
          type="password"
          placeholder="Paste your Canvas API token"
          value={token}
          onChange={(e) => onTokenChange(e.target.value)}
        />
        <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-foreground-subtle">
          <ShieldCheck className="mt-0.5 size-3 shrink-0" />
          Encrypted at rest, never shown again after saving.
        </p>
      </div>

      <p className="text-[12px] leading-relaxed text-foreground-subtle">
        On that page: scroll to <strong className="text-foreground-muted">Approved Integrations</strong>, click{" "}
        <strong className="text-foreground-muted">+ New Access Token</strong>, then Generate — Canvas shows the token
        once, so copy it straight back here.
      </p>
    </div>
  );
}
