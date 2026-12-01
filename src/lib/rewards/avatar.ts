/*
 * Your Docket character (the pure parts, safe on the client, the server and
 * in tests). Characters are drawn with Avataaars, a modular character system
 * illustrated by Pablo Stanley (free for personal and commercial use, see
 * avataaars.com), through DiceBear (components/rewards/avatar-art.tsx).
 * Docket adds its own backdrops behind them.
 *
 * A character is a set of slots: hair (or a head covering), hat, glasses,
 * outfit, eyes, brows, mouth, facial hair and a backdrop, plus colors for
 * skin, hair, outfit, hat and glasses. Everything about who you are (skin,
 * every hair texture, head coverings, brows, facial hair, colors) is free.
 * Style pieces are Shop items (kind "avatar", see AVATAR_ITEMS in
 * catalog.ts). Stored in the rewards prefs JSON as `avatar` (no schema
 * change), with up to six saved outfits in `looks`.
 */

export type AvatarPart = "hair" | "hat" | "glasses" | "outfit" | "eyes" | "brows" | "mouth" | "beard" | "bg";
export const AVATAR_PARTS: AvatarPart[] = ["hair", "hat", "glasses", "outfit", "eyes", "brows", "mouth", "beard", "bg"];

export type AvatarConfig = {
  /** 2 = Avataaars. Anything older is upgraded on read (upgradeAvatar). */
  v?: 2;
  skin: string;
  hair: string;
  hairColor: string;
  hat: string | null;
  hatColor: string;
  glasses: string | null;
  glassesColor: string;
  outfit: string;
  outfitColor: string;
  eyes: string;
  brows: string;
  mouth: string;
  beard: string | null;
  bg: string;
};

/* ------------------------------------------------------------- colors */

export const SKINS = ["#ffdbb4", "#f5c9a0", "#edb98a", "#e0a46e", "#d08b5b", "#ae5d29", "#8d4a2b", "#614335", "#4a2f25"] as const;
export const HAIR_COLORS = ["#2c1b18", "#4a312c", "#724133", "#a55728", "#b58143", "#d6b370", "#ecdcbf", "#e8e1e1", "#c93305", "#f59797", "#7c5cf0", "#3f8fd8", "#2fa38f"] as const;
export const OUTFIT_COLORS = ["#5199e4", "#25557c", "#65c9ff", "#3c4f5c", "#262e33", "#929598", "#e6e6e6", "#ffffff", "#a7ffc4", "#ffffb1", "#ffafb9", "#ff488e", "#ff5c5c", "#b38cf5"] as const;
export const HAT_COLORS = OUTFIT_COLORS;
export const GLASSES_COLORS = ["#262e33", "#3c4f5c", "#929598", "#e6e6e6", "#25557c", "#5199e4", "#ff5c5c", "#ff488e", "#ffdeb5"] as const;

/* ---------------------------------------------------- free and labels */

/** Free for everyone, by slot. Anything not here is a Shop item id. */
export const FREE: Record<AvatarPart, string[]> = {
  hair: ["shortFlat", "shortRound", "shortWaved", "shortCurly", "theCaesar", "theCaesarAndSidePart", "sides", "fro", "dreads01", "curly", "bob", "bun", "straight01", "straight02", "longButNotTooLong", "hijab", "turban", "bald"],
  hat: [],
  glasses: ["prescription01", "prescription02", "round", "eyepatch"],
  outfit: ["shirtCrewNeck", "shirtScoopNeck", "shirtVNeck", "hoodie"],
  eyes: ["default", "happy", "wink", "squint", "side", "closed"],
  brows: ["default", "defaultNatural", "flatNatural", "raisedExcited", "raisedExcitedNatural", "upDown", "upDownNatural", "sadConcerned", "sadConcernedNatural", "frownNatural", "angry", "angryNatural", "unibrowNatural"],
  mouth: ["smile", "default", "twinkle", "serious", "concerned"],
  beard: ["beardLight", "beardMedium", "beardMajestic", "moustacheFancy", "moustacheMagnum"],
  bg: ["sky", "mint", "peach", "lilac", "cloud"],
};
/** Slots you can leave empty. */
export const OPTIONAL: Partial<Record<AvatarPart, true>> = { hat: true, glasses: true, beard: true };

export const PART_LABEL: Record<AvatarPart, string> = { hair: "Hair", hat: "Hats", glasses: "Glasses", outfit: "Outfits", eyes: "Eyes", brows: "Brows", mouth: "Mouths", beard: "Facial hair", bg: "Backdrops" };

