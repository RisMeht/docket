"use client";

import { useMemo, useState } from "react";
import { Download, Search, Send, Megaphone } from "@/components/icons";
import { Chip, Dot, Empty, Initials, Segmented, minutes, pageName, timeAgo } from "@/components/admin/ui";
import { useAnalytics, useOverview, type AdminUserRow } from "@/components/admin/data";
import { cn } from "@/lib/utils";

type Filter = "all" | "online" | "today" | "week" | "dormant" | "no_canvas" | "never";
type Sort = "lastSeen" | "minutes7" | "streak" | "createdAt" | "name";

const FILTERS: { id: Filter; label: string; test: (u: AdminUserRow) => boolean }[] = [
  { id: "all", label: "Everyone", test: () => true },
  { id: "online", label: "Online", test: (u) => !!u.online },
  { id: "today", label: "Today", test: (u) => u.activeToday },
  { id: "week", label: "This week", test: (u) => !!u.lastSeen && Date.now() - new Date(u.lastSeen).getTime() < 7 * 86400_000 },
  { id: "dormant", label: "Dormant 14d+", test: (u) => !u.lastSeen || Date.now() - new Date(u.lastSeen).getTime() > 14 * 86400_000 },
  { id: "no_canvas", label: "No Canvas", test: (u) => !u.canvas },
  { id: "never", label: "Never used", test: (u) => u.totalOpens === 0 },
];

export function UsersSection({ openUser, onBulk }: { openUser: (id: string) => void; onBulk: (kind: "message" | "broadcast", ids: string[]) => void }) {
  const { data } = useAnalytics();
  const { data: ov } = useOverview();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("lastSeen");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const users = useMemo(() => data?.users ?? [], [data]);
  const tags = useMemo(() => ov?.tags ?? {}, [ov]);

  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter)!;
    const needle = q.trim().toLowerCase();
    const list = users.filter((u) => f.test(u) && (!needle || u.name.toLowerCase().includes(needle) || u.email.toLowerCase().includes(needle) || (tags[u.id] ?? []).some((t) => t.toLowerCase().includes(needle))));
    const t = (d: string | null) => (d ? new Date(d).getTime() : 0);
    return list.sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : sort === "createdAt" ? t(b.createdAt) - t(a.createdAt) : sort === "lastSeen" ? t(b.lastSeen) - t(a.lastSeen) : (b[sort] as number) - (a[sort] as number)
    );
  }, [users, filter, q, sort, tags]);

  function exportCsv() {
    const head = ["name", "email", "joined", "last seen", "last page", "minutes 7d", "opens 7d", "active days 30d", "streak", "canvas", "assignments", "completed", "tasks", "notes"];
    const rows = shown.map((u) => [u.name, u.email, u.createdAt.slice(0, 10), u.lastSeen ?? "", u.lastPath ?? "", u.minutes7, u.opens7, u.activeDays30, u.streak, u.canvas ?? "", u.assignments, u.completed, u.tasks, u.notes]);
    const csv = [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `docket-students-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  const all = shown.length > 0 && shown.every((u) => picked.has(u.id));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="glass-field flex h-10 min-w-[240px] flex-1 items-center gap-2 rounded-full px-4">
          <Search className="size-4 text-foreground-subtle" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or tag" className="flex-1 bg-transparent text-[14px] outline-none placeholder:text-foreground-subtle" />
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="glass-field h-10 rounded-full px-4 text-[13px] outline-none">
          <option value="lastSeen">Last seen</option>
          <option value="minutes7">Time this week</option>
          <option value="streak">Streak</option>
          <option value="createdAt">Newest</option>
          <option value="name">Name</option>
        </select>
        <button onClick={exportCsv} className="glass-control flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold text-foreground">
          <Download className="size-4" /> CSV
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const n = users.filter(f.test).length;
          return (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn("rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors", filter === f.id ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}
            >
              {f.label} <span className="opacity-60">{n}</span>
            </button>
          );
        })}
      </div>

      {picked.size > 0 && (
        <div className="sticky top-3 z-20 flex items-center gap-2 rounded-full bg-foreground px-4 py-2 text-[13px] text-background shadow-xl">
          <b>{picked.size} selected</b>
          <button onClick={() => onBulk("message", [...picked])} className="ml-auto flex items-center gap-1.5 rounded-full bg-background/15 px-3 py-1 font-semibold hover:bg-background/25">
            <Send className="size-3.5" /> Message
          </button>
          <button onClick={() => onBulk("broadcast", [...picked])} className="flex items-center gap-1.5 rounded-full bg-background/15 px-3 py-1 font-semibold hover:bg-background/25">
            <Megaphone className="size-3.5" /> Pop-up
          </button>
          <button onClick={() => setPicked(new Set())} className="rounded-full px-2 py-1 opacity-70 hover:opacity-100">
            Clear
          </button>
        </div>
      )}

      {!data ? (
        <div className="h-64 animate-pulse rounded-[20px] bg-overlay-hover" />
      ) : shown.length === 0 ? (
        <Empty>No students match.</Empty>
      ) : (
        <div className="admin-card overflow-hidden rounded-[20px] border border-border/70 bg-surface shadow-[var(--shadow-sm)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[13px]">
              <thead className="border-b border-border text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground-subtle">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input type="checkbox" checked={all} onChange={() => setPicked(all ? new Set() : new Set(shown.map((u) => u.id)))} />
                  </th>
                  <th className="py-3 pr-3">Student</th>
                  <th className="py-3 pr-3">Last seen</th>
                  <th className="py-3 pr-3">This week</th>
                  <th className="py-3 pr-3">Streak</th>
                  <th className="py-3 pr-3">Canvas</th>
                  <th className="py-3 pr-3">Work</th>
                  <th className="py-3 pr-4">Joined</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((u) => (
                  <tr key={u.id} onClick={() => openUser(u.id)} className={cn("cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-overlay-hover", !u.isActive && "opacity-50")}>
                    <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={picked.has(u.id)}
                        onChange={() =>
                          setPicked((cur) => {
                            const next = new Set(cur);
                            if (next.has(u.id)) next.delete(u.id);
                            else next.add(u.id);
                            return next;
                          })
                        }
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="flex items-center gap-3">
                        <Initials name={u.name} />
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 font-semibold text-foreground">
                            {u.name} <Dot state={u.online} />
                            {(tags[u.id] ?? []).slice(0, 2).map((t) => (
                              <Chip key={t} tone="accent">
                                {t}
                              </Chip>
                            ))}
                            {!u.isActive && <Chip tone="bad">deactivated</Chip>}
                          </span>
                          <span className="block text-[12px] text-foreground-muted">{u.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="block font-medium text-foreground">{timeAgo(u.lastSeen)}</span>
                      <span className="block text-[12px] text-foreground-muted">{pageName(u.lastPath)}</span>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">
                      <span className="block font-medium text-foreground">{minutes(u.minutes7)}</span>
                      <span className="block text-[12px] text-foreground-muted">{u.opens7} opens</span>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{u.streak ? `🔥 ${u.streak}` : "—"}</td>
                    <td className="py-2.5 pr-3">{u.canvas ? <Chip tone="good">{u.canvas}</Chip> : <Chip tone="warn">none</Chip>}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                      {u.completed}/{u.assignments} done · {u.tasks} tasks
                    </td>
                    <td className="py-2.5 pr-4 text-foreground-muted">{new Date(u.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export { Segmented };
