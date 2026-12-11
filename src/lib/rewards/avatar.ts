/*
 * Your Docket character (the pure parts, safe on the client, the server and
 * in tests). Characters are Open Peeps, a hand-drawn character library by
 * Pablo Stanley (CC0, openpeeps.com), drawn by DiceBear
 * (components/rewards/avatar-art.tsx). Docket adds its own backdrops.
 *
 * A character is a set of slots: head (hair, a head covering or a hat),
 * face, facial hair, glasses and a backdrop, plus colors for skin, hair
 * and clothes. Who you are (skin, the everyday hairstyles of every texture,
 * head coverings, facial hair, every color) is free; the rest are Shop
 * items (kind "avatar", see AVATAR_ITEMS in catalog.ts). Stored in the
 * rewards prefs JSON as `avatar` (no schema change), with up to six saved
 * outfits in `looks`.
 */

export type AvatarPart = "head" | "face" | "beard" | "acc" | "bg";
export const AVATAR_PARTS: AvatarPart[] = ["head", "face", "beard", "acc", "bg"];

export type AvatarConfig = {
  /** 4 = Open Peeps. Anything older is upgraded on read (upgradeAvatar). */
  v?: 4;
  head: string;
  face: string;
  beard: string | null;
  acc: string | null;
  skin: string;
  hair: string;
  outfit: string;
  bg: string;
  /** Set only on a shown picture (shownAvatar): the initials color the
   * student picked instead of their character. Never stored in `avatar`. */
  mono?: string;
};

/* ------------------------------------------------------------- colors */

export const SKINS = ["#ffdbb4", "#f5c9a0", "#edb98a", "#e0a46e", "#d08b5b", "#ae5d29", "#8d4a2b", "#694d3d", "#4a2f25"] as const;
export const HAIR_COLORS = ["#16161a", "#2c1b18", "#4a312c", "#724133", "#a55728", "#b58143", "#d6b370", "#ecdcbf", "#e8e1e1", "#c93305", "#f59797", "#7c5cf0", "#3f8fd8", "#2fa38f"] as const;
export const OUTFIT_COLORS = ["#8fa7df", "#3f8fd8", "#9ddadb", "#78e185", "#2fa38f", "#fdea6b", "#ffcf77", "#e78276", "#ff5c5c", "#e279c7", "#b38cf5", "#3c4f5c", "#262e33", "#e6e6e6"] as const;

/** Initials pictures: the old people monogram colors plus black. White
 * initials on the color. Stored in the rewards prefs as `mono`. */
export const MONO_COLORS = [
  { id: "#3b6fe0", name: "Blue" },
  { id: "#5b5bd6", name: "Indigo" },
  { id: "#7b55e0", name: "Violet" },
  { id: "#e04f78", name: "Pink" },
  { id: "#e5484d", name: "Red" },
  { id: "#e8693a", name: "Orange" },
  { id: "#d1951f", name: "Gold" },
  { id: "#2f9e78", name: "Green" },
  { id: "#2f8fbf", name: "Teal" },
  { id: "#3d4350", name: "Graphite" },
  { id: "#111113", name: "Black" },
] as const;
/** Everyone's picture until they choose one: the free Blue initials (solid
 * Docket blue, white letters). Drawn, never stored, so a real choice (a
 * character, an icon, other initials) always wins and nobody needs a
 * backfill: missing, empty or broken prefs all land here. */
export const DEFAULT_MONO = MONO_COLORS[0].id;
/** A stored initials color, or null when it isn't one of ours. */
export const monoColor = (v: unknown): string | null => (typeof v === "string" && MONO_COLORS.some((c) => c.id === v) ? v : null);

/* ---------------------------------------------------- free and labels */

/** Free for everyone, by slot. Anything not here is a Shop item id. */
export const FREE: Record<AvatarPart, string[]> = {
  head: ["short1", "short2", "short3", "short5", "shaved1", "flatTop", "afro", "twists", "dreads1", "cornrows", "bun", "bangs", "medium1", "mediumStraight", "long", "longCurly", "grayShort", "grayMedium", "grayBun", "hijab", "turban", "noHair1", "noHair2", "bear"],
  face: ["smile", "smileBig", "calm", "cute", "cheeky", "blank", "serious", "eyesClosed"],
  beard: ["chin", "full", "full2", "full3", "full4", "goatee1", "goatee2", "moustache1", "moustache2", "moustache3", "moustache4", "moustache5", "moustache6", "moustache7", "moustache8", "moustache9"],
  acc: ["glasses", "glasses2"],
  bg: ["sky", "mint", "peach", "lilac", "cloud"],
};
/** Slots you can leave empty. */
export const OPTIONAL: Partial<Record<AvatarPart, true>> = { beard: true, acc: true };