export const FREE_LABEL: Record<string, string> = {
  shortFlat: "Short and flat", shortRound: "Short and round", shortWaved: "Short waves", shortCurly: "Short curls", theCaesar: "Caesar", theCaesarAndSidePart: "Side part",
  sides: "Shaved top", fro: "Afro", dreads01: "Short locs", curly: "Curls", bob: "Bob", bun: "Top bun", straight01: "Long and straight", straight02: "Long, tucked",
  longButNotTooLong: "Shoulder length", hijab: "Hijab", turban: "Turban", bald: "Bald",
  prescription01: "Half rims", prescription02: "Classic frames", round: "Round frames", eyepatch: "Eye patch",
  shirtCrewNeck: "Crew neck tee", shirtScoopNeck: "Scoop neck tee", shirtVNeck: "V-neck tee", hoodie: "Hoodie",
  default: "Bright", happy: "Happy", wink: "Wink", squint: "Squint", side: "Side glance", closed: "Calm",
  defaultNatural: "Soft", flatNatural: "Flat", raisedExcited: "Excited", raisedExcitedNatural: "Excited, soft", upDown: "Skeptical", upDownNatural: "Skeptical, soft",
  sadConcerned: "Worried", sadConcernedNatural: "Worried, soft", frownNatural: "Thinking", angry: "Determined", angryNatural: "Determined, soft", unibrowNatural: "Unibrow",
  smile: "Big smile", twinkle: "Grin", serious: "Serious", concerned: "Uh oh",
  beardLight: "Stubble", beardMedium: "Short beard", beardMajestic: "Full beard", moustacheFancy: "Curled moustache", moustacheMagnum: "Moustache",
  sky: "Sky", mint: "Mint", peach: "Peach", lilac: "Lilac", cloud: "Cloud",
};
/** The label a brow or eye shows when it's shared with another slot. */
export const BROW_DEFAULT_LABEL = "Classic";

export const DEFAULT_AVATAR: AvatarConfig = {
  v: 2, skin: SKINS[2], hair: "shortWaved", hairColor: HAIR_COLORS[1], hat: null, hatColor: OUTFIT_COLORS[12], glasses: null, glassesColor: GLASSES_COLORS[0],
  outfit: "hoodie", outfitColor: OUTFIT_COLORS[0], eyes: "happy", brows: "defaultNatural", mouth: "smile", beard: null, bg: "sky",
};

/* ---------------------------------------------------------- backdrops */

export type Backdrop = { from: string; to: string; dots?: string; dark?: boolean };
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
  "aa-bg-confetti": { from: "#2a2550", to: "#11102a", dots: "#ffd166", dark: true },
  "aa-bg-lab": { from: "#d9fbf4", to: "#7fd8c6", dots: "#ffffff" },
  "aa-bg-studio": { from: "#ffe4f1", to: "#f59ac4", dots: "#ffffff" },
  "aa-bg-graph": { from: "#eef0ff", to: "#a9b2f5", dots: "#ffffff" },
  "aa-bg-library": { from: "#fff3dc", to: "#f0c27a", dots: "#ffffff" },
  "aa-bg-field": { from: "#e4f9d9", to: "#8fd47a", dots: "#ffffff" },
};
/** Admin-made backdrops (two colors each), filled in by shop-config. */
export const CUSTOM_BACKDROPS: Record<string, [string, string]> = {};
export function backdropOf(id: string): Backdrop {
  const c = CUSTOM_BACKDROPS[id];
  if (c) return { from: c[0], to: c[1] };
  return BACKDROPS[id] ?? BACKDROPS.sky;
}

/* ------------------------------------------------- item id -> drawing */

/** What a Shop piece draws: the Avataaars value for its slot (and, for
 * graphic tees, the graphic). Backdrops draw by id. */
