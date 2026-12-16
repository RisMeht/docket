"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Search } from "@/components/icons";
import { canvasHost } from "@/lib/canvas/host";

export interface SchoolHit { name: string; domain: string; verified: boolean | null }
const NO_HITS: SchoolHit[] = [];

/** Searches Canvas schools (or checks a pasted Canvas link). */
export function useSchoolSearch(query: string) {
  const q = query.trim();
  const [result, setResult] = useState<{ query: string; hits: SchoolHit[]; error?: boolean } | null>(null);
  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/canvas/schools?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (!res.ok) throw new Error("School search unavailable");
        const data = (await res.json()) as { results?: SchoolHit[] };
        if (!controller.signal.aborted) setResult({ query: q, hits: (data.results ?? []).filter((h) => h.verified !== false && canvasHost(h.domain)) });
      } catch {
        if (!controller.signal.aborted) setResult({ query: q, hits: [], error: true });
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [q]);
  const fresh = result?.query === q ? result : null;
  return { hits: fresh?.hits ?? NO_HITS, error: !!fresh?.error, searching: q.length >= 2 && !fresh };
}

const prettyName = (h: SchoolHit) => (h.name === h.domain ? h.domain.replace(/\.instructure\.com$/, "").replace(/^./, (c) => c.toUpperCase()) : h.name);

/**
 * "Is this your school?": the school is found from their email (or the
 * landing page) and shown pre-picked, so most students tap Continue. Anyone
 * else searches, or pastes any Canvas link.
 */
export function SchoolStep({ guess, picked, onPick, onConfirm, onGuessMiss }: { guess: string | null; picked: { host: string; name: string } | null; onPick: (school: { host: string; name: string } | null) => void; onConfirm: () => void; onGuessMiss?: () => void }) {
  const id = useId();
  const [query, setQuery] = useState(guess ?? "");
  const [searchOpen, setSearchOpen] = useState(!guess);
  const { hits, error, searching } = useSchoolSearch(query);
  const pastedHost = canvasHost(query.trim()) && /[./]/.test(query) ? canvasHost(query.trim()) : "";
  const list: SchoolHit[] = useMemo(() => (pastedHost && !hits.some((h) => canvasHost(h.domain) === pastedHost) ? [{ name: pastedHost, domain: pastedHost, verified: null }, ...hits] : hits), [pastedHost, hits]);
  const shown = list.slice(0, searchOpen ? 4 : 3);

  // The email guess: pre-pick the best match once, so it's one tap.
  const auto = useRef(false);
  useEffect(() => {
    if (auto.current || picked || !guess || query !== guess || !list.length) return;
    auto.current = true;
    onPick({ host: canvasHost(list[0].domain), name: prettyName(list[0]) });
  }, [guess, query, list, picked, onPick]);
  const guessed = !!guess && query === guess && list.length > 0;
  // The email didn't lead to a school: start on an empty search rather than
  // greeting a new student with "couldn't find" before they've typed.
  const guessMissed = !!guess && query === guess && !searching && !list.length;
  useEffect(() => {
    if (!guessMissed) return;
    const t = setTimeout(() => { setQuery(""); onGuessMiss?.(); }, 0);
    return () => clearTimeout(t);
  }, [guessMissed, onGuessMiss]);

  return (
    <div className="flex min-h-0 flex-col gap-3">
      {(searchOpen || !guessed) && (
        <div className="ob2-rise">
          <label htmlFor={id} className="sr-only">School name or Canvas link</label>
          <div className="ob2-field">
            <Search className="size-4 shrink-0 text-foreground-subtle" />
            <input id={id} value={guessMissed ? "" : query} autoFocus={!guessed} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Search your school, or paste a Canvas link"
              onChange={(e) => { setQuery(e.target.value); onPick(null); }}
              onKeyDown={(e) => { if (e.key === "Enter" && shown[0]) { e.preventDefault(); onPick({ host: canvasHost(shown[0].domain), name: prettyName(shown[0]) }); onConfirm(); } }} />
          </div>
        </div>
      )}
      <div role="radiogroup" aria-label="Schools" className="flex flex-col gap-2">
        {shown.map((h, i) => {
          const host = canvasHost(h.domain);
          const on = picked?.host === host;
          return (
            <button key={h.domain} type="button" role="radio" aria-checked={on} className="ob2-choice ob2-rise" style={{ animationDelay: `${i * 50}ms` }} onClick={() => onPick({ host, name: prettyName(h) })} onDoubleClick={onConfirm}>
              <span className="ob2-monogram">{prettyName(h).replace(/^the\s+/i, "").charAt(0).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-foreground" title={prettyName(h)}>{prettyName(h)}</span>
                <span className="block truncate text-[13px] text-foreground-muted">{host}</span>
              </span>
              <span className="ob2-choice-mark"><Check className="size-3" weight="bold" /></span>
            </button>
          );
        })}
        {searching && <p role="status" className="ob2-status py-2"><span className="ob2-spin" /> Finding your school…</p>}
        {!searching && !guessMissed && query.trim().length >= 2 && !list.length && (
          <p role="status" className="rounded-[16px] bg-overlay-hover px-4 py-3 text-[14px] leading-relaxed text-foreground-muted">
            {error ? "School search didn't load." : "We couldn't find that school."} Open Canvas in your browser and paste its address here, like yourschool.instructure.com.
          </p>
        )}
      </div>
      <button type="button" onClick={onConfirm} disabled={!picked} className="glass-tint ob2-cta mt-2">
        {guessed && picked && !searchOpen ? "Yes, that's my school" : "Continue"} <ArrowRight className="size-4" />
      </button>
      {guessed && !searchOpen && (
        <button type="button" className="ob2-link self-center" onClick={() => { setSearchOpen(true); setQuery(""); onPick(null); }}>Not my school? Search</button>
      )}
    </div>
  );
}
