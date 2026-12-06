/*
 * Fitting an assignment's material into what the AI is sent. Pure (tested
 * in src/test/material.test.ts). Priority: the instructions, then the
 * student's own notes and files they attached, then the assignment's files,
 * then pages and links. Every piece gets a fair minimum first, so a long
 * handout can't push a short but important link out completely; what's
 * left goes to the pieces in priority order.
 */

export type PieceKind = "description" | "notes" | "upload" | "attachment" | "page" | "link";

export type Piece = { kind: PieceKind; label: string; text: string };

const PRIORITY: Record<PieceKind, number> = { description: 0, notes: 1, upload: 2, attachment: 3, page: 4, link: 5 };

const HEADING: Record<PieceKind, string> = {
  description: "Assignment instructions",
  notes: "My notes",
  upload: "File I attached",
  attachment: "Assignment file",
  page: "Canvas page",
  link: "Linked page",
};

/** Cut to `max` characters, ending on a sentence or line break near the end. */
export function clipAtSentence(text: string, max: number): string {
  if (text.length <= max) return text;
  if (max <= 0) return "";
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf("\n"), cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return (end > max * 0.8 ? cut.slice(0, end + 1) : cut).trimEnd();
}

export type Trimmed = { text: string; trimmed: boolean; included: { kind: PieceKind; label: string; chars: number; cut: boolean }[] };

/** The pieces, in priority order, fitted into `budget` characters with a
 * heading each. Headings count toward the budget. */
export function fitMaterial(pieces: Piece[], budget: number, minShare = 1_500): Trimmed {
  const list = pieces
    .map((p, i) => ({ ...p, text: p.text.trim(), i }))
    .filter((p) => p.text)
    .sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || a.i - b.i);
  if (!list.length) return { text: "", trimmed: false, included: [] };
  const head = (p: Piece) => `### ${HEADING[p.kind]}${p.kind === "description" || p.kind === "notes" ? "" : `: ${p.label}`}\n`;
  const overhead = list.reduce((n, p) => n + head(p).length + 2, 0);
  let left = Math.max(0, budget - overhead);
  // Pass 1: everyone gets up to a fair share.
  const floor = Math.min(minShare, Math.floor(left / list.length));
  const give = list.map((p) => Math.min(p.text.length, floor));
  left -= give.reduce((a, b) => a + b, 0);
  // Pass 2: what's left, in priority order.
  for (let k = 0; k < list.length && left > 0; k++) {
    const more = Math.min(list[k].text.length - give[k], left);
    give[k] += more;
    left -= more;
  }
  const included: Trimmed["included"] = [];
  const parts: string[] = [];
  list.forEach((p, k) => {
    const body = clipAtSentence(p.text, give[k]);
    if (!body) return;
    parts.push(head(p) + body);
    included.push({ kind: p.kind, label: p.label, chars: body.length, cut: body.length < p.text.length });
  });
  return { text: parts.join("\n\n"), trimmed: included.some((x) => x.cut) || included.length < list.length, included };
}
