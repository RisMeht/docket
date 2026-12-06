"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Check, Layers, Pencil, Plus, RotateCcw, Trash2, X } from "@/components/icons";
import { AskMark } from "@/components/ui/ask-mark";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { fetcher } from "@/lib/types";
import { useCourses, useNotes } from "@/lib/hooks";
import { dueCards, makeCards, makeDeckId, mastery, parseCards, type Card, type Deck } from "@/lib/flashcards";
import { playRewardSound } from "@/lib/rewards/sounds";
import { cn } from "@/lib/utils";
import { useLastDefined } from "@/lib/use-last-defined";
import { FLASH_DRAFT_KEY } from "@/components/detail/rich-notes";

const today = () => DateTime.now().toISODate()!;

export function useDecks() {
  const { data, mutate, isLoading } = useSWR<{ decks: Deck[] }>("/api/flashcards", fetcher, { revalidateOnFocus: false });
  async function act(body: unknown) {
    const res = await fetch("/api/flashcards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error ?? "That didn't save");
    await mutate(out, { revalidate: false });
  }
  return {
    decks: data?.decks ?? [],
    loading: isLoading,
    save: (deck: Deck) => act({ type: "save", deck }),
    remove: (id: string) => act({ type: "delete", id }),
    review: (deckId: string, results: { cardId: string; right: boolean }[]) => act({ type: "review", deckId, results }),
  };
}

/** Notes are stored as HTML or text; flashcards want plain lines. */
function plainText(body: string) {
  return body
    .replace(/<(br|\/p|\/li|\/div|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The flashcards page: decks, a way to make one, and studying. */
export function FlashcardsHome({ fromNote, fromDraft = false, openDeck }: { fromNote?: string | null; fromDraft?: boolean; openDeck?: string | null }) {
  const { decks, loading, save, remove, review } = useDecks();
  const { courses } = useCourses();
  const [editing, setEditing] = useState<Deck | "new" | null>(fromNote || fromDraft ? "new" : null);
  // Notes handed over from an assignment or task window.
  const [draft] = useState<{ title: string; text: string } | null>(() => {
    if (!fromDraft) return null;
    try {
      return JSON.parse(sessionStorage.getItem(FLASH_DRAFT_KEY) ?? "null");
    } catch {
      return null;
    }
  });
  const [studying, setStudying] = useState<{ deck: Deck; cards: Card[] } | null>(null);
  const shownStudy = useLastDefined(studying);
  // ?deck=<id> (from "Make notecards" on an assignment): open that deck to
  // study once it has loaded, then drop the param so a reload doesn't reopen it.
  const [openedDeck, setOpenedDeck] = useState<string | null>(null);
  if (openDeck && openedDeck !== openDeck && !loading) {
    const d = decks.find((x) => x.id === openDeck);
    setOpenedDeck(openDeck);
    if (d?.cards.length) setStudying({ deck: d, cards: d.cards });
  }
  useEffect(() => {
    if (openedDeck) window.history.replaceState(null, "", "/flashcards");
  }, [openedDeck]);
  const day = today();
  const color = (id: string | null) => courses.find((c) => c.id === id)?.color ?? "var(--accent)";
  const due = decks.reduce((n, d) => n + dueCards(d, day).length, 0);

  return (
    <>
      <section className="glass mt-4 flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] px-4 py-3.5">
        <Layers className="size-5 shrink-0 text-accent" />
        <p className="min-w-0 flex-1 text-[14px] text-foreground">
          {decks.length ? (due ? <><b className="font-semibold">{due} {due === 1 ? "card" : "cards"}</b> to study today. A few minutes a day beats cramming.</> : "All caught up. Cards come back right before you'd forget them.") : "Make a deck from your notes, paste term: definition lines, or let AI write the cards."}
        </p>
        <button type="button" onClick={() => setEditing("new")} className="glass-tint flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-accent-foreground"><Plus className="size-4" /> New deck</button>
      </section>

      {loading ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-36 animate-pulse rounded-[var(--radius-lg)] bg-overlay-hover" />)}</div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {decks.map((d) => {
            const n = dueCards(d, day).length;
            const m = mastery(d);
            return (
              <li key={d.id} className="glass flex flex-col rounded-[var(--radius-lg)] p-4">
                <div className="flex items-start gap-2.5">
                  <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: color(d.courseId) }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-semibold text-foreground">{d.title}</p>
                    <p className="text-[13px] text-foreground-muted">{d.cards.length} cards{n ? ` · ${n} to study` : " · all caught up"}{d.studiedAt ? ` · ${DateTime.fromISO(d.studiedAt).toRelative()}` : ""}</p>
                  </div>
                  <button type="button" onClick={() => setEditing(d)} aria-label={`Edit ${d.title}`} className="hover-surface grid size-8 shrink-0 place-items-center rounded-full text-foreground-muted hover:text-foreground"><Pencil className="size-4" /></button>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong"><span className="block h-full rounded-full bg-success transition-[width] duration-500" style={{ width: `${Math.max(2, m * 100)}%` }} /></div>
                <p className="mt-1 text-[12px] text-foreground-subtle">{Math.round(m * 100)}% known well</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={!d.cards.length} onClick={() => setStudying({ deck: d, cards: n ? dueCards(d, day) : d.cards })} className="glass-tint flex h-10 flex-1 items-center justify-center rounded-full text-[14px] font-semibold text-accent-foreground disabled:opacity-50">{n ? `Study ${n}` : "Study all"}</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <DeckEditor
        key={editing === "new" ? "new" : editing?.id ?? "none"}
        open={!!editing}
        deck={editing === "new" ? null : editing}
        fromNote={editing === "new" ? fromNote ?? null : null}
        draft={editing === "new" ? draft : null}
        onClose={() => setEditing(null)}
        onSave={async (d) => {
          await save(d);
          setEditing(null);
          toast.success(`${d.title} saved`, { description: `${d.cards.length} cards` });
        }}
        onDelete={async (id) => {
          await remove(id);
          setEditing(null);
          toast.success("Deck deleted");
        }}
      />
      {/* The same window as an assignment's, so the blur eases in smoothly. */}
      <Dialog open={!!studying} onOpenChange={(v) => !v && setStudying(null)}>
        <DialogContent className="max-w-[600px] p-4 sm:p-5" showClose={false}>
          {shownStudy && (
            <Study
              key={shownStudy.deck.id + shownStudy.cards.length}
              deck={shownStudy.deck}
              cards={shownStudy.cards}
              color={color(shownStudy.deck.courseId)}
              onClose={() => setStudying(null)}
              onFinish={(results) => void review(shownStudy.deck.id, results).catch(() => toast.error("Couldn't save your progress"))}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function DeckEditor({ open, deck, fromNote, draft, onClose, onSave, onDelete }: { open: boolean; deck: Deck | null; fromNote: string | null; draft?: { title: string; text: string } | null; onClose: () => void; onSave: (d: Deck) => Promise<void>; onDelete: (id: string) => Promise<void> }) {
  const { courses } = useCourses();
  const { notes } = useNotes();
  const [title, setTitle] = useState(deck?.title ?? draft?.title ?? "");
  const [courseId, setCourseId] = useState<string | null>(deck?.courseId ?? null);
  const [noteId, setNoteId] = useState<string | null>(deck?.noteId ?? fromNote);
  const [text, setText] = useState(deck ? deck.cards.map((c) => `${c.front}: ${c.back}`).join("\n") : draft?.text ?? "");
  const [mode, setMode] = useState<"paste" | "note">(fromNote ? "note" : "paste");
  const [busy, setBusy] = useState<"save" | "ai" | null>(null);
  const parsed = useMemo(() => parseCards(text), [text]);

  // Coming from a note: fill in its title, class and text once it loads.
  const note = notes.find((n) => n.id === noteId) ?? null;
  const [filledFrom, setFilledFrom] = useState<string | null>(null);
  if (note && filledFrom !== note.id && !deck) {
    setFilledFrom(note.id);
    setTitle((t) => t || note.title);
    setCourseId((c) => c ?? note.courseId ?? null);
    setText(plainText(note.body));
  }

  async function ai() {
    const source = note ? plainText(note.body) : text;
    if (source.length < 20) return toast.error("Add some notes first, then Docket can make cards from them.");
    setBusy("ai");
    try {
      const res = await fetch("/api/flashcards/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: title || note?.title || "My notes", text: source }) });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error ?? "Couldn't make cards");
      setText((out.cards as { front: string; back: string }[]).map((c) => `${c.front}: ${c.back}`).join("\n"));
      toast.success(`Made ${out.cards.length} cards. Check them over, then save.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make cards");
    } finally {
      setBusy(null);
    }
  }

  async function submit() {
    if (!parsed.length) return toast.error("No cards yet. Write one per line, like term: definition.");
    setBusy("save");
    // Keep progress on cards that didn't change.
    const old = new Map((deck?.cards ?? []).map((c) => [`${c.front}\u0000${c.back}`, c]));
    const fresh = makeCards(parsed).map((c) => old.get(`${c.front}\u0000${c.back}`) ?? c);
    try {
      await onSave({ id: deck?.id ?? makeDeckId(), title: (title || note?.title || "New deck").slice(0, 80), courseId, noteId, createdAt: deck?.createdAt ?? new Date().toISOString(), studiedAt: deck?.studiedAt ?? null, cards: fresh });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't save");
    } finally {
      setBusy(null);
    }
  }

  const field = "glass-field h-11 w-full rounded-[12px] px-3 text-[16px] outline-none sm:text-[14px]";
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogTitle>{deck ? "Edit deck" : "New deck"}</DialogTitle>
        <DialogDescription>One card per line: <b>term: definition</b>. Quizlet exports and Q:/A: pairs work too.</DialogDescription>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Deck name, like Bio unit 4" aria-label="Deck name" className={field} maxLength={80} />
          <select value={courseId ?? ""} onChange={(e) => setCourseId(e.target.value || null)} aria-label="Class" className={cn(field, "appearance-none")}>
            <option value="">No class</option>
            {courses.filter((c) => c.isActive && !c.archived).map((c) => <option key={c.id} value={c.id}>{c.courseCode ?? c.name}</option>)}
          </select>
        </div>
        {!deck && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <SlidingSegment size="sm" value={mode} onChange={setMode} options={[{ value: "paste", label: "Write or paste" }, { value: "note", label: "From a note" }]} />
            {mode === "note" && (
              <select value={noteId ?? ""} onChange={(e) => { setNoteId(e.target.value || null); setFilledFrom(null); }} aria-label="Note" className={cn(field, "h-9 w-auto min-w-[180px] flex-1 appearance-none")}>
                <option value="">Pick a note…</option>
                {notes.map((n) => <option key={n.id} value={n.id}>{n.title || "Untitled"}</option>)}
              </select>
            )}
          </div>
        )}
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} placeholder={"Mitosis: cell division that makes two identical cells\nOsmosis: water moving through a membrane\nATP: the cell's energy currency"} aria-label="Cards" className="glass-field mt-3 w-full resize-y rounded-[14px] p-3 font-mono text-[14px] leading-relaxed outline-none" />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-foreground-muted">{parsed.length ? `${parsed.length} ${parsed.length === 1 ? "card" : "cards"} found` : "No cards found yet"}</p>
          <button type="button" onClick={() => void ai()} disabled={busy !== null} className="glass-control flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground disabled:opacity-50">
            <AskMark className="size-4" thinking={busy === "ai"} /> {busy === "ai" ? "Making cards…" : "Make cards with AI"}
          </button>
        </div>
        <div className="mt-4 flex items-center gap-2">
          {deck && <button type="button" onClick={() => { if (confirm(`Delete ${deck.title}? Its cards and progress go too.`)) void onDelete(deck.id); }} className="flex h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-danger hover:bg-danger/10"><Trash2 className="size-4" /> Delete</button>}
          <button type="button" onClick={onClose} className="ml-auto h-10 rounded-full px-4 text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">Cancel</button>
          <button type="button" onClick={() => void submit()} disabled={busy !== null || !parsed.length} className="glass-tint h-10 rounded-full px-5 text-[14px] font-semibold text-accent-foreground disabled:opacity-50">{busy === "save" ? "Saving…" : "Save deck"}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Study: one card at a time, tap to flip, then Again or Got it. */
function Study({ deck, cards: start, color, onClose, onFinish }: { deck: Deck; cards: Card[]; color: string; onClose: () => void; onFinish: (r: { cardId: string; right: boolean }[]) => void }) {
  const [queue, setQueue] = useState<Card[]>(() => [...start].sort(() => Math.random() - 0.5));
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<{ cardId: string; right: boolean }[]>([]);
  const [saved, setSaved] = useState(false);
  const card = queue[0] ?? null;
  const knew = results.filter((r) => r.right).length;
  const firstTry = new Set(results.filter((r, i) => results.findIndex((x) => x.cardId === r.cardId) === i && r.right).map((r) => r.cardId)).size;

  function answer(right: boolean) {
    if (!card) return;
    playRewardSound(right ? "sound-pop" : null);
    setResults((r) => [...r, { cardId: card.id, right }]);
    setFlipped(false);
    // A miss comes back at the end of this session too.
    setQueue((q) => (right ? q.slice(1) : [...q.slice(1), card]));
  }
  // Save once, when the queue empties.
  useEffect(() => {
    if (card || saved || !results.length) return;
    queueMicrotask(() => setSaved(true));
    onFinish(results);
    playRewardSound("sound-chime");
  }, [card, saved, results, onFinish]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && (e.key === "1" || e.key === "ArrowLeft")) answer(false);
      else if (flipped && (e.key === "2" || e.key === "ArrowRight")) answer(true);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const total = start.length;
  const doneCount = total - new Set(queue.map((c) => c.id)).size;
  return (
    <div className="relative w-full">
      <DialogTitle className="sr-only">Studying {deck.title}</DialogTitle>
      <DialogDescription className="sr-only">Flip each card, then say if you knew it.</DialogDescription>
        <div className="mb-3 flex items-center gap-3">
          <div className="glass-control flex h-10 min-w-0 flex-1 items-center gap-3 rounded-full px-4">
            <span className="truncate text-[14px] font-semibold text-foreground">{deck.title}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-overlay-hover-strong"><span className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${(doneCount / Math.max(1, total)) * 100}%`, background: color }} /></span>
            <span className="text-[13px] font-semibold tabular-nums text-foreground-muted">{doneCount}/{total}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Stop studying" className="glass-control grid size-10 shrink-0 place-items-center rounded-full text-foreground-muted hover:text-foreground"><X className="size-5" /></button>
        </div>

        {card ? (
          <>
            <button type="button" onClick={() => setFlipped((f) => !f)} className="flash-card relative block h-[320px] w-full [perspective:1400px]" aria-label={flipped ? "Show the front" : "Show the answer"}>
              <span className={cn("flash-inner absolute inset-0", flipped && "is-flipped")}>
                <span className="glass flash-face absolute inset-0 grid place-items-center rounded-[28px] p-8 text-center">
                  <span>
                    <span className="block text-[12px] font-semibold text-foreground-subtle">Front</span>
                    <span className="mt-2 block text-balance text-[26px] font-semibold leading-snug tracking-[-0.02em] text-foreground [overflow-wrap:anywhere]">{card.front}</span>
                  </span>
                </span>
                <span className="glass flash-face flash-back absolute inset-0 grid place-items-center rounded-[28px] p-8 text-center">
                  <span>
                    <span className="block text-[12px] font-semibold text-foreground-subtle">Answer</span>
                    <span className="mt-2 block text-balance text-[20px] leading-snug text-foreground [overflow-wrap:anywhere]">{card.back}</span>
                  </span>
                </span>
              </span>
            </button>
            <div className="mt-4 flex items-center justify-center gap-3">
              {flipped ? (
                <>
                  <button type="button" onClick={() => answer(false)} className="glass-control flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-foreground"><RotateCcw className="size-4" /> Again</button>
                  <button type="button" onClick={() => answer(true)} className="glass-tint flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-accent-foreground"><Check className="size-4" weight="bold" /> Got it</button>
                </>
              ) : (
                <button type="button" onClick={() => setFlipped(true)} className="glass-tint h-12 w-full rounded-full text-[15px] font-semibold text-accent-foreground">Show answer</button>
              )}
            </div>
            <p className="mt-2 text-center text-[12px] text-foreground-subtle">Space flips · 1 again · 2 got it · Esc stops</p>
          </>
        ) : (
          <div className="glass rounded-[28px] p-8 text-center">
            <p className="text-[48px] font-bold leading-none tabular-nums tracking-[-0.04em] text-foreground">{firstTry}/{total}</p>
            <p className="mt-2 text-[18px] font-semibold text-foreground">known on the first try</p>
            <p className="mt-1 text-[14px] text-foreground-muted">{knew === results.length ? "Perfect round." : "The ones you missed come back sooner."} Your progress is saved.</p>
            <button type="button" onClick={onClose} className="glass-tint mt-5 h-11 rounded-full px-6 text-[15px] font-semibold text-accent-foreground">Done</button>
          </div>
        )}
    </div>
  );
}
