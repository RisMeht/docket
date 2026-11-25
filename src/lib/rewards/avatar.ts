/*
 * Your Docket avatar (the pure parts, safe on the client, the server and in
 * tests). Built Duolingo / Wayground style from layers: skin, face, hair
 * (with a color), outfit, hat, accessory and a background. The basics are
 * free; the rest are shop items (kind "avatar", see AVATAR_ITEMS in
 * catalog.ts), some earned by doing work instead of bought. Stored in the
 * rewards prefs JSON as `avatar` (no schema change).
 */

export type AvatarPart = "hair" | "outfit" | "hat" | "acc" | "bg" | "face";
export type AvatarConfig = { skin: string; hairColor: string; hair: string; face: string; outfit: string; outfitColor: string; hat: string | null; acc: string | null; bg: string; eyes?: string | null; brows?: string | null; mouth?: string | null; shape?: string | null };

/** Fine-tuning the face (free). Unset means the expression decides. */
export const EYES: Record<string, string> = { default: "Bright", happy: "Happy", closed: "Closed", wink: "Wink", squint: "Squint", side: "Side", surprised: "Wide" };
export const BROWS: Record<string, string> = { defaultNatural: "Natural", raisedExcitedNatural: "Raised", flatNatural: "Flat", upDownNatural: "Quirked", frownNatural: "Focused", sadConcernedNatural: "Worried", unibrowNatural: "Unibrow", angryNatural: "Fierce" };
export const MOUTHS: Record<string, string> = { smile: "Big smile", twinkle: "Little smile", default: "Neutral", serious: "Serious", tongue: "Tongue", disbelief: "Oh", eating: "Munching", concerned: "Uh-oh" };

export const SKINS = ["#ffdbb4", "#f8d0a8", "#edb98a", "#d08b5b", "#ae5d29", "#8d5524", "#614335", "#4a2f22"] as const;
export const HAIR_COLORS = ["#2c1b18", "#4a312c", "#724133", "#a55728", "#b58143", "#d6b370", "#ecdcbf", "#c93305", "#e8e1e1", "#f59797", "#5b7cf0", "#36b37e", "#8b5cf6"] as const;
export const OUTFIT_COLORS = ["#5b7cf0", "#ef4444", "#22c55e", "#f59e0b", "#8b5cf6", "#ec4899", "#0ea5e9", "#334155", "#f1f5f9", "#14b8a6"] as const;

/** Free for everyone. Anything not listed here is a shop item id. */
export const FREE: Record<AvatarPart, string[]> = {
  hair: ["short", "long", "bun", "bob", "buzz", "ponytail", "hijab", "turban"],
  face: ["smile", "grin", "calm", "wink", "surprised", "cool"],
  outfit: ["tee", "hoodie"],
  hat: [],
  acc: [],
  bg: ["sky", "mint", "peach", "lilac"],
};

export const PART_LABEL: Record<AvatarPart, string> = { hair: "Hair", face: "Face", outfit: "Outfit", hat: "Hat", acc: "Extras", bg: "Background" };
export const FREE_LABEL: Record<string, string> = {
  short: "Short", long: "Long", bun: "Bun", bob: "Bob", buzz: "Caesar", ponytail: "Swept long", hijab: "Hijab", turban: "Turban",
  smile: "Smile", grin: "Grin", calm: "Calm", wink: "Wink", surprised: "Wow", cool: "Cool",
  tee: "Tee", hoodie: "Hoodie", sky: "Sky", mint: "Mint", peach: "Peach", lilac: "Lilac",
};

export const DEFAULT_AVATAR: AvatarConfig = { skin: SKINS[2], hairColor: HAIR_COLORS[1], hair: "short", face: "smile", outfit: "hoodie", outfitColor: OUTFIT_COLORS[0], hat: null, acc: null, bg: "sky" };

/** Shop items' ids map to a drawing by dropping the "av-" prefix. */
export const artId = (id: string) => id.replace(/^av-/, "");

/* -------------------------------------------------- class collections */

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

/* ----------------------------------------------------------- checking */

type Owned = (id: string) => boolean;
/** The avatar with anything they don't own swapped back to a free part. */
export function sanitizeAvatar(raw: Partial<AvatarConfig> | null | undefined, owns: Owned): AvatarConfig {
  const a = { ...DEFAULT_AVATAR, ...(raw ?? {}) };
  const ok = (part: AvatarPart, v: string | null) => v == null || FREE[part].includes(v) || owns(v);
  const hex = (v: unknown, list: readonly string[], fallback: string) => (typeof v === "string" && list.includes(v) ? v : fallback);
  return {
    skin: hex(a.skin, SKINS, DEFAULT_AVATAR.skin),
    hairColor: hex(a.hairColor, HAIR_COLORS, DEFAULT_AVATAR.hairColor),
    outfitColor: hex(a.outfitColor, OUTFIT_COLORS, DEFAULT_AVATAR.outfitColor),
    hair: ok("hair", a.hair) ? a.hair : DEFAULT_AVATAR.hair,
    face: ok("face", a.face) ? a.face : DEFAULT_AVATAR.face,
    outfit: ok("outfit", a.outfit) ? a.outfit : DEFAULT_AVATAR.outfit,
    hat: ok("hat", a.hat) ? a.hat : null,
    acc: ok("acc", a.acc) ? a.acc : null,
    bg: ok("bg", a.bg) ? a.bg : DEFAULT_AVATAR.bg,
    eyes: a.eyes && EYES[a.eyes] ? a.eyes : null,
    brows: a.brows && BROWS[a.brows] ? a.brows : null,
    mouth: a.mouth && MOUTHS[a.mouth] ? a.mouth : null,
    shape: a.shape && ["oval", "square", "heart", "wide"].includes(a.shape) ? a.shape : null,
  };
}
/** Did they change anything they don't own? (The server refuses it.) */
export function unownedParts(raw: Partial<AvatarConfig>, owns: Owned): string[] {
  const out: string[] = [];
  for (const part of ["hair", "face", "outfit", "hat", "acc", "bg"] as AvatarPart[]) {
    const v = raw[part as keyof AvatarConfig] as string | null | undefined;
    if (v && !FREE[part].includes(v) && !owns(v)) out.push(v);
  }
  return out;
}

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
  return { ...DEFAULT_AVATAR, ...prefs.avatar };
}
