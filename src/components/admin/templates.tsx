"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Lightbulb, Trash2 } from "@/components/icons";
import { MarkIcon } from "@/components/broadcasts";
import { Empty } from "@/components/admin/ui";
import { audienceLabel } from "@/components/admin/compose";
import { audienceToDraft, handOff } from "@/components/admin/compose-store";
import { BUILT_IN, GROUPS, type Group, type SavedTemplate, type Template } from "@/lib/broadcast-templates";
import { DEFAULT_DESIGN, TONE_COLOR } from "@/lib/broadcast-design";
import { broadcastIdeas } from "@/lib/broadcast-ideas";
import { RELEASES } from "@/lib/changelog";
import { plainText } from "@/lib/rich-text";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<string, string> = { note: "Notification", banner: "Banner", popup: "Pop-up", urgent: "Urgent", review: "Review", rate: "Rating check-in", invite: "Invite push" };

/** Templates: ideas worth sending today, the admin's own saved messages,
 * and the built-in set. Tapping one opens Compose with it filled in. */
export function TemplatesSection({ go }: { go: (id: string) => void }) {
  const { data, mutate } = useSWR<{ templates: SavedTemplate[] }>("/api/admin/templates", fetcher, { revalidateOnFocus: false });
  const { data: counts } = useSWR<{ counts: Record<string, number> }>("/api/admin/broadcasts/audiences", fetcher, { revalidateOnFocus: false });
  const { data: sent } = useSWR<{ broadcasts: { kind: string; title: string; createdAt: string }[] }>("/api/admin/broadcasts", fetcher, { revalidateOnFocus: false });
  const [group, setGroup] = useState<Group | "all">("all");
  const [now] = useState(() => new Date());
  const ideas = sent && counts ? broadcastIdeas({ now, counts: counts.counts, sent: sent.broadcasts, latestVersion: RELEASES[0].version }) : [];

  function applyBuiltIn(t: Template) {
    handOff({ kind: t.kind, title: t.title, body: t.body, ctaLabel: t.ctaLabel, cta: t.cta, ...audienceToDraft(t.audience), push: !!t.push, duration: t.duration ?? "3d", design: { ...DEFAULT_DESIGN, mark: t.mark, tone: t.kind === "urgent" ? "important" : "docket" } });
    go("broadcasts");
  }
  function applySaved(t: SavedTemplate) {
    handOff({ kind: t.kind, title: t.title, body: t.body, ctaLabel: t.ctaLabel, cta: t.cta, ...audienceToDraft(t.audience), push: t.push, duration: t.duration, design: t.design ?? DEFAULT_DESIGN });
    go("broadcasts");
  }
  async function remove(id: string) {
    const templates = (data?.templates ?? []).filter((t) => t.id !== id);
    const res = await fetch("/api/admin/templates", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ templates }) });
    if (!res.ok) return toast.error("Couldn't remove it");
    void mutate({ templates }, { revalidate: false });
  }

  const builtIn = BUILT_IN.filter((t) => group === "all" || t.group === group);
  return (
    <div className="flex flex-col gap-6">
      {ideas.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 px-1 text-[15px] font-semibold text-foreground">
            <Lightbulb className="size-4 text-accent" /> Worth sending today
          </h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {ideas.map((i) => {
              const t = BUILT_IN.find((x) => x.id === i.template);
              if (!t) return null;
              return (
                <button key={i.template} onClick={() => applyBuiltIn(t)} className="admin-card flex flex-col gap-1 rounded-[18px] p-4 text-left">
                  <span className="text-[15px] font-semibold text-foreground">{t.label}</span>
                  <span className="text-[13px] leading-snug text-foreground-muted">{i.reason}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 px-1 text-[15px] font-semibold text-foreground">Yours</h2>
        {!data ? (
          <div className="lg-skeleton h-24 rounded-[18px]" />
        ) : data.templates.length === 0 ? (
          <Empty>Messages you save from Compose show up here, with their look, button and audience.</Empty>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {data.templates.map((t) => (
              <div key={t.id} className="admin-card group relative rounded-[18px]">
                <TemplateCard mark={t.design?.mark ?? "megaphone"} tone={TONE_COLOR[t.design?.tone ?? "docket"]} title={t.label} line={t.title || plainText(t.body)} meta={`${KIND_LABEL[t.kind]} · ${audienceLabel(t.audience)}`} onClick={() => applySaved(t)} />
                <button onClick={() => void remove(t.id)} aria-label={`Remove ${t.label}`} className="absolute right-2 top-2 grid size-9 place-items-center rounded-full text-foreground-subtle hover:bg-overlay-hover hover:text-danger">
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-2 flex flex-col gap-2 px-1 sm:flex-row sm:items-center">
          <h2 className="text-[15px] font-semibold text-foreground">Built in</h2>
          <div className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5 sm:mx-0 sm:ml-auto sm:px-0">
            {[{ id: "all" as const, label: "All" }, ...GROUPS].map((g) => (
              <button key={g.id} onClick={() => setGroup(g.id)} aria-pressed={group === g.id} className={cn("h-8 shrink-0 rounded-full px-3 text-[13px] font-semibold", group === g.id ? "bg-foreground text-background" : "admin-field text-foreground")}>
                {g.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {builtIn.map((t) => (
            <div key={t.id} className="admin-card rounded-[18px]">
              <TemplateCard mark={t.mark} tone={TONE_COLOR[t.kind === "urgent" ? "important" : "docket"]} title={t.label} line={t.hint} meta={`${KIND_LABEL[t.kind]} · ${audienceLabel(t.audience)}`} onClick={() => applyBuiltIn(t)} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function TemplateCard({ mark, tone, title, line, meta, onClick }: { mark: Parameters<typeof MarkIcon>[0]["mark"]; tone: string; title: string; line: string; meta: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-start gap-3 rounded-[18px] p-4 pr-12 text-left">
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px]" style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: tone }}>
        <MarkIcon mark={mark} className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-foreground">{title}</span>
        <span className="line-clamp-2 text-[13px] leading-snug text-foreground-muted">{line}</span>
        <span className="mt-1 block truncate text-[12px] text-foreground-subtle">{meta}</span>
      </span>
    </button>
  );
}
