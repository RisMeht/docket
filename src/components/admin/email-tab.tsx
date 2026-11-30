"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Send, FlaskConical, Search, Check } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";

const TEMPLATES = [
  { id: "day_ahead", label: "Looking ahead", desc: "Personal: due today, tomorrow, this week, missing", fields: [] },
  { id: "weekly", label: "Weekly summary", desc: "Personal: done, missing, week ahead", fields: [] },
  { id: "winback", label: "Still using Docket?", desc: "Re-engage quiet users with what's waiting", fields: ["subject", "message", "cta"] },
  { id: "whats_new", label: "What's new", desc: "Announce updates as a checklist", fields: ["subject", "items", "message", "cta"] },
  { id: "promo", label: "Feature promo", desc: "Show off what Docket can do", fields: ["subject", "items", "message", "cta"] },
  { id: "canvas_reconnect", label: "Refresh Canvas token", desc: "Personal: last sync time + reconnect steps", fields: ["subject", "message"] },
  { id: "custom", label: "Custom message", desc: "Write anything", fields: ["subject", "message", "cta"] },
] as const;

const SEGMENTS = [
  { id: "all", label: "Everyone" },
  { id: "active7", label: "Active in last 7 days" },
  { id: "dormant14", label: "Inactive 14+ days" },
  { id: "never_used", label: "Signed up, never used" },
  { id: "no_canvas", label: "Canvas not connected" },
  { id: "canvas_stale", label: "Canvas sync failing / stale" },
  { id: "users", label: "Pick specific users" },
] as const;

const SUGGESTED_SEGMENT: Record<string, string> = { winback: "dormant14", canvas_reconnect: "canvas_stale" };

interface Campaign {
  id: string;
  template: string;
  subject: string;
  audience: string;
  sent: number;
  skipped: number;
  createdAt: string;
}

