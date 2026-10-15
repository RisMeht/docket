"use client";

import { useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Copy, RefreshCw, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { fetcher } from "@/lib/types";

type Family = { url: string; emails: string[]; digest: boolean; opens: string[] } | null;

/** A read-only page for a parent, plus an optional weekly email. */
export function FamilyPanel() {
  const { data, mutate } = useSWR<{ family: Family }>("/api/user/family", fetcher, { revalidateOnFocus: false });
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const f = data?.family ?? null;

  async function call(method: "POST" | "PUT" | "DELETE", body?: unknown) {
    setBusy(true);
    try {
      const res = await fetch("/api/user/family", { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error ?? "Couldn't save that");
      await mutate(out, { revalidate: false });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save that");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <div className="h-20 animate-pulse rounded-[14px] bg-overlay-hover" />;
  if (!f) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-[13px] leading-relaxed text-foreground-muted">Give a parent or guardian a private page with your grades, what&apos;s due and what&apos;s missing. They can only look. Nothing on it can change anything.</p>
        <div>
          <Button size="sm" onClick={() => void call("POST")} disabled={busy}>
            Create a family link
          </Button>
        </div>
      </div>
    );
  }
  const addEmail = () => {
    const v = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return toast.error("That doesn't look like an email address.");
    if (f.emails.includes(v)) return setEmail("");
    void call("PUT", { emails: [...f.emails, v] });
    setEmail("");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="glass-field flex items-center gap-2 rounded-[12px] py-1.5 pl-3 pr-1.5">
        <input readOnly value={f.url} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 bg-transparent text-[12.5px] text-foreground-muted outline-none" aria-label="Family link" />
        <button onClick={() => void navigator.clipboard.writeText(f.url).then(() => toast.success("Link copied"))} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-3 text-[12.5px] font-semibold text-accent">
          <Copy className="size-3.5" /> Copy
        </button>
      </div>

      <div className="flex items-center gap-3.5">
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-medium text-foreground">Weekly email on Sundays</span>
          <span className="block text-[12px] leading-relaxed text-foreground-subtle">Grades, what&apos;s due and what&apos;s missing, sent to the addresses below.</span>
        </span>
        <Switch checked={f.digest} onCheckedChange={(v) => void call("PUT", { digest: v })} disabled={busy || f.emails.length === 0} aria-label="Weekly email" />
      </div>

      <div>
        <div className="flex flex-wrap gap-1.5">
          {f.emails.map((e) => (
            <span key={e} className="flex items-center gap-1 rounded-full bg-accent-soft py-0.5 pl-2.5 pr-1 text-[12.5px] font-semibold text-accent">
              {e}
              <button onClick={() => void call("PUT", { emails: f.emails.filter((x) => x !== e), ...(f.emails.length === 1 ? { digest: false } : {}) })} aria-label={`Remove ${e}`} className="flex size-5 items-center justify-center rounded-full hover:bg-accent/15">
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            addEmail();
          }}
        >
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="parent@example.com" className="glass-field h-10 min-w-0 flex-1 rounded-[10px] px-3 text-[14px] outline-none placeholder:text-foreground-subtle" />
          <Button type="submit" size="sm" variant="secondary" disabled={busy || f.emails.length >= 5}>
            Add
          </Button>
        </form>
      </div>

      {f.opens.length > 0 && <p className="text-[12.5px] text-foreground-subtle">Last opened {DateTime.fromISO(f.opens[0]).toRelative()}.</p>}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => window.confirm("Replace the link? The old one stops working.") && void call("POST")} disabled={busy}>
          <RefreshCw /> Replace link
        </Button>
        <Button size="sm" variant="ghost" className="text-danger" onClick={() => window.confirm("Turn off the family view?") && void call("DELETE")} disabled={busy}>
          Turn off
        </Button>
      </div>
    </div>
  );
}
