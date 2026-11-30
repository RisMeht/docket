"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { AlertTriangle, Bell, Bold, Check, ChevronDown, Eye, Italic, LayoutDashboard, Lightbulb, Link2, List, ListOrdered, Mail, Megaphone, Gift, Save, Search, Send, Smartphone, Star, X } from "@/components/admin/compose-icons";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ReviewCard } from "@/components/review-card";
import { BannerStrip, MarkIcon, NoteRow, PopupCard, type BroadcastItem } from "@/components/broadcasts";
import { RichText } from "@/lib/rich-text";
import { Initials } from "@/components/admin/ui";
import { useAnalytics } from "@/components/admin/data";
import { CTA_ACTIONS, CTA_PAGES } from "@/lib/cta-actions";
import { MARKS, TONES, TONE_COLOR, type Design } from "@/lib/broadcast-design";
import { ACTIVITY, CANVAS, JOINED, METHOD, describeRule, ruleSpec, type AudienceRule } from "@/lib/audience-rules";
import { BUILT_IN, DURATIONS, type SavedTemplate } from "@/lib/broadcast-templates";
import { EMPTY_DRAFT, audienceToDraft, takeHandOff, type ComposeKind, type Draft, type StartPreset } from "@/components/admin/compose-store";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ---------- What each format is ---------- */

const FORMATS: { id: ComposeKind; label: string; hint: string; icon: typeof Bell }[] = [
  { id: "note", label: "Notification", hint: "In their bell, with a quiet heads-up", icon: Bell },
  { id: "banner", label: "Banner", hint: "A strip at the top until closed", icon: LayoutDashboard },
  { id: "popup", label: "Pop-up", hint: "A window they see once", icon: Megaphone },
  { id: "message", label: "Message", hint: "Private, they can reply", icon: Mail },
  { id: "urgent", label: "Urgent", hint: "Red, can't be closed", icon: AlertTriangle },
  { id: "rate", label: "Rating check-in", hint: "1 to 5 and a wish, must answer", icon: Lightbulb },
  { id: "review", label: "Review", hint: "Stars and a comment", icon: Star },
  { id: "invite", label: "Invite push", hint: "Leaderboard and a boost", icon: Gift },
];
const PRIMARY_FORMATS = 5;
const isRating = (k: ComposeKind) => k === "review" || k === "rate";
const hasLook = (k: ComposeKind) => k === "note" || k === "banner" || k === "popup";
const hasButton = (k: ComposeKind) => !isRating(k) && k !== "message";
const hasTiming = (k: ComposeKind) => k !== "message";

const QUICK = [
  { id: "all", label: "Everyone" },
  { id: "active7", label: "Active this week" },
  { id: "dormant14", label: "Gone quiet" },
  { id: "never_used", label: "Never opened it" },
  { id: "no_canvas", label: "No Canvas yet" },
  { id: "canvas_stale", label: "Canvas needs a fix" },
];
const PAGE_OPTIONS = [...CTA_PAGES, { id: "/settings?tab=connections", label: "Settings, Connections" }];
const START: { id: StartPreset; label: string }[] = [
  { id: "now", label: "Now" },
  { id: "tonight", label: "Tonight, 6 pm" },
  { id: "tomorrow", label: "Tomorrow, 8 am" },
  { id: "custom", label: "Pick a time" },
];

/** Read at click time, never during render. */
const nowMs = () => Date.now();

function startFor(preset: StartPreset, custom: string): Date | null {
  const d = new Date();
  if (preset === "now") return null;
  if (preset === "tonight") {
    d.setHours(18, 0, 0, 0);
    if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
    return d;
  }
  if (preset === "tomorrow") {
    d.setDate(d.getDate() + 1);
    d.setHours(8, 0, 0, 0);
    return d;
  }
  return custom ? new Date(custom) : null;
}
const ctaKindOf = (cta: string) => (!cta ? "none" : cta.startsWith("docket:") ? "action" : cta.startsWith("/") ? "page" : "link");
export const audienceSpec = (d: Draft, picked = d.picked) => (d.audMode === "picked" ? `users:${picked.join(",")}` : d.audMode === "rule" ? ruleSpec(d.rule) : d.quick);
export function audienceLabel(spec: string): string {
  if (spec.startsWith("users:")) {
    const n = spec.slice(6).split(",").filter(Boolean).length;
    return `${n} picked ${n === 1 ? "student" : "students"}`;
  }
  const a = audienceToDraft(spec);
  if (a.audMode === "rule") return describeRule(a.rule);
  return QUICK.find((q) => q.id === spec)?.label ?? spec;
}

/**
 * The composer. One place to write anything that reaches students: pick a
 * format, write it (with light formatting), choose how it looks, who gets
 * it and when. The preview on the right is the real student component, so
 * what you see is exactly what lands. Nothing goes out without a review
 * step that names the format, the audience and how many people it reaches.
 */