export const PART_LABEL: Record<AvatarPart, string> = { head: "Hair and hats", face: "Faces", beard: "Facial hair", acc: "Glasses", bg: "Backdrops" };

/** Names of the free choices, by slot. */
export const FREE_LABEL: Partial<Record<AvatarPart, Record<string, string>>> = {
  head: {
    short1: "Short", short2: "Neat", short3: "Short waves", short5: "Side part", shaved1: "Close shave", flatTop: "Flat top", afro: "Afro", twists: "Twists",
    dreads1: "Locs", cornrows: "Cornrows", bun: "Top bun", bangs: "Bangs", medium1: "Shoulder length", mediumStraight: "Straight", long: "Long", longCurly: "Long curls",
    grayShort: "Short, gray", grayMedium: "Medium, gray", grayBun: "Bun, gray", bear: "Balding", hijab: "Hijab", turban: "Turban", noHair1: "Bald", noHair2: "Buzz cut",
  },
  face: { smile: "Smile", smileBig: "Big smile", calm: "Calm", cute: "Sweet", cheeky: "Cheeky", blank: "Neutral", serious: "Serious", eyesClosed: "Eyes closed" },
  beard: {
    chin: "Chin strap", full: "Full beard", full2: "Short beard", full3: "Long beard", full4: "Big beard", goatee1: "Goatee", goatee2: "Soul patch",
    moustache1: "Moustache", moustache2: "Thin moustache", moustache3: "Handlebar", moustache4: "Walrus", moustache5: "Pencil", moustache6: "Chevron", moustache7: "Curled", moustache8: "Horseshoe", moustache9: "Brush",
  },
  acc: { glasses: "Glasses", glasses2: "Rectangle frames" },
  bg: { sky: "Sky", mint: "Mint", peach: "Peach", lilac: "Lilac", cloud: "Cloud" },
};
/** Heads Open Peeps colors itself (headContrastColor). */
const HAIR_ART = ["bangs", "cornrows", "grayBun", "grayMedium", "grayShort", "mediumBangs2", "mohawk", "mohawk2", "noHair3", "short4"];
/** Heads whose hair is drawn in ink, which Docket fills with the hair color
 * (avatar-art.tsx). Bald heads, hats and head coverings are left as drawn. */
export const HAIR_INK = new Set(["afro", "bangs2", "bantuKnots", "bun", "bun2", "buns", "cornrows2", "dreads1", "dreads2", "flatTop", "flatTopLong", "hatBeanie", "long", "longAfro", "longBangs", "longCurly", "medium1", "medium2", "medium3", "mediumBangs", "mediumBangs3", "mediumStraight", "pomp", "shaved1", "shaved2", "shaved3", "short1", "short2", "short3", "short5", "twists", "twists2"]);
/** Heads whose hair takes a color. */
export const HAIR_TINT = new Set([...HAIR_ART, ...HAIR_INK]);
export const freeLabel = (part: AvatarPart, v: string) => FREE_LABEL[part]?.[v] ?? v;

export const DEFAULT_AVATAR: AvatarConfig = { v: 4, head: "short3", face: "smile", beard: null, acc: null, skin: SKINS[2], hair: "#4a312c", outfit: OUTFIT_COLORS[1], bg: "sky" };

/* ---------------------------------------------------------- backdrops */