export const ITEM_ART: Record<string, { value: string; graphic?: string }> = {};
const art = (ids: Record<string, string | [string, string]>) => {
  for (const [id, v] of Object.entries(ids)) ITEM_ART[id] = Array.isArray(v) ? { value: v[0], graphic: v[1] } : { value: v };
};
art({
  "aa-hair-bighair": "bigHair", "aa-hair-curvy": "curvy", "aa-hair-dreads": "dreads", "aa-hair-twists": "dreads02", "aa-hair-frida": "frida", "aa-hair-froband": "froBand",
  "aa-hair-sharpbob": "miaWallace", "aa-hair-shaggy": "shaggy", "aa-hair-mullet": "shaggyMullet", "aa-hair-sweep": "shavedSides", "aa-hair-strand": "straightAndStrand", "aa-hair-frizzle": "frizzle",
  "aa-hat-fedora": "hat", "aa-hat-earflap": "winterHat1", "aa-hat-pombeanie": "winterHat02", "aa-hat-santa": "winterHat03", "aa-hat-catbeanie": "winterHat04",
  "aa-glasses-bigframes": "kurt", "aa-glasses-aviators": "sunglasses", "aa-glasses-wayfarers": "wayfarers",
  "aa-fit-collar": "collarAndSweater", "aa-fit-blazer": "blazerAndShirt", "aa-fit-blazersweater": "blazerAndSweater", "aa-fit-overalls": "overall",
  "aa-tee-pizza": ["graphicShirt", "pizza"], "aa-tee-bear": ["graphicShirt", "bear"], "aa-tee-deer": ["graphicShirt", "deer"], "aa-tee-diamond": ["graphicShirt", "diamond"],
  "aa-tee-hola": ["graphicShirt", "hola"], "aa-tee-bat": ["graphicShirt", "bat"], "aa-tee-skull": ["graphicShirt", "skull"], "aa-tee-skullline": ["graphicShirt", "skullOutline"],
  "aa-eyes-hearts": "hearts", "aa-eyes-wow": "surprised", "aa-eyes-wacky": "winkWacky", "aa-eyes-roll": "eyeRoll",
  "aa-mouth-tongue": "tongue", "aa-mouth-snack": "eating", "aa-mouth-disbelief": "disbelief", "aa-mouth-grimace": "grimace", "aa-mouth-gasp": "screamOpen",
});
/** The drawing value of a slot (a free name, or a Shop piece's art). */
export const artValue = (id: string) => ITEM_ART[id]?.value ?? id;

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

/** Hairstyles from the earlier characters, as the closest free style. */
const OLD_HAIR: Record<string, string> = {
  short: "shortFlat", coils: "fro", curlytop: "shortCurly", sideswoop: "shortWaved", waves: "shortWaved", long: "straight01", bob: "bob", bun: "bun",
  ponytail: "longButNotTooLong", pigtails: "straight02", buzz: "theCaesar", bald: "bald",
  "av-hair-afro": "fro", "av-hair-curly": "curly", "av-hair-wavy": "longButNotTooLong", "av-hair-locs": "straight01", "av-hair-braids": "straight02", "av-hair-boxbraids": "dreads01",
  "av-hair-dreadlocs": "dreads01", "av-hair-spacebuns": "bun", "av-hair-messybun": "bun", "av-hair-highpony": "longButNotTooLong", "av-hair-curtain": "longButNotTooLong",
  "av-hair-pixie": "shortWaved", "av-hair-undercut": "theCaesarAndSidePart", "av-hair-spiky": "shortFlat", "av-hair-mohawk": "sides", "av-hair-topknot": "bun", "av-hair-flower": "straight01",
  "av-hair-frizzle": "shortCurly", "av-hair-shortcurly": "shortCurly", "av-hair-shortround": "shortRound", "av-hair-bighair": "straight01", "av-hair-twists": "dreads01",
  "av-hair-shortlocs": "dreads01", "av-hair-sleek": "bob", "av-hair-shoulder": "longButNotTooLong", "av-hair-blunt": "bob", "av-hair-swoop": "shortWaved", "av-hair-choppy": "shortFlat",
  "av-hair-tousled": "shortWaved", "av-hair-flowerbangs": "straight01", "av-hair-sidebob": "bob", "av-hair-meadow": "straight01", "av-hair-fluffybob": "bob", "av-hair-swept": "shortWaved",
  "av-hair-twinbuns": "bun", "av-hair-sidepart": "theCaesarAndSidePart",
};
const OLD_GLASSES: Record<string, string> = { "av-acc-roundglasses": "round", "av-acc-prescription": "prescription01", "av-acc-wayfarers": "prescription02", "av-acc-kurt": "round" };
const OLD_EYES: Record<string, string> = { wink: "wink", calm: "closed", surprised: "default", grin: "happy" };
const OLD_MOUTH: Record<string, string> = { grin: "twinkle", calm: "serious", surprised: "concerned" };

