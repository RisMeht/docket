/*
 * The message filter for friend chat (safe on the client and in tests).
 *
 * Docket's users are students, so every message goes through this before
 * it's saved:
 * - slurs, sexual content and self-harm taunts are refused outright;
 * - everyday swears are masked (f***), so a message still sends;
 * - messages are short and can't be walls of blank lines.
 * It reads past common disguises (f.u.c.k, sh1t, fuuuck) without catching
 * innocent words that contain a bad one (class, Scunthorpe, assignment).
 */

export const CHAT_MAX = 500;

// Stems matched against a whole word (after normalizing). Kept as short
// stems so plurals and -ing forms match too.
const BLOCK_WORDS = [
  "nigger", "nigga", "niggas", "faggot", "fag", "fags", "retard", "retarded", "tranny", "chink", "spic", "kike", "wetback", "gook", "dyke",
  "porn", "porno", "nudes", "nude", "sext", "sexting", "blowjob", "handjob", "cum", "cumming", "dildo", "boobs", "tits", "pussy", "penis", "vagina", "horny", "rape", "raped", "rapist", "molest",
  "kys",
];
// Phrases matched across words.
const BLOCK_PHRASES = ["kill yourself", "killyourself", "go die", "hang yourself", "slit your", "send nudes", "send pics", "unalive yourself"];
// Everyday swears: masked, not refused.
const MASK_WORDS = ["fuck", "fucking", "fucked", "fucker", "fuckin", "motherfucker", "shit", "shitty", "bullshit", "bitch", "bitches", "asshole", "ass", "dick", "dickhead", "bastard", "piss", "pissed", "cunt", "whore", "slut", "wtf", "stfu", "damn", "goddamn", "crap"]
  .filter((w) => !["damn", "crap"].includes(w)); // mild enough to leave alone

const LEET: Record<string, string> = { "0": "o", "1": "i", "!": "i", "3": "e", "4": "a", "@": "a", "5": "s", "$": "s", "7": "t", "8": "b", "9": "g", "+": "t", "|": "i" };

/** Lowercase, undo leetspeak, and squeeze letters repeated 3+ times. */
export function normalize(word: string): string {
  const s = word.toLowerCase().replace(/[0-9!@$+|]/g, (c) => LEET[c] ?? c).replace(/[^a-z]/g, "");
  return s.replace(/(.)\1{2,}/g, "$1$1");
}
const forms = (w: string) => {
  const n = normalize(w);
  return [n, n.replace(/(.)\1/g, "$1")];
};
const BLOCK = new Set(BLOCK_WORDS);
const MASK = new Set(MASK_WORDS);
const hits = (set: Set<string>, w: string) => forms(w).some((f) => set.has(f) || (f.length > 3 && set.has(f.replace(/(s|es|ed|ing|er|ers)$/, ""))));

export type FilterResult = { ok: true; text: string; masked: boolean } | { ok: false; reason: string };

export function filterMessage(raw: string): FilterResult {
  const text = raw.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{3,}/g, "  ").trim();
  if (!text) return { ok: false, reason: "Write something first" };
  if (text.length > CHAT_MAX) return { ok: false, reason: `Keep it under ${CHAT_MAX} characters` };
  const blocked = "That message breaks Docket's rules, so it wasn't sent. Keep it kind.";

  // Phrases, and words spelled out with dots or spaces (f u c k, k.y.s).
  const flat = text.toLowerCase().replace(/[0-9!@$+|]/g, (c) => LEET[c] ?? c);
  const joined = flat.replace(/[^a-z ]/g, "").replace(/\s+/g, " ");
  if (BLOCK_PHRASES.some((p) => joined.includes(p))) return { ok: false, reason: blocked };
  const spelled = [...flat.matchAll(/\b(?:[a-z][\s._*-]){2,}[a-z]\b/g)].map((m) => m[0].replace(/[^a-z]/g, ""));
  if (spelled.some((w) => hits(BLOCK, w))) return { ok: false, reason: blocked };

  let masked = false;
  const out = text.replace(/[\p{L}\p{N}@$!+|*._-]+/gu, (tok) => {
    // Split on dots/underscores/dashes inside a token, but test the whole too.
    if (hits(BLOCK, tok) || tok.split(/[._-]+/).some((p) => hits(BLOCK, p))) throw new Error("block");
    if (hits(MASK, tok)) {
      masked = true;
      return tok[0] + "*".repeat(Math.max(2, tok.length - 1));
    }
    return tok;
  });
  return { ok: true, text: out, masked };
}

/** filterMessage, without throwing. */
export function checkMessage(raw: string): FilterResult {
  try {
    return filterMessage(raw);
  } catch {
    return { ok: false, reason: "That message breaks Docket's rules, so it wasn't sent. Keep it kind." };
  }
}

export const REPORT_REASONS = [
  { id: "bullying", label: "Bullying or being mean" },
  { id: "inappropriate", label: "Inappropriate or sexual" },
  { id: "unsafe", label: "Makes me feel unsafe" },
  { id: "spam", label: "Spam" },
  { id: "other", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["id"];
