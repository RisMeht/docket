"use client";

import { Smartphone, LayoutDashboard } from "@/components/icons";
import { Card, Chip, Empty, Initials, pageName, timeAgo } from "@/components/admin/ui";
import { useAnalytics } from "@/components/admin/data";

/** Everyone with Docket open right now, by person, live. */
export function LiveSection({ openUser }: { openUser: (id: string) => void }) {
  const { data } = useAnalytics();
  const users = data?.users ?? [];
  const tabs = data?.live.list ?? [];
  const people = [...new Set(tabs.map((t) => t.email))].map((email) => {
    const mine = tabs.filter((t) => t.email === email);
    const row = users.find((u) => u.email === email);
    const active = mine.filter((t) => !t.idle);
    return { email, name: mine[0].name, id: row?.id, tabs: mine, active: active.length > 0, since: mine.reduce((a, t) => (t.since < a ? t.since : a), mine[0].since), row };
  });
  people.sort((a, b) => Number(b.active) - Number(a.active));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-foreground-muted">
        <span className="relative flex size-2.5">
          <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60" />
          <span className="relative size-2.5 rounded-full bg-success" />
        </span>
        Live · updates every 15 seconds · {people.filter((p) => p.active).length} active, {people.filter((p) => !p.active).length} idle
      </div>
      {people.length === 0 ? (
        <Empty>Nobody has Docket open right now.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {people.map((p) => (
            <Card key={p.email} className="transition-transform hover:-translate-y-0.5">
              <button onClick={() => p.id && openUser(p.id)} className="flex w-full items-start gap-3 text-left">
                <span className="relative">
                  <Initials name={p.name} className="size-11 text-[14px]" />
                  <span className={`absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-surface ${p.active ? "bg-success" : "bg-warning"}`} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-foreground">{p.name}</span>
                  <span className="block truncate text-[12px] text-foreground-muted">{p.email}</span>
                  <span className="mt-2 flex flex-wrap gap-1">
                    <Chip tone={p.active ? "good" : "warn"}>{p.active ? "Active" : "Idle"}</Chip>
                    <Chip>here since {timeAgo(p.since).replace(" ago", "")}</Chip>
                    {p.row?.streak ? <Chip tone="warn">🔥 {p.row.streak} day streak</Chip> : null}
                  </span>
                </span>
              </button>
              <ul className="mt-3 flex flex-col gap-1 border-t border-border pt-3">
                {p.tabs.map((t) => (
                  <li key={t.tabId} className="flex items-center gap-2 text-[12.5px]">
                    {t.device === "mobile" ? <Smartphone className="size-3.5 text-foreground-subtle" /> : <LayoutDashboard className="size-3.5 text-foreground-subtle" />}
                    <span className="font-medium text-foreground">{pageName(t.path)}</span>
                    <span className="ml-auto text-foreground-subtle">{t.idle ? "idle" : timeAgo(t.lastSeenAt)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