/** Any saved avatar, read the current way. Older characters (before
 * Avataaars) keep their skin, hair color, outfit color and the closest free
 * hairstyle; Shop pieces from them were refunded (RETIRED_AVATAR). */
export function upgradeAvatar(raw: Record<string, unknown> | Partial<AvatarConfig> | null | undefined): AvatarConfig {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (r.v === 2) return { ...DEFAULT_AVATAR, ...(r as Partial<AvatarConfig>), v: 2 };
  if (!raw) return { ...DEFAULT_AVATAR };
  const s = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : "");
  const face = s("face");
  const glasses = OLD_GLASSES[s("glasses")] ?? OLD_GLASSES[s("acc")] ?? null;
  return {
    ...DEFAULT_AVATAR,
    skin: nearest(r.skin, SKINS, DEFAULT_AVATAR.skin),
    hairColor: nearest(r.hairColor, HAIR_COLORS, DEFAULT_AVATAR.hairColor),
    outfitColor: nearest(r.outfitColor, OUTFIT_COLORS, DEFAULT_AVATAR.outfitColor),
    hair: OLD_HAIR[s("hair")] ?? DEFAULT_AVATAR.hair,
    outfit: s("outfit") === "tee" ? "shirtCrewNeck" : s("outfit") === "sweater" ? "shirtCrewNeck" : "hoodie",
    glasses,
    eyes: OLD_EYES[face] ?? DEFAULT_AVATAR.eyes,
    mouth: OLD_MOUTH[face] ?? DEFAULT_AVATAR.mouth,
    beard: s("acc") === "av-acc-moustache" ? "moustacheFancy" : null,
    bg: FREE.bg.includes(s("bg")) ? s("bg") : DEFAULT_AVATAR.bg,
  };
}

/* ----------------------------------------------------------- checking */

type Owned = (id: string) => boolean;
const COLOR_KEYS = { skin: SKINS, hairColor: HAIR_COLORS, outfitColor: OUTFIT_COLORS, hatColor: HAT_COLORS, glassesColor: GLASSES_COLORS } as const;

/** Is this a value the slot can hold (free, or a piece for that slot)? */
export function fitsSlot(part: AvatarPart, v: string, itemPart?: (id: string) => AvatarPart | undefined): boolean {
  return FREE[part].includes(v) || itemPart?.(v) === part || (part === "bg" && !!CUSTOM_BACKDROPS[v]);
}

/** The avatar with anything they don't own (or that doesn't fit) swapped
 * back to a free choice. `itemPart` says which slot a Shop piece is for. */
export function sanitizeAvatar(raw: Partial<AvatarConfig> | null | undefined, owns: Owned, itemPart?: (id: string) => AvatarPart | undefined): AvatarConfig {
  const a = upgradeAvatar(raw);
  const out = { ...DEFAULT_AVATAR };
  for (const [k, list] of Object.entries(COLOR_KEYS)) (out as Record<string, unknown>)[k] = nearest(a[k as keyof AvatarConfig], list, DEFAULT_AVATAR[k as keyof AvatarConfig] as string);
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
  return AVATAR_PARTS.map((p) => a[p]).filter((v): v is string => !!v && !Object.values(FREE).some((l) => l.includes(v)) && !owns(v));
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
export function shownAvatar(prefs: { avatar?: Partial<AvatarConfig> | null; avatarPic?: boolean } | null | undefined): AvatarConfig | null {
  if (!prefs?.avatar || prefs.avatarPic === false) return null;
  return upgradeAvatar(prefs.avatar);
}

/** A random outfit from what you can wear (Wayground's Random Shuffle). */
export function shuffleAvatar(base: AvatarConfig, options: Record<AvatarPart, string[]>, rand = Math.random): AvatarConfig {
  const pick = <T,>(l: readonly T[]) => l[Math.floor(rand() * l.length)];
  const next = { ...base };
  // Who you are stays; what you wear changes.
  for (const part of ["outfit", "hat", "glasses", "eyes", "mouth", "bg"] as AvatarPart[]) {
    const l = options[part];
    const chance = part === "hat" ? 0.35 : part === "glasses" ? 0.3 : 1;
    (next as Record<string, unknown>)[part] = OPTIONAL[part] && (rand() > chance || !l.length) ? null : l.length ? pick(l) : base[part];
  }
  next.outfitColor = pick(OUTFIT_COLORS);
  next.hatColor = pick(HAT_COLORS);
  return next;
}