export type Backdrop = { from: string; to: string; dots?: string; dark?: boolean; image?: string };
/** Docket's backdrops: a soft gradient, and for some a quiet pattern. */
export const BACKDROPS: Record<string, Backdrop> = {
  sky: { from: "#e3eeff", to: "#bcd3ff" },
  mint: { from: "#e1f8ef", to: "#b4ead5" },
  peach: { from: "#fff0e4", to: "#ffd1b8" },
  lilac: { from: "#f0e9ff", to: "#d6c6ff" },
  cloud: { from: "#f5f6f8", to: "#dfe3ea" },
  "aa-bg-sunset": { from: "#ffd59e", to: "#ff8aa6" },
  "aa-bg-lagoon": { from: "#9ff0e6", to: "#4fa6f0" },
  "aa-bg-bloom": { from: "#ffe1f0", to: "#f7a8d8", dots: "#ffffff" },
  "aa-bg-citrus": { from: "#fff7a8", to: "#ffc46b" },
  "aa-bg-dusk": { from: "#a28cff", to: "#ff9ec7" },
  "aa-bg-midnight": { from: "#2b3170", to: "#0f1430", dots: "#c9d3ff", dark: true },
  "aa-bg-aurora": { from: "#1b4b5a", to: "#5b2a86", dots: "#9ff7d4", dark: true },
  "aa-bg-gold": { from: "#ffe7a3", to: "#d9982b", dots: "#fff6d8" },
  "aa-bg-spotlight": { from: "#3a2f63", to: "#151022", dots: "#ffd98a", dark: true },
  "aa-bg-halo": { from: "#fffdf2", to: "#ffe9a8", dots: "#ffffff" },
  "aa-bg-snow": { from: "#e8f3ff", to: "#a9c8f0", dots: "#ffffff" },
  "aa-bg-wb-peppermint": { from: "#ffe4e6", to: "#f43f5e", dots: "#ffffff" },
  "aa-bg-wb-night": { from: "#0b1636", to: "#27477f", image: "/shop-art/winter-night.svg", dark: true },
  "aa-bg-hd-firstsnow": { from: "#fbcfe8", to: "#dbeafe", image: "/shop-art/first-snow.svg" },
  "aa-bg-hd-cocoa": { from: "#fde7d3", to: "#b9774b", dots: "#fffaf2" },
  "aa-bg-hd-wrap": { from: "#dc2626", to: "#7f1d1d", dots: "#fcd34d", dark: true },
  "aa-bg-hd-midnight": { from: "#0c0a2a", to: "#3b0764", image: "/shop-art/midnight.svg", dark: true },
  "aa-bg-confetti": { from: "#2a2550", to: "#11102a", dots: "#ffd166", dark: true },
  "aa-bg-lab": { from: "#d9fbf4", to: "#7fd8c6", dots: "#ffffff" },
  "aa-bg-studio": { from: "#ffe4f1", to: "#f59ac4", dots: "#ffffff" },
  "aa-bg-graph": { from: "#eef0ff", to: "#a9b2f5", dots: "#ffffff" },
  "aa-bg-library": { from: "#fff3dc", to: "#f0c27a", dots: "#ffffff" },
  "aa-bg-field": { from: "#e4f9d9", to: "#8fd47a", dots: "#ffffff" },
};
/** Admin-made backdrops (two colors, or an uploaded picture), filled in by shop-config. */
export const CUSTOM_BACKDROPS: Record<string, Backdrop> = {};
export const backdropOf = (id: string): Backdrop => CUSTOM_BACKDROPS[id] ?? BACKDROPS[id] ?? BACKDROPS.sky;

/* ------------------------------------------------- item id -> drawing */

/** What a Shop piece draws: the Open Peeps value for its slot. Backdrops
 * draw by id. Filled in from AVATAR_ITEMS (catalog.ts), whose ids are
 * `op-<slot>-<value>`. */
export const artValue = (id: string) => (id.startsWith("op-") ? id.split("-").slice(2).join("-") : id);

/* ------------------------------------------------- class collections */

export type Subject = "science" | "art" | "math" | "english" | "sports";
export const SUBJECTS: Record<Subject, { name: string; color: string; words: RegExp }> = {
  science: { name: "Lab crew", color: "#14b8a6", words: /\b(bio|biology|chem|chemistry|physics|science|sci|lab|environmental|astronomy|anatomy|earth)\b/i },
  art: { name: "Studio", color: "#ec4899", words: /\b(art|arts|design|studio|drawing|painting|photo|photography|ceramics|music|band|choir|theater|theatre|film)\b/i },
  math: { name: "Mathletes", color: "#6366f1", words: /\b(math|maths|calc|calculus|algebra|geometry|stat|stats|statistics|precalc|trig|trigonometry|quant)\b/i },
  english: { name: "Bookworms", color: "#f59e0b", words: /\b(english|literature|lit|writing|reading|humanities|history|social|language|spanish|french|latin|chinese|japanese)\b/i },
  sports: { name: "Team spirit", color: "#ef4444", words: /\b(pe|p\.e\.|physical|sport|sports|health|athletics|fitness|wellness|dance)\b/i },
};
export function subjectOf(courseName: string | null | undefined): Subject | null {
  if (!courseName) return null;
  for (const [k, v] of Object.entries(SUBJECTS) as [Subject, (typeof SUBJECTS)[Subject]][]) if (v.words.test(courseName)) return k;
  return null;
}
/** Finished assignments per subject, from (course name, finished) pairs. */
export function subjectCounts(items: { course: string | null | undefined; done: boolean }[]): Record<Subject, number> {
  const out = { science: 0, art: 0, math: 0, english: 0, sports: 0 } as Record<Subject, number>;
  for (const i of items) {
    if (!i.done) continue;
    const s = subjectOf(i.course);
    if (s) out[s]++;
  }
  return out;
}

