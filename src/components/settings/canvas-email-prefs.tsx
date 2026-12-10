"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { KINDS, type CanvasEmailPrefs, type Delivery } from "@/lib/canvas-email/rules";

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const label = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
const CHOICES: { id: Delivery; label: string }[] = [
  { id: "instant", label: "Right away" },
  { id: "digest", label: "Digest" },
  { id: "off", label: "Off" },
];

type Data = { enabled: boolean; prefs: CanvasEmailPrefs; to: string | null; admin?: boolean };
type TestResult = { kind: string; ok: boolean; id?: string; error?: string; sample: boolean };

/** Canvas-style emails: per type, right away or in the daily digest, plus
 * quiet hours. Hidden unless the canvas-emails flag lets this student in. */
export function useCanvasEmail() {
  return useSWR<Data>("/api/user/canvas-email", fetcher, { revalidateOnFocus: false });
}

export function CanvasEmailPanel() {
  const { data, mutate } = useCanvasEmail();
  const prefs = data?.prefs;

  async function save(patch: Partial<CanvasEmailPrefs>) {
    if (!data || !prefs) return;
    void mutate({ ...data, prefs: { ...prefs, ...patch, kinds: { ...prefs.kinds, ...(patch.kinds ?? {}) } } }, { revalidate: false });
    const res = await fetch("/api/user/canvas-email", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }).catch(() => null);
    if (!res?.ok) {
      toast.error("Couldn't save that. Try again.");
      void mutate();
    }
  }

  if (!prefs) return <div className="h-48 animate-pulse rounded-[14px] bg-overlay-hover" />;
  const select = "glass-field h-9 rounded-[10px] px-2.5 text-[14px] outline-none";
  const on = !prefs.off;
  return (
    <div className="flex flex-col gap-4 border-t border-[var(--hairline)] pt-4">
      <label className="flex cursor-pointer items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium text-foreground">Canvas emails</span>
          <span className="block text-[12px] leading-snug text-foreground-subtle">{on ? `To ${data.to ?? "your email"}. Every email has a one-click unsubscribe.` : "Off. Nothing from Canvas will be emailed."}</span>
        </span>
        <Switch checked={on} onCheckedChange={(v) => void save({ off: !v })} aria-label="Canvas emails" />
      </label>
      {on && (
        <>
          <ul className="grid gap-1">
            {KINDS.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1.5">
                <span className="min-w-[10rem] flex-1">
                  <span className="block text-[14px] font-medium text-foreground">{k.label}</span>
                  <span className="block text-[12px] leading-snug text-foreground-subtle">{k.hint}</span>
                </span>
                <span role="radiogroup" aria-label={k.label} className="inline-flex rounded-[10px] bg-overlay-hover p-0.5">
                  {CHOICES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={prefs.kinds[k.id] === c.id}
                      onClick={() => void save({ kinds: { ...prefs.kinds, [k.id]: c.id } })}
                      className={cn("h-8 rounded-[8px] px-2.5 text-[12.5px] font-medium transition-colors", prefs.kinds[k.id] === c.id ? "bg-[var(--surface)] text-foreground shadow-[0_1px_2px_rgba(0,0,0,.08)]" : "text-foreground-muted hover:text-foreground")}
                    >
                      {c.label}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-foreground-muted">
            Daily digest at
            <select className={select} value={prefs.digestHour} onChange={(e) => void save({ digestHour: Number(e.target.value) })} aria-label="Digest time">
              {HOURS.map((h) => <option key={h} value={h}>{label(h)}</option>)}
            </select>
          </div>
          <div className="rounded-[14px] bg-overlay-hover/60 px-3.5 py-3">
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium text-foreground">Quiet hours</span>
                <span className="block text-[12px] leading-snug text-foreground-subtle">{prefs.quiet ? `Nothing from ${label(prefs.quiet.start)} to ${label(prefs.quiet.end)}. It goes out after, in one email.` : "Hold emails overnight."}</span>
              </span>
              <Switch checked={!!prefs.quiet} onCheckedChange={(v) => void save({ quiet: v ? { start: 21, end: 7 } : null })} aria-label="Email quiet hours" />
            </div>
            {prefs.quiet && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-foreground-muted">
                From
                <select className={select} value={prefs.quiet.start} onChange={(e) => void save({ quiet: { ...prefs.quiet!, start: Number(e.target.value) } })} aria-label="Email quiet from">
                  {HOURS.map((h) => <option key={h} value={h}>{label(h)}</option>)}
                </select>
                until
                <select className={select} value={prefs.quiet.end} onChange={(e) => void save({ quiet: { ...prefs.quiet!, end: Number(e.target.value) } })} aria-label="Email quiet until">
                  {HOURS.map((h) => <option key={h} value={h}>{label(h)}</option>)}
                </select>
              </div>
            )}
          </div>
          <p className="text-[12px] leading-snug text-foreground-subtle">At most 4 emails a day. Several changes at once come as one email.</p>
        </>
      )}
      {data.admin && <TestEmails to={data.to} />}
    </div>
  );
}

const KIND_LABEL: Record<string, string> = { ...Object.fromEntries(KINDS.map((k) => [k.id, k.label])), digest: "Daily digest" };

/** Admin only: sends one of each kind to the admin's own address. */
function TestEmails({ to }: { to: string | null }) {
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<TestResult[] | null>(null);
  async function run() {
    setBusy(true);
    setResults(null);
    const res = await fetch("/api/admin/canvas-email-test", { method: "POST" }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { results?: TestResult[] } | null;
    setBusy(false);
    if (!res?.ok || !body?.results) return void toast.error("Couldn't send the test emails.");
    setResults(body.results);
    const ok = body.results.filter((r) => r.ok).length;
    if (ok === body.results.length) toast.success(`All ${ok} test emails sent to ${to ?? "you"}.`);
    else toast.error(`${ok} of ${body.results.length} sent. See the list.`);
  }
  return (
    <div className="rounded-[14px] border border-dashed border-[var(--hairline)] px-3.5 py-3">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium text-foreground">Admin: test emails</span>
          <span className="block text-[12px] leading-snug text-foreground-subtle">One of each type plus a digest, from your real Canvas data, only to {to ?? "your address"}.</span>
        </span>
        <button type="button" disabled={busy} onClick={() => void run()} className="hit-44 h-9 shrink-0 rounded-[10px] bg-foreground px-3 text-[13px] font-medium text-background disabled:opacity-60">
          {busy ? "Sending…" : "Send test email of each type to me"}
        </button>
      </div>
      {results && (
        <ul className="mt-3 grid gap-1 text-[12.5px]" data-testid="canvas-email-test-results">
          {results.map((r) => (
            <li key={r.kind} className="flex items-center gap-2">
              <span className={cn("size-1.5 rounded-full", r.ok ? "bg-[#2f7a55]" : "bg-[#c2410c]")} />
              <span className="flex-1 text-foreground">{KIND_LABEL[r.kind] ?? r.kind}{r.sample ? " (sample)" : ""}</span>
              <span className="text-foreground-subtle">{r.ok ? "Accepted" : r.error}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