export function EmailTab() {
  const { data: history, mutate } = useSWR<{ campaigns: Campaign[]; configured: boolean; provider: string | null }>("/api/admin/email", fetcher);
  const { data: usersData } = useSWR<{ users: { id: string; name: string; email: string }[] }>("/api/admin/users", fetcher);
  const [template, setTemplate] = useState<(typeof TEMPLATES)[number]["id"]>("day_ahead");
  const [segment, setSegment] = useState<string>("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [userQuery, setUserQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [items, setItems] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [extra, setExtra] = useState("");
  const [results, setResults] = useState<{ name: string; to: string | null; ok: boolean; error?: string }[] | null>(null);
  const [preview, setPreview] = useState<{ subject: string; html: string; sampleName: string; recipients: number; deliverable: number; missing: string[] } | null>(null);
  const [busy, setBusy] = useState<"test" | "send" | null>(null);

  const t = TEMPLATES.find((x) => x.id === template)!;
  const has = (f: string) => (t.fields as readonly string[]).includes(f);

  const extraList = extra
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  const payload = useMemo(
    () => ({
      template,
      segment,
      userIds: segment === "users" ? [...picked] : undefined,
      extraEmails: extraList,
      fields: {
        subject: has("subject") && subject ? subject : undefined,
        message: has("message") && message ? message : undefined,
        items: has("items") ? items.split("\n").map((s) => s.trim()).filter(Boolean) : undefined,
        ctaLabel: has("cta") && ctaLabel ? ctaLabel : undefined,
        ctaUrl: has("cta") && ctaUrl ? ctaUrl : undefined,
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [template, segment, picked, subject, message, items, ctaLabel, ctaUrl, extra]
  );

  useEffect(() => {
    const id = setTimeout(async () => {
      const res = await fetch("/api/admin/email/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (res.ok) setPreview(await res.json());
    }, 350);
    return () => clearTimeout(id);
  }, [payload]);

  async function send(test: boolean) {
    if (!test && !confirm(`Send "${preview?.subject}" to ${preview?.deliverable ?? 0} people?`)) return;
    setBusy(test ? "test" : "send");
    try {
      const res = await fetch("/api/admin/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, test }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Send failed");
      toast.success(test ? "Test sent to you" : `Sent to ${data.sent}${data.skipped ? ` · ${data.skipped} not sent` : ""}`);
      if (!test) {
        mutate();
        setResults(data.results);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Send failed");
    } finally {
      setBusy(null);
    }
  }

  const filteredUsers = (usersData?.users ?? []).filter((u) => !userQuery || `${u.name} ${u.email}`.toLowerCase().includes(userQuery.toLowerCase()));

  return (
    <div className="flex flex-col gap-5">
      {history && !history.configured && (
        <p className="rounded-[14px] border border-warning/30 bg-warning-soft px-3 py-2 text-[13px] text-foreground">
          No email provider is set up on this server. Previews work, sending won&apos;t.
        </p>
      )}
      {history?.provider && <p className="text-[12px] text-foreground-muted">Sending with {history.provider}, tracking off.</p>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-5">
          <section>
            <Label className="mb-2 block">Email</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TEMPLATES.map((x) => (
                <button
                  key={x.id}
                  onClick={() => {
                    setTemplate(x.id);
                    if (SUGGESTED_SEGMENT[x.id]) setSegment(SUGGESTED_SEGMENT[x.id]);
                  }}
                  className={cn(
                    "rounded-[14px] border p-3 text-left transition-colors",
                    template === x.id ? "border-accent bg-accent-soft" : "border-[var(--admin-line)] bg-[var(--ag-control)] hover:bg-overlay-hover"
                  )}
                >
                  <p className={cn("text-[13px] font-semibold", template === x.id ? "text-accent" : "text-foreground")}>{x.label}</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-foreground-muted">{x.desc}</p>
                </button>
              ))}
            </div>
          </section>

          <section>
            <Label className="mb-2 block">Audience</Label>
            <div className="flex flex-wrap gap-1.5">
              {SEGMENTS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSegment(s.id)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                    segment === s.id ? "border-foreground bg-foreground text-background" : "border-[var(--admin-line)] text-foreground-muted hover:text-foreground"
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {segment === "users" && (
              <div className="mt-3 rounded-[14px] border border-[var(--admin-line)] bg-[var(--ag-control)]">
                <div className="relative border-b border-[var(--admin-line)] p-2">
                  <Search className="absolute left-4 top-1/2 size-3.5 -translate-y-1/2 text-foreground-subtle" />
                  <input
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    placeholder={`Search ${usersData?.users.length ?? 0} users`}
                    className="h-8 w-full rounded-md bg-background pl-8 pr-2 text-[13px] outline-none"
                  />
                </div>
                <div className="max-h-60 overflow-y-auto p-1">
                  {filteredUsers.map((u) => {
                    const on = picked.has(u.id);
                    return (
                      <button
                        key={u.id}
                        onClick={() => setPicked((cur) => { const n = new Set(cur); if (on) n.delete(u.id); else n.add(u.id); return n; })}
                        className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-overlay-hover"
                      >
                        <span className={cn("flex size-4 shrink-0 items-center justify-center rounded border", on ? "border-accent bg-accent text-accent-foreground" : "border-[var(--admin-line)]")}>
                          {on && <Check className="size-3" />}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{u.name}</span>
                        <span className="truncate text-[12px] text-foreground-subtle">{u.email}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="border-t border-[var(--admin-line)] px-3 py-1.5 text-[12px] text-foreground-muted">{picked.size} selected</p>
              </div>
            )}
          </section>

          <div>
            <Label className="mb-1.5 block">Also send to (any email addresses)</Label>
            <Textarea value={extra} onChange={(e) => setExtra(e.target.value)} rows={2} placeholder="friend@school.org, someone@gmail.com" />
            {extraList.length > 0 && <p className="mt-1 text-[12px] text-foreground-muted">{extraList.length} extra address{extraList.length === 1 ? "" : "es"}</p>}
          </div>

          {t.fields.length > 0 && (
            <section className="flex flex-col gap-3">
              {has("subject") && (
                <div>
                  <Label className="mb-1.5 block">Subject (optional)</Label>
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Leave blank for the default" maxLength={200} />
                </div>
              )}
              {has("items") && (
                <div>
                  <Label className="mb-1.5 block">Checklist items — one per line</Label>
                  <Textarea value={items} onChange={(e) => setItems(e.target.value)} rows={4} placeholder="Leave blank for the default list" />
                </div>
              )}
              {has("message") && (
                <div>
                  <Label className="mb-1.5 block">Message</Label>
                  <Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} placeholder={template === "custom" ? "Write your message…" : "Optional extra paragraph"} />
                </div>
              )}
              {has("cta") && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="mb-1.5 block">Button label</Label>
                    <Input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} placeholder="Open Docket" maxLength={60} />
                  </div>
                  <div>
                    <Label className="mb-1.5 block">Button link</Label>
                    <Input value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} placeholder="https://docketplanner.me/…" />
                  </div>
                </div>
              )}
            </section>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--admin-line)] pt-4">
            <Button onClick={() => send(false)} disabled={busy !== null || !preview?.deliverable || (template === "custom" && !message)}>
              <Send /> {busy === "send" ? "Sending…" : `Send to ${preview?.deliverable ?? 0}`}
            </Button>
            <Button variant="secondary" onClick={() => send(true)} disabled={busy !== null}>
              <FlaskConical /> {busy === "test" ? "Sending…" : "Send test to me"}
            </Button>
          </div>
          {preview && preview.missing?.length > 0 && (
            <p className="rounded-[14px] border border-warning/30 bg-warning-soft px-3 py-2 text-[13px] text-foreground">
              <b>No email on file yet:</b> {preview.missing.slice(0, 8).join(", ")}
              {preview.missing.length > 8 ? ` and ${preview.missing.length - 8} more` : ""}. These are Canvas sign-ins; Docket fills in their
              school email from Canvas on their next sync, or they can add one in Settings.
            </p>
          )}
          {results && (
            <div className="rounded-[14px] border border-[var(--admin-line)] bg-[var(--ag-control)]">
              <p className="border-b border-[var(--admin-line)] px-3 py-2 text-[13px] font-semibold text-foreground">
                Last send: {results.filter((r) => r.ok).length} handed to {history?.provider ?? "the provider"} · {results.filter((r) => !r.ok).length} not sent
              </p>
              <div className="max-h-56 overflow-y-auto">
                {results.map((r, i) => (
                  <div key={i} className="flex items-center gap-2 border-b border-[var(--admin-line)] px-3 py-1.5 text-[12px] last:border-0">
                    <span className={cn("size-2 shrink-0 rounded-full", r.ok ? "bg-success" : "bg-danger")} />
                    <span className="min-w-0 flex-1 truncate text-foreground">{r.name || r.to}</span>
                    <span className="truncate text-foreground-subtle">{r.to ?? "—"}</span>
                    {!r.ok && <span className="shrink-0 text-danger">{r.error}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <Label>Preview</Label>
            {preview && <span className="truncate text-[12px] text-foreground-subtle">as {preview.sampleName} would see it</span>}
          </div>
          <div className="overflow-hidden rounded-[22px] border border-[var(--admin-line)] bg-[var(--ag-control)]">
            <div className="border-b border-[var(--admin-line)] px-4 py-2.5">
              <p className="text-[11px] text-foreground-subtle">Subject</p>
              <p className="truncate text-[14px] font-semibold text-foreground">{preview?.subject || "…"}</p>
            </div>
            <iframe title="Email preview" srcDoc={preview?.html ?? ""} sandbox="" className="h-[640px] w-full bg-[#f4f3f0]" />
          </div>
        </div>
      </div>

      <section>
        <Label className="mb-2 block">Sent campaigns</Label>
        <div className="overflow-x-auto rounded-[22px] border border-[var(--admin-line)] bg-[var(--ag-control)]">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="border-b border-[var(--admin-line)] text-left text-foreground-muted">
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Audience</th>
                <th className="px-3 py-2 text-right font-medium">Sent</th>
                <th className="px-3 py-2 text-right font-medium">Skipped</th>
              </tr>
            </thead>
            <tbody>
              {(history?.campaigns ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-foreground-subtle">Nothing sent yet.</td>
                </tr>
              )}
              {history?.campaigns.map((c) => (
                <tr key={c.id} className="border-b border-[var(--admin-line)] last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 text-foreground-muted">{new Date(c.createdAt).toLocaleString()}</td>
                  <td className="px-3 py-2 text-foreground">{c.subject}</td>
                  <td className="px-3 py-2 text-foreground-muted">{c.audience}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-foreground">{c.sent}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-foreground-muted">{c.skipped}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
