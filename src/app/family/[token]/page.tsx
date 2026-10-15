import { notFound } from "next/navigation";
import { DateTime } from "luxon";
import type { Metadata } from "next";
import { familySnapshot, noteFamilyOpen, userForFamilyToken } from "@/lib/family";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Family view", robots: { index: false, follow: false } };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-black/[0.07] bg-white p-5 shadow-sm">
      <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-neutral-500">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="text-[14.5px] text-neutral-500">{text}</p>;
}

export default async function FamilyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const userId = await userForFamilyToken(decodeURIComponent(token));
  if (!userId) notFound();
  const snap = await familySnapshot(userId);
  if (!snap) notFound();
  void noteFamilyOpen(userId);
  const fmt = (iso: string) => DateTime.fromISO(iso).setZone(snap.timezone).toFormat("ccc, LLL d");
  const first = snap.name.split(" ")[0];

  return (
    <main className="min-h-dvh bg-[#f5f4f1] px-4 py-8 text-neutral-900">
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <header>
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-neutral-500">Family view</p>
          <h1 className="mt-1 text-[32px] font-semibold leading-tight tracking-tight">{first}&apos;s week</h1>
          <p className="mt-1 text-[14px] text-neutral-500">A read-only look at grades and work. Updated as {first} syncs Canvas.</p>
        </header>

        <Section title="Grades">
          {snap.courses.length === 0 ? (
            <Empty text="No classes yet." />
          ) : (
            <ul className="divide-y divide-black/[0.06]">
              {snap.courses.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2.5">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{c.code ?? c.name}</span>
                  <span className="text-[15px] font-semibold tabular-nums">{c.grade ?? (c.score != null ? `${c.score.toFixed(1)}%` : "No grade yet")}</span>
                  {c.grade && c.score != null && <span className="w-14 text-right text-[13px] tabular-nums text-neutral-500">{c.score.toFixed(1)}%</span>}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={`Missing${snap.missing.length ? ` (${snap.missing.length})` : ""}`}>
          {snap.missing.length === 0 ? (
            <Empty text="Nothing missing." />
          ) : (
            <ul className="divide-y divide-black/[0.06]">
              {snap.missing.map((a) => (
                <li key={a.id} className="flex items-baseline gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{a.name}</span>
                    <span className="block text-[12.5px] text-neutral-500">{a.course}</span>
                  </span>
                  {a.dueAt && <span className="text-[13px] text-red-600">Was due {fmt(a.dueAt)}</span>}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Due in the next 7 days">
          {snap.upcoming.length === 0 ? (
            <Empty text="Nothing due this week." />
          ) : (
            <ul className="divide-y divide-black/[0.06]">
              {snap.upcoming.map((a) => (
                <li key={a.id} className="flex items-baseline gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{a.name}</span>
                    <span className="block text-[12.5px] text-neutral-500">{a.course}</span>
                  </span>
                  <span className="text-[13px] tabular-nums text-neutral-600">{fmt(a.dueAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Recently graded">
          {snap.graded.length === 0 ? (
            <Empty text="Nothing graded lately." />
          ) : (
            <ul className="divide-y divide-black/[0.06]">
              {snap.graded.map((a) => (
                <li key={a.id} className="flex items-baseline gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{a.name}</span>
                    <span className="block text-[12.5px] text-neutral-500">{a.course}</span>
                  </span>
                  <span className="text-[15px] font-semibold tabular-nums">
                    {a.score}
                    {a.possible ? `/${a.possible}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <p className="px-1 text-center text-[12px] text-neutral-400">Made with Docket. This page shows grades and due dates only. It can&apos;t change anything.</p>
      </div>
    </main>
  );
}
