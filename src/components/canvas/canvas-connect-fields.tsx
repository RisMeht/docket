"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Check, ClipboardPaste, ExternalLink, PlayCircle, ShieldCheck } from "lucide-react";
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
      else toast.error("Your clipboard is empty — copy the token in Canvas first");
    } catch {
      tokenRef.current?.focus();
      toast("Press ⌘V (or Ctrl+V) to paste");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <StepCard n={1} title="Your school's Canvas address" done={readyToOpen}>
        <Input
          placeholder="yourschool.instructure.com"
          value={baseUrl}
          onChange={(e) => onBaseUrlChange(e.target.value)}
          onBlur={() => {
            if (host && host !== baseUrl) onBaseUrlChange(host);
          }}
          autoFocus={autoFocusUrl}
        />
        <p className="mt-1.5 text-[12px] text-foreground-subtle">
          It&apos;s in your browser&apos;s address bar when you&apos;re on Canvas. Just the school name works too.
        </p>
      </StepCard>

      <StepCard n={2} title="Make a token in Canvas (takes 20 seconds)" done={tokenLooksRight}>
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
          <p className="mb-3 text-[12.5px] text-foreground-muted">Enter your Canvas address above and a button to open the right page appears here.</p>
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
