"use client";

import { useMemo, useState } from "react";
import { Bookmark, Check, ChevronDown, Download, Megaphone, Search, Send, X } from "@/components/icons";
import { Chip, Dot, Empty, Initials, minutes, timeAgo } from "@/components/admin/ui";
import { useAnalytics, usePrefs, type AdminUserRow } from "@/components/admin/data";
import { DEFAULT_FILTER, type DirectoryFilter } from "@/lib/admin-prefs";
import { cn } from "@/lib/utils";

/* The Directory: everyone on Docket, with saved views (stored in
   admin prefs), filters that combine, sorting, and bulk actions. A
   table on desktop, tappable rows on phones. */

const DAY = 86400_000;
const STATUS: { id: DirectoryFilter["status"]; label: string; test: (u: AdminUserRow, now: number) => boolean }[] = [
  { id: "all", label: "Any activity", test: () => true },
  { id: "online", label: "Online now", test: (u) => !!u.online },
  { id: "active", label: "Active this week", test: (u, now) => !!u.lastSeen && now - Date.parse(u.lastSeen) < 7 * DAY },
  { id: "new", label: "Joined this week", test: (u, now) => now - Date.parse(u.createdAt) < 7 * DAY },
  { id: "quiet", label: "Gone quiet", test: (u, now) => u.isActive && u.totalOpens > 0 && (!u.lastSeen || now - Date.parse(u.lastSeen) >= 7 * DAY) },
  { id: "never", label: "Never opened", test: (u) => u.totalOpens === 0 },
  { id: "inactive", label: "Deactivated", test: (u) => !u.isActive },
];
const CANVAS: { id: DirectoryFilter["canvas"]; label: string; test: (u: AdminUserRow) => boolean }[] = [
  { id: "any", label: "Any Canvas", test: () => true },
  { id: "connected", label: "Canvas working", test: (u) => !!u.canvas && !u.canvasBroken },
  { id: "broken", label: "Canvas failing", test: (u) => u.canvasBroken },
  { id: "none", label: "No Canvas", test: (u) => !u.canvas },
];
const SORTS: { id: DirectoryFilter["sort"]; label: string }[] = [
  { id: "recent", label: "Last seen" },
  { id: "name", label: "Name" },
  { id: "joined", label: "Newest" },
  { id: "minutes", label: "Time this week" },
  { id: "streak", label: "Streak" },
  { id: "done", label: "Work done" },
];

const t = (d: string | null) => (d ? Date.parse(d) : 0);
function compare(sort: DirectoryFilter["sort"]) {
  return (a: AdminUserRow, b: AdminUserRow) =>
    sort === "name" ? a.name.localeCompare(b.name)
    : sort === "joined" ? t(b.createdAt) - t(a.createdAt)
    : sort === "minutes" ? b.minutes7 - a.minutes7
    : sort === "streak" ? b.streak - a.streak
    : sort === "done" ? b.completed - a.completed
    : t(b.lastSeen) - t(a.lastSeen);
}
function matches(f: DirectoryFilter, now: number) {
  const s = STATUS.find((x) => x.id === f.status)!;
  const c = CANVAS.find((x) => x.id === f.canvas)!;
  const needle = f.q.trim().toLowerCase();
  return (u: AdminUserRow) => s.test(u, now) && c.test(u) && (!needle || u.name.toLowerCase().includes(needle) || u.email.toLowerCase().includes(needle));
}
const same = (a: DirectoryFilter, b: DirectoryFilter) => a.q.trim() === b.q.trim() && a.status === b.status && a.canvas === b.canvas && a.sort === b.sort;

