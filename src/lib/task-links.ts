/*
 * Links on your own tasks (a doc, a video, the practice set): stored as JSON
 * in Task.links, like steps are in Task.subtasks. Only http(s) links are
 * kept, so nothing else can end up behind an <a href>.
 */

export type TaskLink = { id: string; url: string; title: string | null };

export const MAX_LINKS = 20;

/** "docs.google.com/document/d/..." or "https://x.com" → a safe https URL,
 * or null when it isn't a web link. */
export function normalizeUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function parseLinks(raw: string | null | undefined): TaskLink[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v
      .filter((l) => l && typeof l.url === "string" && normalizeUrl(l.url))
      .slice(0, MAX_LINKS)
      .map((l) => ({ id: String(l.id), url: normalizeUrl(l.url)!, title: typeof l.title === "string" && l.title.trim() ? l.title.trim() : null }));
  } catch {
    return [];
  }
}

export function serializeLinks(links: TaskLink[] | null | undefined): string | null {
  const clean = (links ?? []).flatMap((l) => {
    const url = normalizeUrl(l.url);
    return url ? [{ id: l.id, url, title: l.title?.trim() || null }] : [];
  });
  return clean.length ? JSON.stringify(clean.slice(0, MAX_LINKS)) : null;
}

/** What a link is called when you didn't name it: "Google Docs",
 * "youtube.com", "khanacademy.org/math/...". */
const KNOWN: [RegExp, string][] = [
  [/^docs\.google\.com\/document/, "Google Doc"],
  [/^docs\.google\.com\/spreadsheets/, "Google Sheet"],
  [/^docs\.google\.com\/presentation/, "Google Slides"],
  [/^docs\.google\.com\/forms|^forms\.gle/, "Google Form"],
  [/^drive\.google\.com/, "Google Drive"],
  [/^(www\.)?youtube\.com|^youtu\.be/, "YouTube"],
  [/^quizlet\.com/, "Quizlet"],
  [/^(www\.)?khanacademy\.org/, "Khan Academy"],
];

export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function linkLabel(link: Pick<TaskLink, "url" | "title">): string {
  if (link.title) return link.title;
  try {
    const u = new URL(link.url);
    const bare = (u.hostname.replace(/^www\./, "") + u.pathname).replace(/\/$/, "");
    for (const [re, name] of KNOWN) if (re.test(bare)) return name;
    return bare.length > 48 ? `${bare.slice(0, 47)}…` : bare;
  } catch {
    return link.url;
  }
}

/** What you typed in "Add a link": a bare URL, or a name and a URL in
 * either order ("Rubric docs.google.com/..."). Null when there's no link. */
export function parseLinkInput(text: string): { url: string; title: string | null } | null {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  for (const at of [words.length - 1, 0]) {
    const url = normalizeUrl(words[at]);
    if (url && (words[at].includes(".") || /^https?:/i.test(words[at]))) {
      const rest = words.filter((_, i) => i !== at).join(" ").trim();
      return { url, title: rest ? rest.slice(0, 120) : null };
    }
  }
  return null;
}
