/* A task waiting for the New task window: from sharing to Docket (the
 * manifest's share_target lands on /today?share_title=…) or anything else
 * that wants the window to open already filled in. Taken once. */
export type QuickAddDraft = { text: string; notes?: string; url?: string };

let draft: QuickAddDraft | null = null;
export const setQuickAddDraft = (d: QuickAddDraft) => { draft = d; };
export const takeQuickAddDraft = (): QuickAddDraft | null => { const d = draft; draft = null; return d; };

const URL_RE = /https?:\/\/[^\s<>"]+/i;

/** What a share to Docket becomes: the title (or first line of text) as the
 * task, a link as a link, the rest as notes. Null when there's nothing. */
export function draftFromShare(p: { title?: string | null; text?: string | null; url?: string | null }): QuickAddDraft | null {
  const title = (p.title ?? "").trim();
  let text = (p.text ?? "").trim();
  let url = (p.url ?? "").trim();
  // Many apps put the link in the text.
  if (!url) { const m = URL_RE.exec(text); if (m) { url = m[0]; text = text.replace(m[0], "").trim(); } }
  const first = title || text.split("\n")[0].trim() || (url ? url.replace(/^https?:\/\//, "").split(/[/?#]/)[0] : "");
  if (!first) return null;
  const rest = title ? text : text.split("\n").slice(1).join("\n").trim();
  return { text: first.slice(0, 200), notes: rest || undefined, url: url || undefined };
}