function exportCsv(list: AdminUserRow[]) {
  const head = ["name", "email", "joined", "last seen", "minutes 7d", "opens 7d", "active days 30d", "streak", "canvas", "canvas failing", "assignments", "completed", "tasks", "notes", "active"];
  const rows = list.map((u) => [u.name, u.email, u.createdAt.slice(0, 10), u.lastSeen ?? "", u.minutes7, u.opens7, u.activeDays30, u.streak, u.canvas ?? "", u.canvasBroken ? "yes" : "", u.assignments, u.completed, u.tasks, u.notes, u.isActive ? "yes" : "no"]);
  const csv = [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = `docket-students-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function UsersSection({ openUser, onBulk }: { openUser: (id: string) => void; onBulk: (kind: "message" | "broadcast", ids: string[]) => void }) {
  const { data } = useAnalytics();
  const { prefs, save } = usePrefs();
  const [filter, setFilter] = useState<DirectoryFilter>(DEFAULT_FILTER);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [selecting, setSelecting] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const users = useMemo(() => data?.users ?? [], [data]);
  const shown = useMemo(() => users.filter(matches(filter, now)).sort(compare(filter.sort)), [users, filter, now]);
  const compact = prefs.density === "compact";

  const active = prefs.views.find((v) => same(v.filter, filter));
  const isDefault = same(filter, DEFAULT_FILTER);
  const set = (patch: Partial<DirectoryFilter>) => setFilter((f) => ({ ...f, ...patch }));
  const toggle = (id: string) =>
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allPicked = shown.length > 0 && shown.every((u) => picked.has(u.id));
  const pickedRows = users.filter((u) => picked.has(u.id));
  const clear = () => {
    setPicked(new Set());
    setSelecting(false);
  };

  function saveView() {
    const name = (naming ?? "").trim();
    if (!name) return;
    const id = `v${Date.now().toString(36)}`;
    void save({ ...prefs, views: [...prefs.views, { id, name, filter: { ...filter, q: filter.q.trim() } }].slice(-20) });
    setNaming(null);
  }
  function removeView(id: string) {
    void save({ ...prefs, views: prefs.views.filter((v) => v.id !== id) });
    setFilter(DEFAULT_FILTER);
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Saved views */}
      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <ViewPill on={isDefault} onClick={() => setFilter(DEFAULT_FILTER)} label="Everyone" n={users.length} />
        {prefs.views.map((v) => (
          <ViewPill key={v.id} on={active?.id === v.id} onClick={() => setFilter(v.filter)} label={v.name} n={users.filter(matches(v.filter, now)).length} onRemove={active?.id === v.id ? () => removeView(v.id) : undefined} />
        ))}
        {!isDefault && !active && naming === null && (
          <button onClick={() => setNaming("")} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-accent hover:bg-overlay-hover">
            <Bookmark className="size-3.5" /> Save view
          </button>
        )}
        {naming !== null && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveView();
            }}
            className="admin-input flex h-8 shrink-0 items-center gap-1 rounded-full pl-3 pr-1"
          >
            <input autoFocus value={naming} onChange={(e) => setNaming(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setNaming(null)} maxLength={40} placeholder="Name this view" className="w-36 bg-transparent text-[13px] outline-none" />
            <button type="submit" aria-label="Save view" disabled={!naming.trim()} className="grid size-6 place-items-center rounded-full bg-foreground text-background disabled:opacity-40">
              <Check className="size-3.5" />
            </button>
            <button type="button" aria-label="Cancel" onClick={() => setNaming(null)} className="grid size-6 place-items-center rounded-full text-foreground-subtle">
              <X className="size-3.5" />
            </button>
          </form>
        )}
      </div>

      {/* Search and filters */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <label className="admin-input flex h-10 flex-1 items-center gap-2 rounded-full px-4">
          <Search className="size-4 shrink-0 text-foreground-subtle" />
          <input value={filter.q} onChange={(e) => set({ q: e.target.value })} type="search" placeholder="Search name or email" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-foreground-subtle" />
        </label>
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <Pick value={filter.status} on={filter.status !== "all"} onChange={(v) => set({ status: v })} options={STATUS} />
          <Pick value={filter.canvas} on={filter.canvas !== "any"} onChange={(v) => set({ canvas: v })} options={CANVAS} />
          <Pick value={filter.sort} prefix="Sort: " onChange={(v) => set({ sort: v })} options={SORTS} />
          <button
            onClick={() => void save({ ...prefs, density: compact ? "comfortable" : "compact" })}
            className="admin-field hidden h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold text-foreground lg:block"
            aria-pressed={compact}
          >
            {compact ? "Compact" : "Comfortable"}
          </button>
          <button onClick={() => exportCsv(shown)} className="admin-field flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground">
            <Download className="size-3.5" /> CSV
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 px-1 text-[13px] text-foreground-muted">
        <span className="tabular-nums">
          {data ? `${shown.length} ${shown.length === 1 ? "student" : "students"}` : "Loading"}
          {!isDefault && data ? ` of ${users.length}` : ""}
        </span>
        {!isDefault && (
          <button onClick={() => setFilter(DEFAULT_FILTER)} className="font-semibold text-accent">
            Reset
          </button>
        )}
        <button onClick={() => (selecting ? clear() : setSelecting(true))} className="ml-auto font-semibold text-accent lg:hidden">
          {selecting ? "Done" : "Select"}
        </button>
      </div>

      {!data ? (
        <div className="lg-skeleton h-72 rounded-[18px]" />
      ) : shown.length === 0 ? (
        <Empty>No one matches this view. Try a different filter, or reset.</Empty>
      ) : (
        <>
          {/* Desktop table */}
          <div className="admin-card hidden overflow-hidden rounded-[18px] lg:block">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-[var(--admin-line)] text-[12px] font-medium text-foreground-subtle">
                <tr>
                  <th className="w-11 py-2.5 pl-4">
                    <Box on={allPicked} label="Select all" onClick={() => setPicked(allPicked ? new Set() : new Set(shown.map((u) => u.id)))} />
                  </th>
                  <th className="py-2.5 pr-3 font-medium">Student</th>
                  <th className="py-2.5 pr-3 font-medium">Last seen</th>
                  <th className="py-2.5 pr-3 font-medium">This week</th>
                  <th className="py-2.5 pr-3 font-medium">Streak</th>
                  <th className="py-2.5 pr-3 font-medium">Canvas</th>
                  <th className="py-2.5 pr-3 font-medium">Work done</th>
                  <th className="py-2.5 pr-4 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((u) => (
                  <tr key={u.id} onClick={() => openUser(u.id)} className={cn("admin-row cursor-pointer border-b border-[var(--admin-line)] last:border-0", !u.isActive && "opacity-55")}>
                    <td className="pl-4" onClick={(e) => e.stopPropagation()}>
                      <Box on={picked.has(u.id)} label={`Select ${u.name}`} onClick={() => toggle(u.id)} />
                    </td>
                    <td className={cn("pr-3", compact ? "py-1.5" : "py-2.5")}>
                      <span className="flex items-center gap-3">
                        {!compact && <Initials name={u.name} />}
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 font-semibold text-foreground">
                            <span className="truncate">{u.name}</span> <Dot state={u.online} />
                            {!u.isActive && <Chip tone="bad">Deactivated</Chip>}
                          </span>
                          <span className="block truncate text-[12px] text-foreground-muted">{u.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className="pr-3 text-foreground">{timeAgo(u.lastSeen)}</td>
                    <td className="pr-3 tabular-nums">
                      <span className="text-foreground">{minutes(u.minutes7)}</span>
                      {!compact && <span className="block text-[12px] text-foreground-muted">{u.opens7} opens</span>}
                    </td>
                    <td className="pr-3 tabular-nums text-foreground">{u.streak ? `${u.streak}d` : "–"}</td>
                    <td className="pr-3"><CanvasChip u={u} /></td>
                    <td className="pr-3 tabular-nums text-foreground-muted">
                      {u.completed} of {u.assignments}
                    </td>
                    <td className="pr-4 text-foreground-muted">{new Date(u.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone list */}
          <div className="admin-card overflow-hidden rounded-[18px] lg:hidden">
            {shown.map((u) => (
              <button
                key={u.id}
                onClick={() => (selecting ? toggle(u.id) : openUser(u.id))}
                className={cn("admin-row flex w-full items-center gap-3 border-b border-[var(--admin-line)] px-4 py-3 text-left last:border-0", !u.isActive && "opacity-55")}
              >
                {selecting && <Box on={picked.has(u.id)} label={`Select ${u.name}`} />}
                <Initials name={u.name} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground">
                    <span className="truncate">{u.name}</span> <Dot state={u.online} />
                  </span>
                  <span className="block truncate text-[13px] text-foreground-muted">
                    {u.online ? "In Docket now" : `Seen ${timeAgo(u.lastSeen)}`} · {minutes(u.minutes7)} this week
                  </span>
                </span>
                <span className="shrink-0"><CanvasChip u={u} short /></span>
              </button>
            ))}
          </div>
        </>
      )}

      {picked.size > 0 && (
        <div className="fixed inset-x-3 bottom-[calc(60px+var(--sab,env(safe-area-inset-bottom)))] z-30 flex items-center gap-1 rounded-full bg-foreground py-1.5 pl-4 pr-1.5 text-[13px] text-background shadow-xl lg:sticky lg:inset-x-auto lg:bottom-4 lg:self-center">
          <b className="mr-auto whitespace-nowrap tabular-nums lg:mr-3">{picked.size} selected</b>
          <BulkButton onClick={() => onBulk("message", [...picked])} icon={<Send className="size-3.5" />} label="Message" />
          <BulkButton onClick={() => onBulk("broadcast", [...picked])} icon={<Megaphone className="size-3.5" />} label="Notify" />
          <BulkButton onClick={() => exportCsv(pickedRows)} icon={<Download className="size-3.5" />} label="CSV" short />
          <button onClick={clear} aria-label="Clear selection" className="grid size-8 place-items-center rounded-full opacity-70 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function ViewPill({ on, onClick, label, n, onRemove }: { on: boolean; onClick: () => void; label: string; n: number; onRemove?: () => void }) {
  return (
    <span className={cn("flex h-8 shrink-0 items-center rounded-full text-[13px] font-semibold", on ? "bg-foreground text-background" : "admin-field text-foreground")}>
      <button onClick={onClick} aria-pressed={on} className={cn("h-full pl-3", onRemove ? "pr-1" : "pr-3")}>
        {label} <span className="tabular-nums opacity-55">{n}</span>
      </button>
      {onRemove && (
        <button onClick={onRemove} aria-label={`Delete view ${label}`} className="grid h-full w-7 place-items-center opacity-60 hover:opacity-100">
          <X className="size-3.5" />
        </button>
      )}
    </span>
  );
}

function Pick<T extends string>({ value, options, onChange, on, prefix = "" }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; on?: boolean; prefix?: string }) {
  return (
    <span className={cn("relative flex h-9 shrink-0 items-center rounded-full", on ? "bg-foreground text-background" : "admin-field text-foreground")}>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="h-full cursor-pointer appearance-none rounded-full bg-transparent pl-3.5 pr-8 text-[13px] font-semibold outline-none">
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {prefix}
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 size-3.5 opacity-60" />
    </span>
  );
}

function Box({ on, label, onClick }: { on: boolean; label: string; onClick?: () => void }) {
  const cls = cn("grid size-[18px] shrink-0 place-items-center rounded-[6px] border transition-colors", on ? "border-accent bg-accent text-white" : "border-[color-mix(in_srgb,var(--foreground)_25%,transparent)]");
  const mark = on && <Check className="size-3" strokeWidth={3} />;
  if (!onClick) return <span className={cls} aria-hidden>{mark}</span>;
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} onClick={onClick} className={cls}>
      {mark}
    </button>
  );
}

function CanvasChip({ u, short }: { u: AdminUserRow; short?: boolean }) {
  if (u.canvasBroken) return <Chip tone="bad">{short ? "Sync failing" : "Failing"}</Chip>;
  if (u.canvas) return short ? null : <Chip tone="good">{u.canvas === "extension" ? "Extension" : "Connected"}</Chip>;
  return <Chip tone="warn">{short ? "No Canvas" : "None"}</Chip>;
}

function BulkButton({ onClick, icon, label, short }: { onClick: () => void; icon: React.ReactNode; label: string; short?: boolean }) {
  return (
    <button onClick={onClick} aria-label={label} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-background/15 px-3 font-semibold hover:bg-background/25">
      {icon} <span className={cn(short && "hidden sm:inline")}>{label}</span>
    </button>
  );
}
