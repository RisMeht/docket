"use client";
/* eslint-disable @next/next/no-img-element -- screenshots are data: URLs */

import { useMemo, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Card, Chip, Empty, Kpi, Segmented, timeAgo } from "@/components/admin/ui";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";

/*
 * The crash log: what broke on students' devices (uncaught errors,
 * unhandled rejections, error screens, scans cut off by a reload) and the
 * glitches students reported with "Report a glitch" (with their note and,
 * if they chose, a screenshot). Device info only; never page content.
 */
type Device = { ua?: string; screen?: string; viewport?: string; dpr?: number; standalone?: boolean; memory?: number | null; cores?: number | null; net?: string | null; theme?: string; version?: string };
type Row = {
  id: string; kind: string; name: string; message: string; detail: string | null; note: string | null; path: string; build: string | null;
  createdAt: string; hasShot: boolean; device: Device | null; user: { id: string; name: string; email: string } | null;
};

const GROUPS = [
  { id: "all", label: "All" },
  { id: "glitch", label: "Glitch reports" },
  { id: "scan", label: "Scans" },
  { id: "errors", label: "Errors" },
] as const;
type Group = (typeof GROUPS)[number]["id"];
const inGroup = (r: Row, g: Group) => g === "all" || (g === "glitch" ? r.kind === "glitch" : g === "scan" ? r.kind.startsWith("scan") : r.kind !== "glitch" && !r.kind.startsWith("scan"));

function deviceName(d: Device | null): string {
  if (!d?.ua) return "Unknown device";
  const ua = d.ua;
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "Chromebook" : "Other";
  const br = /CriOS|Chrome\//.test(ua) && !/Edg\//.test(ua) ? "Chrome" : /Edg\//.test(ua) ? "Edge" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const ios = ua.match(/OS (\d+)_(\d+)/);
  return `${os}${ios ? ` ${ios[1]}.${ios[2]}` : ""} · ${br}${d.standalone ? " · Home Screen app" : ""}`;
}

export function ReportsSection({ openUser }: { openUser?: (id: string) => void }) {
  const { data, mutate } = useSWR<{ reports: Row[] }>("/api/admin/client-reports", fetcher, { refreshInterval: 120_000 });
  const [group, setGroup] = useState<Group>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [shots, setShots] = useState<Record<string, string | null>>({});
  const rows = useMemo(() => data?.reports ?? [], [data]);
  const [dayAgo] = useState(() => Date.now() - 86_400_000);
  const shown = rows.filter((r) => inGroup(r, group));

  const loadShot = async (id: string) => {
    if (id in shots) return;
    const r = await fetch(`/api/admin/client-reports?shot=${encodeURIComponent(id)}`).then((x) => x.json()).catch(() => null);
    setShots((s) => ({ ...s, [id]: r?.screenshot ?? null }));
  };
  const remove = async (id: string) => {
    await fetch(`/api/admin/client-reports?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    toast.success("Removed");
    void mutate();
  };

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Last 24 hours" value={rows.filter((r) => new Date(r.createdAt).getTime() > dayAgo).length} sub="reports of any kind" />
        <Kpi label="Glitch reports" value={rows.filter((r) => r.kind === "glitch").length} sub="sent by students" tone="#f59e0b" />
        <Kpi label="Scans cut off" value={rows.filter((r) => r.kind === "scan-interrupted").length} sub="reloaded mid-scan" tone="#dc2626" />
        <Kpi label="Errors" value={rows.filter((r) => inGroup(r, "errors")).length} sub={`${new Set(rows.filter((r) => inGroup(r, "errors")).map((r) => r.message)).size} different`} tone="#7c3aed" />
      </div>
      <Segmented value={group} onChange={setGroup} options={GROUPS.map((g) => ({ id: g.id, label: `${g.label} (${rows.filter((r) => inGroup(r, g.id)).length})` }))} />
      <Card>
        {!data ? <Empty>Loading…</Empty> : !shown.length ? <Empty>Nothing here. Good.</Empty> : (
          <ul className="divide-y divide-[var(--lg-hairline)]">
            {shown.map((r) => {
              const isOpen = open === r.id;
              return (
                <li key={r.id} className="py-3">
                  <button type="button" className="flex w-full items-start gap-3 text-left" onClick={() => { setOpen(isOpen ? null : r.id); if (!isOpen && r.hasShot) void loadShot(r.id); }}>
                    <Chip tone={r.kind === "glitch" ? "warn" : r.kind.startsWith("scan") ? "bad" : "neutral"}>{r.kind}</Chip>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-foreground">{r.kind === "glitch" ? r.note || "(no note)" : `${r.name}: ${r.message}`}</span>
                      <span className="block truncate text-[12px] text-foreground-muted">{deviceName(r.device)} · {r.path || "/"} · {r.user?.name ?? "signed out"} · {timeAgo(r.createdAt)}</span>
                    </span>
                    {r.hasShot && <Chip tone="accent">screenshot</Chip>}
                  </button>
                  {isOpen && (
                    <div className="mt-3 grid gap-3 pl-1 text-[13px] lg:grid-cols-[1fr_280px]">
                      <div className="min-w-0 space-y-2">
                        {r.kind === "glitch" && <p className="text-foreground"><b>Message:</b> {r.message}</p>}
                        {r.detail && <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-[10px] bg-[var(--lg-fill-platter)] p-3 text-[12px] leading-snug text-foreground-muted">{r.detail}</pre>}
                        <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1 text-[12px] text-foreground-muted">
                          <dt>Device</dt><dd className="break-all">{r.device?.ua ?? "?"}</dd>
                          <dt>Screen</dt><dd>{r.device?.screen} · viewport {r.device?.viewport} · {r.device?.dpr}x</dd>
                          <dt>Memory</dt><dd>{r.device?.memory ? `${r.device.memory} GB` : "not shared (Safari)"} · {r.device?.cores ?? "?"} cores · {r.device?.net ?? "?"}</dd>
                          <dt>Version</dt><dd>{r.device?.version ?? "?"} · build {r.build ?? "?"} · {r.device?.theme ?? "?"}</dd>
                          <dt>When</dt><dd>{new Date(r.createdAt).toLocaleString()}</dd>
                        </dl>
                        <div className="flex gap-2 pt-1">
                          {r.user && openUser && <button type="button" onClick={() => openUser(r.user!.id)} className="glass-control h-8 rounded-full px-3 text-[12px] font-semibold">Open {r.user.name}</button>}
                          <button type="button" onClick={() => void remove(r.id)} className="glass-control h-8 rounded-full px-3 text-[12px] font-semibold text-[var(--danger)]">Remove</button>
                        </div>
                      </div>
                      {r.hasShot && (
                        <div className={cn("overflow-hidden rounded-[12px] ring-1 ring-[var(--lg-hairline)]", !shots[r.id] && "grid h-48 place-items-center")}>
                          {shots[r.id] ? <a href={shots[r.id]!} target="_blank" rel="noreferrer"><img src={shots[r.id]!} alt="Screenshot sent with the report" className="w-full" /></a> : <span className="text-[12px] text-foreground-muted">{r.id in shots ? "Screenshot unavailable" : "Loading screenshot…"}</span>}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