/* ---------------------------------------------------------- upgrading */

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
/** The closest color in a palette (older saves used other palettes). */
export function nearest(hex: unknown, list: readonly string[], fallback: string): string {
  if (typeof hex !== "string" || !/^#[0-9a-f]{6}$/i.test(hex)) return fallback;
  const h = hex.toLowerCase();
  if (list.includes(h)) return h;
  const [r, g, b] = rgb(h);
  let best = fallback;
  let d = Infinity;
  for (const c of list) {
    const [x, y, z] = rgb(c);
    const e = (r - x) ** 2 + (g - y) ** 2 + (b - z) ** 2;
    if (e < d) [d, best] = [e, c];
  }
  return best;
}

/** Avataaars hairstyles (Dec 2026) as the closest free Open Peeps head. */
const OLD_HAIR: Record<string, string> = {
  shortFlat: "short1", shortRound: "short2", shortWaved: "short3", shortCurly: "twists", theCaesar: "shaved1", theCaesarAndSidePart: "short5", sides: "shaved1",
  fro: "afro", dreads01: "dreads1", curly: "longCurly", bob: "bangs", bun: "bun", straight01: "long", straight02: "mediumStraight", longButNotTooLong: "medium1",
  hijab: "hijab", turban: "turban", bald: "noHair1",
};
const OLD_BEARD: Record<string, string> = { beardLight: "chin", beardMedium: "full2", beardMajestic: "full3", moustacheFancy: "moustache3", moustacheMagnum: "moustache1" };
const OLD_FACE: Record<string, string> = { happy: "smile", wink: "cheeky", closed: "eyesClosed", default: "smile", squint: "calm", side: "blank", smile: "smile", serious: "serious" };

/** Any saved avatar, read the current way. Earlier characters keep their
 * skin, hair color, clothes color, backdrop and the closest free hairstyle,
 * face and facial hair; their Shop pieces were refunded (RETIRED_AVATAR). */
export function upgradeAvatar(raw: Record<string, unknown> | Partial<AvatarConfig> | null | undefined): AvatarConfig {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (r.v === 4) return { ...DEFAULT_AVATAR, ...(r as Partial<AvatarConfig>), v: 4 };
  if (!raw) return { ...DEFAULT_AVATAR };
  const s = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : "");
  const bg = s("bg");
  const glasses = s("glasses");
  return {
    ...DEFAULT_AVATAR,
    skin: nearest(r.skin, SKINS, DEFAULT_AVATAR.skin),
    hair: nearest(r.hairColor, HAIR_COLORS, DEFAULT_AVATAR.hair),
    outfit: nearest(r.outfitColor, OUTFIT_COLORS, DEFAULT_AVATAR.outfit),
    head: OLD_HAIR[s("hair")] ?? DEFAULT_AVATAR.head,
    face: OLD_FACE[s("eyes")] ?? OLD_FACE[s("face")] ?? DEFAULT_AVATAR.face,
    beard: OLD_BEARD[s("beard")] ?? null,
    acc: glasses === "prescription01" || glasses === "prescription02" ? "glasses2" : glasses === "round" ? "glasses" : null,
    bg: FREE.bg.includes(bg) || BACKDROPS[bg] || CUSTOM_BACKDROPS[bg] ? bg : DEFAULT_AVATAR.bg,
  };
}

/* ----------------------------------------------------------- checking */

type Owned = (id: string) => boolean;

/** Is this a value the slot can hold (free, or a piece for that slot)? */
export function fitsSlot(part: AvatarPart, v: string, itemPart?: (id: string) => AvatarPart | undefined): boolean {
  return FREE[part].includes(v) || itemPart?.(v) === part || (part === "bg" && !!CUSTOM_BACKDROPS[v]);
}