export function ComposeSection({ preset, go }: { preset: string[] | null; go: (id: string) => void }) {
  const [d, setD] = useState<Draft>(() => {
    const handed = takeHandOff();
    if (handed) return handed;
    let fromSession: Draft | null = null;
    try {
      const t = sessionStorage.getItem("docket-admin-template");
      if (t) {
        sessionStorage.removeItem("docket-admin-template");
        const found = BUILT_IN.find((x) => x.id === t);
        if (found) fromSession = { ...EMPTY_DRAFT, kind: found.kind, title: found.title, body: found.body, ctaLabel: found.ctaLabel, cta: found.cta, ...audienceToDraft(found.audience), push: !!found.push, duration: found.duration ?? EMPTY_DRAFT.duration, design: { ...EMPTY_DRAFT.design, mark: found.mark } };
      }
    } catch {}
    if (fromSession) return fromSession;
    return preset?.length ? { ...EMPTY_DRAFT, kind: "message", audMode: "picked", picked: preset } : EMPTY_DRAFT;
  });
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const setDesign = <K extends keyof Design>(k: K, v: Design[K]) => setD((x) => ({ ...x, design: { ...x.design, [k]: v } }));
  const editing = !!d.editId;

  const { data: counts } = useSWR<{ counts: Record<string, number> }>("/api/admin/broadcasts/audiences", fetcher, { revalidateOnFocus: false });
  const ruleKey = d.audMode === "rule" ? `/api/admin/broadcasts/audiences?spec=${encodeURIComponent(ruleSpec(d.rule))}` : null;
  const { data: ruleCount } = useSWR<{ count: number }>(ruleKey, fetcher, { revalidateOnFocus: false, keepPreviousData: true });
  const reach = d.audMode === "picked" ? d.picked.length : d.audMode === "rule" ? ruleCount?.count : counts?.counts[d.quick];

  const [sending, setSending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [showAll, setShowAll] = useState(FORMATS.findIndex((f) => f.id === d.kind) >= PRIMARY_FORMATS);

  const startsAt = startFor(d.start, d.customStart);
  const dur = DURATIONS.find((x) => x.id === d.duration)!;
  const [openedAt] = useState(() => Date.now());
  const endsAt = dur.ms ? new Date((startsAt?.getTime() ?? openedAt) + dur.ms) : null;
  const ctaUrl = d.kind === "invite" ? "/invite" : hasButton(d.kind) && d.ctaLabel.trim() && d.cta ? d.cta : null;
  const item: BroadcastItem = {
    id: "preview",
    kind: d.kind === "message" ? "popup" : d.kind,
    title: d.title || (d.kind === "note" ? "Your headline" : "Your headline"),
    body: d.body || (d.kind === "popup" ? "What you want them to know, in a sentence or two." : ""),
    ctaLabel: d.kind === "invite" ? d.ctaLabel || "Invite friends" : ctaUrl ? d.ctaLabel : null,
    ctaUrl,
    dismissible: d.kind !== "urgent" && d.kind !== "rate",
    endsAt,
    design: hasLook(d.kind) ? d.design : null,
  };

  const problems: string[] = [];
  if (d.kind !== "message" && !d.title.trim()) problems.push("Add a headline");
  if (d.kind === "message" && !d.body.trim()) problems.push("Write the message");
  if (d.audMode === "picked" && !d.picked.length) problems.push("Pick at least one student");
  if (d.kind === "message" && d.audMode !== "picked") problems.push("Messages go to picked students");
  if (d.kind === "urgent" && !endsAt) problems.push("Urgent notices need an end");
  if (d.start === "custom" && !d.customStart) problems.push("Pick a start time");

  function changeKind(k: ComposeKind) {
    setD((x) => ({ ...x, kind: k, audMode: k === "message" ? "picked" : x.audMode, duration: k === "urgent" && x.duration === "none" ? "1h" : x.duration }));
  }

  async function send(test = false) {
    if (problems.length && !test) return;
    setSending(true);
    try {
      if (d.kind === "message") {
        const res = await fetch("/api/admin/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userIds: d.picked, body: d.body, push: d.push }) });
        const r = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(r.error);
        toast.success(`Sent to ${d.picked.length} ${d.picked.length === 1 ? "student" : "students"}`);
        setD({ ...EMPTY_DRAFT, kind: "message", audMode: "picked" });
        return;
      }
      const payload = {
        title: d.title,
        body: d.body,
        ctaLabel: item.ctaLabel,
        ctaUrl: item.ctaUrl,
        endsAt: dur.ms ? new Date((startsAt?.getTime() ?? nowMs()) + dur.ms) : null,
        design: hasLook(d.kind) ? d.design : undefined,
      };
      if (editing && !test) {
        const res = await fetch(`/api/admin/broadcasts/${d.editId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "edit", ...payload, startsAt: startsAt ?? undefined }) });
        const r = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(r.error);
        toast.success("Changes saved. Students see them on their next visit.");
        setD(EMPTY_DRAFT);
        go("sent");
        return;
      }
      const res = await fetch("/api/admin/broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, kind: d.kind, audience: audienceSpec(d), startsAt: startsAt ?? undefined, push: d.push, multiplier: d.kind === "invite" ? d.multiplier : undefined, test }),
      });
      const r = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(r.error);
      if (test) toast.success("On your account for the next 10 minutes. Open Docket in another tab to see it.");
      else {
        toast.success(startsAt && startsAt > new Date() ? `Scheduled for ${DateTime.fromJSDate(startsAt).toFormat("ccc h:mm a")}` : `Live now${r.pushed ? `, pushed to ${r.pushed}` : ""}`);
        setD(EMPTY_DRAFT);
        go("sent");
      }
    } catch (e) {
      toast.error((e as Error).message || "Couldn't send that. Try again.");
    } finally {
      setSending(false);
      setConfirm(false);
    }
  }

  const preview = <Preview item={item} kind={d.kind} body={d.body} />;

  return (
    <div className="grid gap-5 pb-24 lg:grid-cols-[minmax(0,1fr)_400px] lg:pb-0">
      <div className="flex min-w-0 flex-col gap-4">
        {editing && (
          <div className="flex items-center gap-3 rounded-[16px] bg-accent-soft px-4 py-3 text-[14px] text-foreground">
            <span className="min-w-0 flex-1">Editing a message that&apos;s {d.editStatus === "scheduled" ? "scheduled" : "already out"}. Format and audience stay the same.</span>
            <button onClick={() => setD(EMPTY_DRAFT)} className="shrink-0 text-[13px] font-semibold text-accent">Start fresh</button>
          </div>
        )}

        <Section title="Format">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            {FORMATS.slice(0, showAll ? FORMATS.length : PRIMARY_FORMATS).map((f) => {
              const on = d.kind === f.id;
              return (
                <button key={f.id} disabled={editing && !on} onClick={() => changeKind(f.id)} aria-pressed={on} className={cn("flex min-h-[76px] flex-col items-start gap-1 rounded-[14px] p-3 text-left transition-[background-color,box-shadow] disabled:opacity-40", on ? "bg-accent-soft shadow-[inset_0_0_0_1.5px_var(--accent)]" : "admin-field")}>
                  <f.icon className={cn("size-[18px]", on ? "text-accent" : "text-foreground-muted")} />
                  <span className="text-[14px] font-semibold leading-tight text-foreground">{f.label}</span>
                  <span className="text-[12px] leading-snug text-foreground-muted">{f.hint}</span>
                </button>
              );
            })}
          </div>
          {!showAll && !editing && (
            <button onClick={() => setShowAll(true)} className="mt-2 flex items-center gap-1 text-[13px] font-semibold text-accent">
              Ratings, reviews and invites <ChevronDown className="size-3.5" />
            </button>
          )}
        </Section>

        <Section title="Message">
          <div className="flex flex-col gap-3">
            {d.kind !== "message" && (
              <Field label="Headline" count={`${d.title.length}/120`}>
                <input value={d.title} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder={d.kind === "note" ? "New: plan your week in one tap" : "What's this about?"} className="admin-input h-11 w-full rounded-[12px] px-3 text-[15px]" />
              </Field>
            )}
            <Field label={d.kind === "message" ? "Message" : "Details"} count={`${d.body.length}/2000`}>
              <Editor value={d.body} onChange={(v) => set("body", v)} placeholder={d.kind === "message" ? "Write it like a text. They can reply in Docket." : "A sentence or two. Use the buttons for bold, links and lists."} />
            </Field>
          </div>
        </Section>

        {hasLook(d.kind) && (
          <Section title="Look" sub="How it appears to students. The preview updates as you choose.">
            <div className="flex flex-col gap-4">
              <div>
                <p className="mb-2 text-[13px] font-medium text-foreground-muted">Tone</p>
                <div className="flex flex-wrap gap-2">
                  {TONES.map((t) => (
                    <button key={t.id} onClick={() => setDesign("tone", t.id)} aria-pressed={d.design.tone === t.id} title={t.hint} className={cn("flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3 text-[13px] font-semibold", d.design.tone === t.id ? "bg-foreground text-background" : "admin-field text-foreground")}>
                      <span className="size-6 rounded-full" style={{ background: TONE_COLOR[t.id], boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.08)" }} /> {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium text-foreground-muted">Symbol</p>
                <div className="flex flex-wrap gap-1.5">
                  {MARKS.map((m) => (
                    <button key={m} onClick={() => setDesign("mark", m)} aria-label={m} aria-pressed={d.design.mark === m} className={cn("grid size-10 place-items-center rounded-[12px]", d.design.mark === m ? "bg-accent-soft text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]" : "admin-field text-foreground-muted")}>
                      <MarkIcon mark={m} className="size-[18px]" />
                    </button>
                  ))}
                </div>
              </div>
              {d.kind === "popup" && (
                <div>
                  <p className="mb-2 text-[13px] font-medium text-foreground-muted">Layout</p>
                  <SegmentedControl value={d.design.layout} onChange={(v) => setDesign("layout", v)} options={[{ value: "hero", label: "With a picture" }, { value: "simple", label: "Compact" }]} />
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Small line above the headline">
                  <input value={d.design.eyebrow} maxLength={40} onChange={(e) => setDesign("eyebrow", e.target.value)} placeholder="New in 3.0" className="admin-input h-11 w-full rounded-[12px] px-3 text-[15px]" />
                </Field>
                {d.kind === "popup" && (
                  <Field label="Sign it">
                    <input value={d.design.signature} maxLength={60} onChange={(e) => setDesign("signature", e.target.value)} placeholder="Rishaan, who makes Docket" className="admin-input h-11 w-full rounded-[12px] px-3 text-[15px]" />
                  </Field>
                )}
              </div>
            </div>
          </Section>
        )}

        {hasButton(d.kind) && d.kind !== "invite" && (
          <Section title="Button" sub="Optional. What happens when they tap it.">
            <ButtonFields label={d.ctaLabel} cta={d.cta} onLabel={(v) => set("ctaLabel", v)} onCta={(v) => set("cta", v)} />
          </Section>
        )}

        <Section title="Who gets it" right={reach != null && <span className="t-num text-[13px] font-semibold text-foreground">{reach} {reach === 1 ? "student" : "students"}</span>}>
          {editing ? (
            <p className="text-[14px] text-foreground-muted">{audienceLabel(audienceSpec(d))}</p>
          ) : (
            <Audience d={d} setD={setD} counts={counts?.counts} />
          )}
        </Section>

        {hasTiming(d.kind) && (
          <Section title="When">
            <div className="flex flex-col gap-4">
              <div>
                <p className="mb-2 text-[13px] font-medium text-foreground-muted">Starts</p>
                <Chips value={d.start} options={START} onChange={(v) => set("start", v)} disabled={editing && d.editStatus !== "scheduled"} />
                {d.start === "custom" && <input type="datetime-local" value={d.customStart} onChange={(e) => set("customStart", e.target.value)} className="admin-input mt-2 h-11 rounded-[12px] px-3 text-[15px]" />}
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium text-foreground-muted">{d.kind === "note" ? "Can arrive for" : "Stays up for"}</p>
                <Chips value={d.duration} options={DURATIONS.filter((x) => x.id !== "none" || d.kind !== "urgent").map((x) => ({ id: x.id, label: x.label }))} onChange={(v) => set("duration", v)} />
                <p className="mt-2 text-[12px] text-foreground-muted">
                  {startsAt ? `From ${DateTime.fromJSDate(startsAt).toFormat("ccc, LLL d 'at' h:mm a")}` : "From the moment you send it"}
                  {endsAt ? ` until ${DateTime.fromJSDate(endsAt).toFormat("ccc, LLL d 'at' h:mm a")}` : ", until you end it"}.
                  {d.kind === "note" && " Students who come in during that time get it in their bell."}
                </p>
              </div>
              {d.kind === "invite" && (
                <div>
                  <p className="mb-2 text-[13px] font-medium text-foreground-muted">Gems boost while it&apos;s up</p>
                  <Chips value={String(d.multiplier)} options={[{ id: "1", label: "None" }, { id: "2", label: "2x" }, { id: "3", label: "3x" }]} onChange={(v) => set("multiplier", Number(v))} />
                </div>
              )}
            </div>
          </Section>
        )}

        {!editing && (
          <Section>
            <label className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-foreground">Also send a phone notification</span>
                <span className="block text-[13px] text-foreground-muted">Only students who turned on Docket notifications get it.</span>
              </span>
              <Switch checked={d.push} onCheckedChange={(v) => set("push", v)} />
            </label>
          </Section>
        )}

        {/* Desktop actions */}
        <div className="hidden items-center gap-2 lg:flex">
          {problems[0] && <p className="mr-auto text-[13px] text-foreground-muted">{problems[0]}.</p>}
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setSaveOpen(true)} className="admin-field flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-foreground">
              <Save className="size-4" /> Save as template
            </button>
            {d.kind !== "message" && (
              <button disabled={sending || !d.title.trim()} onClick={() => send(true)} className="admin-field flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-foreground disabled:opacity-50">
                <Eye className="size-4" /> Try it on my account
              </button>
            )}
            <button disabled={!!problems.length || sending} onClick={() => setConfirm(true)} className="flex h-10 items-center gap-2 rounded-full bg-accent px-5 text-[14px] font-semibold text-accent-foreground transition-[opacity,scale] active:scale-[0.97] disabled:opacity-50">
              <Send className="size-4" /> {editing ? "Review changes" : "Review and send"}
            </button>
          </div>
        </div>
      </div>

      {/* The preview stays in view while you write (desktop). */}
      <aside className="hidden lg:block">
        <div className="sticky top-[76px]">{preview}</div>
      </aside>

      {/* Phone: a bar above the tab bar with the two actions that matter. */}
      <div className="admin-tabbar fixed inset-x-0 bottom-[calc(52px+var(--sab,env(safe-area-inset-bottom)))] z-30 flex items-center gap-2 border-t border-[var(--admin-line)] px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <button onClick={() => setPreviewOpen(true)} className="admin-field flex h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold text-foreground">
          <Smartphone className="size-4" /> Preview
        </button>
        <button disabled={!!problems.length || sending} onClick={() => setConfirm(true)} className="flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-accent px-4 text-[15px] font-semibold text-accent-foreground disabled:opacity-50">
          <Send className="size-4" /> <span className="truncate">{problems.length ? problems[0] : editing ? "Review changes" : "Review and send"}</span>
        </button>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent phone="full" className="admin-root max-w-[440px] p-4">
          <DialogTitle className="mb-3 pr-10 pt-1 text-[18px]">Preview</DialogTitle>
          {preview}
          <div className="mt-3 flex gap-2">
            <button onClick={() => setSaveOpen(true)} className="admin-field flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-semibold"><Save className="size-4" /> Save</button>
            {d.kind !== "message" && <button disabled={sending || !d.title.trim()} onClick={() => send(true)} className="admin-field flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-semibold disabled:opacity-50"><Eye className="size-4" /> Try on me</button>}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="admin-root max-w-md">
          <DialogTitle>{editing ? "Save these changes?" : startsAt ? "Schedule this?" : "Send this now?"}</DialogTitle>
          <DialogDescription>{editing ? "Students see the new version on their next visit." : "Check who it reaches before it goes out. This can't be unsent, but you can end or delete it from Sent."}</DialogDescription>
          <dl className="mt-4 flex flex-col divide-y divide-[var(--admin-line)] rounded-[14px] bg-overlay-hover text-[14px]">
            <Row k="Format" v={FORMATS.find((f) => f.id === d.kind)!.label} />
            {d.kind !== "message" && <Row k="Headline" v={d.title} />}
            <Row k="Goes to" v={`${audienceLabel(audienceSpec(d))}${reach != null ? `, ${reach} ${reach === 1 ? "student" : "students"}` : ""}`} />
            {hasTiming(d.kind) && <Row k="When" v={`${startsAt ? DateTime.fromJSDate(startsAt).toFormat("ccc, LLL d, h:mm a") : "Now"}${endsAt ? ` to ${DateTime.fromJSDate(endsAt).toFormat("ccc, LLL d, h:mm a")}` : ""}`} />}
            {d.push && !editing && <Row k="Phone" v="Also sends a phone notification" />}
          </dl>
          <DialogFooter>
            <button onClick={() => setConfirm(false)} className="h-10 rounded-full px-4 text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">Keep editing</button>
            <button disabled={sending} onClick={() => send(false)} className="flex h-10 items-center gap-2 rounded-full bg-accent px-5 text-[14px] font-semibold text-accent-foreground disabled:opacity-60">
              <Check className="size-4" /> {editing ? "Save changes" : startsAt ? "Schedule" : reach != null ? `Send to ${reach}` : "Send"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SaveTemplate open={saveOpen} onOpenChange={setSaveOpen} d={d} />
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-3 px-3.5 py-2.5">
      <dt className="w-20 shrink-0 text-foreground-muted">{k}</dt>
      <dd className="min-w-0 flex-1 font-medium text-foreground [overflow-wrap:anywhere]">{v}</dd>
    </div>
  );
}

/* ---------- Pieces ---------- */

export function Section({ title, sub, right, children }: { title?: string; sub?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="admin-card rounded-[20px] p-4 sm:p-5">
      {title && (
        <header className="mb-3 flex items-baseline gap-2">
          <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
          {right && <span className="ml-auto">{right}</span>}
        </header>
      )}
      {sub && <p className="-mt-2 mb-3 text-[13px] text-foreground-muted">{sub}</p>}
      {children}
    </section>
  );
}

function Field({ label, count, children }: { label: string; count?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline text-[13px] font-medium text-foreground-muted">
        {label}
        {count && <span className="t-num ml-auto text-[12px] text-foreground-subtle">{count}</span>}
      </span>
      {children}
    </label>
  );
}

function Chips<T extends string>({ value, options, onChange, disabled }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.id} disabled={disabled} onClick={() => onChange(o.id)} aria-pressed={value === o.id} className={cn("h-9 rounded-full px-3.5 text-[13px] font-semibold transition-colors disabled:opacity-50", value === o.id ? "bg-foreground text-background" : "admin-field text-foreground")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const TOOLS = [
  { id: "bold", label: "Bold", icon: Bold },
  { id: "italic", label: "Italic", icon: Italic },
  { id: "link", label: "Link", icon: Link2 },
  { id: "bullets", label: "Bullets", icon: List },
  { id: "numbered", label: "Numbered", icon: ListOrdered },
] as const;

/** A plain textarea with buttons that insert the formatting marks, so the
 * text stays readable and what's stored is what's shown. */
function Editor({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  function wrap(before: string, after = before, fallback = "text") {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const picked = value.slice(s, e) || fallback;
    const next = value.slice(0, s) + before + picked + after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + picked.length);
    });
  }
  function prefix(mark: (i: number) => string) {
    const el = ref.current;
    if (!el) return;
    const s = value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const e = el.selectionEnd;
    const lines = value.slice(s, e).split("\n");
    const next = value.slice(0, s) + lines.map((l, i) => mark(i) + l.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, "")).join("\n") + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => el.focus());
  }
  function run(tool: (typeof TOOLS)[number]["id"]) {
    if (tool === "bold") wrap("**");
    else if (tool === "italic") wrap("*");
    else if (tool === "link") wrap("[", "](https://)", "link text");
    else if (tool === "bullets") prefix(() => "- ");
    else prefix((i) => `${i + 1}. `);
  }
  return (
    <div className="admin-input overflow-hidden rounded-[12px] focus-within:shadow-[0_0_0_3px_var(--accent-soft)]">
      <div className="flex gap-0.5 border-b border-[var(--admin-line)] px-1.5 py-1">
        {TOOLS.map((t) => (
          <button key={t.label} type="button" onClick={() => run(t.id)} aria-label={t.label} title={t.label} className="grid size-9 place-items-center rounded-[9px] text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
            <t.icon className="size-4" />
          </button>
        ))}
      </div>
      <textarea
        ref={ref}
        value={value}
        maxLength={2000}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "b") {
            e.preventDefault();
            wrap("**");
          } else if ((e.metaKey || e.ctrlKey) && e.key === "i") {
            e.preventDefault();
            wrap("*");
          }
        }}
        placeholder={placeholder}
        rows={5}
        className="field-sizing-content block max-h-[50vh] min-h-[128px] w-full resize-none bg-transparent px-3 py-2.5 text-[15px] leading-relaxed outline-none placeholder:text-foreground-subtle"
      />
    </div>
  );
}

export function ButtonFields({ label, cta, onLabel, onCta }: { label: string; cta: string; onLabel: (v: string) => void; onCta: (v: string) => void }) {
  const kind = ctaKindOf(cta);
  return (
    <div className="flex flex-col gap-3">
      <Chips
        value={kind}
        options={[
          { id: "none", label: "No button" },
          { id: "action", label: "Do something in Docket" },
          { id: "page", label: "Open a page" },
          { id: "link", label: "Open a link" },
        ]}
        onChange={(v) => {
          if (v === "none") {
            onCta("");
            onLabel("");
          } else onCta(v === "action" ? CTA_ACTIONS[0].id : v === "page" ? PAGE_OPTIONS[0].id : "https://");
        }}
      />
      {kind !== "none" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-foreground-muted">Button text</span>
            <input value={label} maxLength={40} onChange={(e) => onLabel(e.target.value)} placeholder="Take a look" className="admin-input h-11 w-full rounded-[12px] px-3 text-[15px]" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-foreground-muted">{kind === "action" ? "Action" : kind === "page" ? "Page" : "Link"}</span>
            {kind === "link" ? (
              <input value={cta} inputMode="url" onChange={(e) => onCta(e.target.value.trim())} placeholder="https://" className="admin-input h-11 w-full rounded-[12px] px-3 text-[15px]" />
            ) : (
              <select value={cta} onChange={(e) => onCta(e.target.value)} className="admin-input h-11 w-full rounded-[12px] px-3 text-[15px]">
                {(kind === "action" ? CTA_ACTIONS : PAGE_OPTIONS).map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            )}
          </label>
        </div>
      )}
    </div>
  );
}

/* ---------- Audience ---------- */

function Audience({ d, setD, counts }: { d: Draft; setD: React.Dispatch<React.SetStateAction<Draft>>; counts: Record<string, number> | undefined }) {
  const setRule = <K extends keyof AudienceRule>(k: K, v: AudienceRule[K]) => setD((x) => ({ ...x, rule: { ...x.rule, [k]: v } }));
  const modes = d.kind === "message" ? [{ value: "picked" as const, label: "Pick students" }] : [{ value: "quick" as const, label: "Groups" }, { value: "rule" as const, label: "Custom" }, { value: "picked" as const, label: "Pick students" }];
  return (
    <div className="flex flex-col gap-3">
      {modes.length > 1 && <SegmentedControl value={d.audMode} onChange={(v) => setD((x) => ({ ...x, audMode: v }))} options={modes} />}
      {d.audMode === "quick" && (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {QUICK.map((q) => (
            <button key={q.id} onClick={() => setD((x) => ({ ...x, quick: q.id }))} aria-pressed={d.quick === q.id} className={cn("flex min-h-11 items-center gap-2 rounded-[12px] px-3 text-left text-[14px] font-medium", d.quick === q.id ? "bg-accent-soft text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]" : "admin-field text-foreground")}>
              <span className="min-w-0 flex-1 truncate">{q.label}</span>
              <span className="t-num text-[12px] text-foreground-subtle">{counts?.[q.id] ?? ""}</span>
            </button>
          ))}
        </div>
      )}
      {d.audMode === "rule" && (
        <div className="flex flex-col gap-3">
          <RuleRow label="Activity" value={d.rule.activity} options={ACTIVITY} onChange={(v) => setRule("activity", v)} />
          <RuleRow label="Joined" value={d.rule.joined} options={JOINED} onChange={(v) => setRule("joined", v)} />
          <RuleRow label="Canvas" value={d.rule.canvas} options={CANVAS} onChange={(v) => setRule("canvas", v)} />
          <RuleRow label="Signs in with" value={d.rule.method} options={METHOD} onChange={(v) => setRule("method", v)} />
          <label className="flex items-center gap-3 text-[14px] text-foreground">
            <span className="flex-1">Only students with phone notifications on</span>
            <Switch checked={d.rule.push} onCheckedChange={(v) => setRule("push", v)} />
          </label>
          <p className="rounded-[12px] bg-overlay-hover px-3 py-2 text-[13px] text-foreground-muted">{describeRule(d.rule)}</p>
        </div>
      )}
      {d.audMode === "picked" && <Picker picked={d.picked} onChange={(picked) => setD((x) => ({ ...x, picked }))} />}
    </div>
  );
}

function RuleRow<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <span className="w-28 shrink-0 text-[13px] font-medium text-foreground-muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="admin-input h-11 min-w-0 flex-1 rounded-[12px] px-3 text-[15px]">
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

function Picker({ picked, onChange }: { picked: string[]; onChange: (ids: string[]) => void }) {
  const { data } = useAnalytics();
  const [q, setQ] = useState("");
  const users = useMemo(() => data?.users ?? [], [data]);
  const byId = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const needle = q.trim().toLowerCase();
  const results = needle ? users.filter((u) => !picked.includes(u.id) && (u.name + " " + u.email).toLowerCase().includes(needle)).slice(0, 8) : [];
  return (
    <div className="flex flex-col gap-2">
      <label className="admin-input flex h-11 items-center gap-2 rounded-[12px] px-3">
        <Search className="size-4 shrink-0 text-foreground-subtle" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find by name or email" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
      </label>
      {results.length > 0 && (
        <ul className="admin-card -mt-1 overflow-hidden rounded-[12px]">
          {results.map((u) => (
            <li key={u.id}>
              <button onClick={() => { onChange([...picked, u.id]); setQ(""); }} className="admin-row flex min-h-11 w-full items-center gap-2.5 px-3 text-left">
                <Initials name={u.name} className="size-7 text-[11px]" />
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{u.name}</span>
                <span className="hidden truncate text-[12px] text-foreground-muted sm:block">{u.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {picked.length > 0 ? (
        <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
          {picked.map((id) => (
            <span key={id} className="flex h-8 items-center gap-1.5 rounded-full bg-overlay-hover pl-1 pr-1.5 text-[13px] font-medium text-foreground">
              <Initials name={byId.get(id)?.name ?? "?"} className="size-6 text-[10px]" /> {byId.get(id)?.name ?? "Student"}
              <button onClick={() => onChange(picked.filter((x) => x !== id))} aria-label="Remove" className="grid size-6 place-items-center rounded-full text-foreground-subtle hover:bg-overlay-hover-strong">
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[13px] text-foreground-muted">Nobody picked yet.</p>
      )}
    </div>
  );
}

/* ---------- Preview ---------- */

/** The real student components on a stand-in Docket screen. */
export function Preview({ item, kind, body }: { item: BroadcastItem; kind: ComposeKind; body: string }) {
  const [device, setDevice] = useState<"phone" | "desktop">("phone");
  const phone = device === "phone";
  return (
    <div className="admin-card rounded-[22px] p-3">
      <div className="mb-3 flex items-center gap-2 px-1">
        <p className="mr-auto text-[13px] font-semibold text-foreground">What students see</p>
        <SegmentedControl size="sm" value={device} onChange={setDevice} options={[{ value: "phone", label: "Phone" }, { value: "desktop", label: "Desktop" }]} />
      </div>
      <div className={cn("admin-preview relative mx-auto flex flex-col overflow-hidden", phone ? "h-[560px] w-[290px] rounded-[38px] p-3 shadow-[inset_0_0_0_6px_color-mix(in_srgb,var(--foreground)_10%,transparent)]" : "h-[380px] w-full rounded-[16px] p-4")}>
        {phone && <div aria-hidden className="mx-auto mb-2 mt-0.5 h-[22px] w-[86px] rounded-full bg-black/80" />}
        {/* A quiet stand-in for the Today page. */}
        <div aria-hidden className="flex flex-col gap-2 opacity-60">
          <div className="h-3 w-24 rounded-full bg-[color-mix(in_srgb,var(--foreground)_14%,transparent)]" />
          <div className="h-16 rounded-[14px] bg-surface/70" />
          <div className="h-10 rounded-[14px] bg-surface/70" />
          <div className="h-10 rounded-[14px] bg-surface/70" />
        </div>
        <div className="absolute inset-x-3 top-[52px] flex flex-col" style={phone ? undefined : { top: 16 }}>
          {(kind === "banner" || kind === "urgent") && <BannerStrip b={item} onClose={() => {}} onCta={() => {}} />}
          {kind === "note" && (
            <div className="glass ml-auto w-full max-w-[320px] rounded-[20px] p-1.5 shadow-[var(--lg-shadow-4)]">
              <p className="px-3 pb-1 pt-1.5 text-[13px] font-semibold text-foreground">Notifications</p>
              <NoteRow b={item} />
            </div>
          )}
        </div>
        {(kind === "popup" || kind === "invite" || isRating(kind)) && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/25 p-3">
            <div className="glass dialog-surface max-h-full w-full max-w-[330px] overflow-y-auto rounded-[26px] p-4 text-left">
              {isRating(kind) ? <ReviewCard title={item.title} body={body} required={kind === "rate"} onClose={() => {}} /> : <PopupCard b={item} onClose={() => {}} onCta={() => {}} />}
            </div>
          </div>
        )}
        {kind === "message" && (
          <div className="absolute inset-x-3 bottom-3 top-[52px] flex flex-col justify-end">
            <div className="glass rounded-[22px] p-3">
              <p className="mb-2 text-center text-[12px] text-foreground-subtle">Messages from Docket</p>
              <div className="max-w-[85%] rounded-[18px] rounded-bl-[6px] bg-overlay-hover px-3 py-2 text-[14px] leading-snug text-foreground">
                {body ? <RichText text={body} /> : <span className="text-foreground-subtle">Your message</span>}
              </div>
              <div className="mt-3 flex h-9 items-center rounded-full bg-overlay-hover px-3 text-[13px] text-foreground-subtle">Reply</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Save as template ---------- */

function SaveTemplate({ open, onOpenChange, d }: { open: boolean; onOpenChange: (v: boolean) => void; d: Draft }) {
  const { data, mutate } = useSWR<{ templates: SavedTemplate[] }>(open ? "/api/admin/templates" : null, fetcher);
  const [typed, setName] = useState<string | null>(null);
  const name = typed ?? (d.design.label || d.title.slice(0, 60));
  async function save() {
    const t: SavedTemplate = {
      id: `t${nowMs().toString(36)}`,
      label: name.trim() || "Untitled",
      kind: d.kind === "message" ? "note" : d.kind,
      title: d.title,
      body: d.body,
      ctaLabel: d.ctaLabel,
      cta: d.cta,
      audience: d.audMode === "picked" ? "all" : audienceSpec(d),
      push: d.push,
      duration: d.duration,
      design: d.design,
      savedAt: new Date().toISOString(),
    };
    const templates = [t, ...(data?.templates ?? [])].slice(0, 100);
    const res = await fetch("/api/admin/templates", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ templates }) });
    if (!res.ok) return toast.error("Couldn't save the template");
    void mutate({ templates });
    toast.success("Saved to Templates");
    close(false);
  }
  const close = (v: boolean) => {
    if (!v) setName(null);
    onOpenChange(v);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="admin-root max-w-sm">
        <DialogTitle>Save as a template</DialogTitle>
        <DialogDescription>Keeps the format, words, look, button and audience. Picked students aren&apos;t saved.</DialogDescription>
        <input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void save()} placeholder="Name it" className="admin-input mt-4 h-11 w-full rounded-[12px] px-3 text-[15px]" />
        <DialogFooter>
          <button onClick={() => close(false)} className="h-10 rounded-full px-4 text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">Cancel</button>
          <button disabled={!data} onClick={() => void save()} className="h-10 rounded-full bg-accent px-5 text-[14px] font-semibold text-accent-foreground disabled:opacity-60">Save</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