/** The avatar with anything they don't own (or that doesn't fit) swapped
 * back to a free choice. `itemPart` says which slot a Shop piece is for. */
export function sanitizeAvatar(raw: Partial<AvatarConfig> | null | undefined, owns: Owned, itemPart?: (id: string) => AvatarPart | undefined): AvatarConfig {
  const a = upgradeAvatar(raw);
  const out: AvatarConfig = {
    ...DEFAULT_AVATAR,
    skin: nearest(a.skin, SKINS, DEFAULT_AVATAR.skin),
    hair: nearest(a.hair, HAIR_COLORS, DEFAULT_AVATAR.hair),
    outfit: nearest(a.outfit, OUTFIT_COLORS, DEFAULT_AVATAR.outfit),
  };
  for (const part of AVATAR_PARTS) {
    const v = a[part];
    if (v == null) {
      if (OPTIONAL[part]) (out as Record<string, unknown>)[part] = null;
      continue;
    }
    const ok = fitsSlot(part, v, itemPart) && (FREE[part].includes(v) || owns(v));
    (out as Record<string, unknown>)[part] = ok ? v : OPTIONAL[part] ? null : DEFAULT_AVATAR[part];
  }
  return out;
}
/** Pieces they put on but don't own (the server refuses the save). */
export function unownedParts(raw: Partial<AvatarConfig>, owns: Owned): string[] {
  const a = upgradeAvatar(raw);
  return AVATAR_PARTS.filter((p) => { const v = a[p]; return !!v && !FREE[p].includes(v) && !owns(v); }).map((p) => a[p] as string);
}

/* --------------------------------------------------------- saved looks */

export type SavedLook = { id: string; name: string; avatar: AvatarConfig };
export const MAX_LOOKS = 6;

/* ------------------------------------------------------ earned pieces */

/** What the student has done that unlocks pieces you can't buy. */
export type EarnCtx = { badges: Set<string>; subjects: Record<Subject, number> };
export const NO_EARN: EarnCtx = { badges: new Set(), subjects: { science: 0, art: 0, math: 0, english: 0, sports: 0 } };

/** Earned (not bought) and done: an award piece whose award is earned, or a
 * class collection piece whose subject count is reached. */
export function earnedPiece(item: { badge?: string; subject?: Subject; count?: number; price: number }, ctx: EarnCtx): boolean {
  if (item.price > 0) return false;
  if (item.subject) return (ctx.subjects[item.subject] ?? 0) >= (item.count ?? 1);
  if (item.badge) return ctx.badges.has(item.badge);
  return false;
}

/** Finished assignments per subject since `since` (when Rewards started), so
 * collections grow with new work instead of unlocking all at once. */
export function subjectCountsSince(items: { course: string | null | undefined; done: boolean; at: string | null }[], since: string): Record<Subject, number> {
  return subjectCounts(items.filter((i) => i.done && !!i.at && i.at >= since));
}

/** The avatar someone shows as their picture (from their stored prefs), or
 * null. Only the drawing's ids and colors, nothing else about them. */
export function shownAvatar(prefs: { avatar?: Partial<AvatarConfig> | null; avatarPic?: boolean; mono?: string | null } | null | undefined): AvatarConfig | null {
  // Picked initials win; the character underneath is kept for switching back.
  const mono = monoColor(prefs?.mono);
  if (mono) return { ...upgradeAvatar(prefs?.avatar ?? null), mono };
  if (!prefs?.avatar || prefs.avatarPic === false) return null;
  const { mono: _drop, ...a } = upgradeAvatar(prefs.avatar); // eslint-disable-line @typescript-eslint/no-unused-vars
  return a;
}

/** A random look from what you can wear (Wayground's Random Shuffle). */
export function shuffleAvatar(base: AvatarConfig, options: Record<AvatarPart, string[]>, rand = Math.random): AvatarConfig {
  const pick = <T,>(l: readonly T[]) => l[Math.floor(rand() * l.length)];
  const next = { ...base };
  // Who you are stays (skin, hair color, facial hair); the rest changes.
  for (const part of ["head", "face", "acc", "bg"] as AvatarPart[]) {
    const l = options[part];
    (next as Record<string, unknown>)[part] = part === "acc" && (rand() > 0.3 || !l.length) ? null : l.length ? pick(l) : base[part];
  }
  next.outfit = pick(OUTFIT_COLORS);
  return next;
}
