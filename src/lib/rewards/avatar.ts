/*
 * Your Docket character (the pure parts, safe on the client, the server and
 * in tests). Docket draws its own characters (see components/rewards/
 * avatar-art.tsx): a head-and-shoulders figure with skin, eye color, hair
 * (with a color), an expression, an outfit (with a color), a hat, glasses,
 * one extra and a background. The basics are free; the rest are items
 * (kind "avatar", see AVATAR_ITEMS in catalog.ts), some earned by doing work
 * instead of bought. Stored in the rewards prefs JSON as `avatar` (no
 * schema change), with up to six saved looks in `looks`.
 */

export type AvatarPart = "hair" | "face" | "outfit" | "hat" | "glasses" | "acc" | "bg";
export type AvatarConfig = {
  skin: string;
  hairColor: string;
  hair: string;
  face: string;
  outfit: string;
  outfitColor: string;
  hat: string | null;
  acc: string | null;
  bg: string;
  glasses?: string | null;
  eyeColor?: string | null;
  /** Fine-tuning from the earlier art. Kept so old saves still parse; not drawn. */
  eyes?: string | null;
  brows?: string | null;
  mouth?: string | null;
};

/** Ten skin tones, light to deep. Older saves used the first eight values of
 * an earlier list; those stay valid (see SKIN_COMPAT). */
export const SKINS = ["#fde4d0", "#f6d0b1", "#edbb93", "#dea279", "#c98b5e", "#b0714a", "#935a38", "#77452b", "#5c3421", "#432519"] as const;
const SKIN_COMPAT = ["#ffe0c4", "#f2d3b1", "#ecad80", "#d08b5b", "#b06a3b", "#9e5622", "#763900", "#4f2b13"];
export const HAIR_COLORS = ["#0e0e0e", "#3b2416", "#562306", "#6a4e35", "#796a45", "#ac6511", "#cb6820", "#b9a05f", "#e5d7a3", "#ab2a18", "#afafaf", "#dba3be", "#85c2c6", "#3eac2c", "#592454"] as const;
export const EYE_COLORS = ["#3a2618", "#6b4423", "#4b6f93", "#3f7d5c", "#8a7a5a", "#5b4a82"] as const;
export const OUTFIT_COLORS = ["#5b7cf0", "#ef4444", "#22c55e", "#f59e0b", "#8b5cf6", "#ec4899", "#0ea5e9", "#334155", "#f1f5f9", "#14b8a6", "#a16207", "#1e3a8a"] as const;

/** Free for everyone. Anything not listed here is an item id. */
export const FREE: Record<AvatarPart, string[]> = {
  hair: ["short", "coils", "curlytop", "sideswoop", "waves", "long", "bob", "bun", "ponytail", "pigtails", "buzz", "bald"],
  face: ["smile", "grin", "calm", "wink", "surprised", "cool"],
  outfit: ["tee", "hoodie", "sweater"],
  hat: [],
  glasses: [],
  acc: [],
  bg: ["sky", "mint", "peach", "lilac"],
};

export const PART_LABEL: Record<AvatarPart, string> = { hair: "Hair", face: "Face", outfit: "Outfit", hat: "Hats", glasses: "Glasses", acc: "Extras", bg: "Background" };
export const FREE_LABEL: Record<string, string> = {
  short: "Short crop", coils: "Coils", curlytop: "Curly top", sideswoop: "Side swoop", waves: "Soft waves", long: "Long with bangs", bob: "Bob", bun: "Half-up bun", ponytail: "Ponytail", pigtails: "Low pigtails", buzz: "Buzz", bald: "Bald",
  smile: "Smile", grin: "Grin", calm: "Calm", wink: "Wink", surprised: "Wow", cool: "Cool",
  tee: "Tee", hoodie: "Hoodie", sweater: "Crewneck",
  sky: "Sky", mint: "Mint", peach: "Peach", lilac: "Lilac",
};

export const DEFAULT_AVATAR: AvatarConfig = { skin: SKINS[1], hairColor: HAIR_COLORS[3], hair: "short", face: "smile", outfit: "hoodie", outfitColor: OUTFIT_COLORS[0], hat: null, acc: null, bg: "sky", glasses: null, eyeColor: EYE_COLORS[0] };

/** Admin-made avatar backdrops (two colors each), filled in by shop-config. */
export const CUSTOM_BACKDROPS: Record<string, [string, string]> = {};

/** Item ids map to a drawing by dropping the "av-" prefix. */
export const artId = (id: string) => id.replace(/^av-/, "");

/** Pieces that were extras before glasses got their own slot. */
export const GLASSES_IDS = new Set(["av-acc-roundglasses", "av-acc-sunglasses", "av-acc-wayfarers", "av-acc-prescription", "av-acc-kurt", "av-acc-goggles", "av-acc-starshades", "av-acc-heartshades"]);

/** Hair from the earlier art that the new art retired, and the free style a
 * saved avatar switches to (the gems for it went back, see RETIRED_AVATAR). */
export const HAIR_FALLBACK: Record<string, string> = {
  "av-hair-frizzle": "curlytop", "av-hair-shortcurly": "curlytop", "av-hair-shortround": "short", "av-hair-bighair": "long", "av-hair-twists": "pigtails",
  "av-hair-shortlocs": "bun", "av-hair-sleek": "bob", "av-hair-shoulder": "bob", "av-hair-blunt": "bob", "av-hair-swoop": "sideswoop", "av-hair-choppy": "short",
  "av-hair-tousled": "short", "av-hair-flowerbangs": "long", "av-hair-sidebob": "bob", "av-hair-meadow": "long", "av-hair-fluffybob": "bob", "av-hair-swept": "short",
  "av-hair-twinbuns": "pigtails", "av-hair-sidepart": "short",
};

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

/** An older save, read the new way: glasses that were extras move to their
 * own slot, retired hair becomes its nearest free style, and the earlier
 * skin tones map onto the new ones. */
export function upgradeAvatar(raw: Partial<AvatarConfig> | null | undefined): AvatarConfig {
  const a = { ...DEFAULT_AVATAR, ...(raw ?? {}) };
  if (a.acc && GLASSES_IDS.has(a.acc) && !raw?.glasses) {
    a.glasses = a.acc;
    a.acc = null;
  }
  if (HAIR_FALLBACK[a.hair]) a.hair = HAIR_FALLBACK[a.hair];
  const old = SKIN_COMPAT.indexOf(a.skin);
  if (old >= 0) a.skin = SKINS[Math.min(SKINS.length - 1, Math.round((old * (SKINS.length - 1)) / (SKIN_COMPAT.length - 1)))];
  return a;
}

/** The avatar with anything they don't own swapped back to a free part. */
export function sanitizeAvatar(raw: Partial<AvatarConfig> | null | undefined, owns: Owned): AvatarConfig {
  const a = upgradeAvatar(raw);
  const ok = (part: AvatarPart, v: string | null | undefined) => v == null || FREE[part].includes(v) || owns(v);
  const pick = (v: unknown, list: readonly string[], fallback: string) => (typeof v === "string" && list.includes(v) ? v : fallback);
  return {
    skin: pick(a.skin, SKINS, DEFAULT_AVATAR.skin),
    hairColor: pick(a.hairColor, HAIR_COLORS, DEFAULT_AVATAR.hairColor),
    eyeColor: pick(a.eyeColor, EYE_COLORS, EYE_COLORS[0]),
    outfitColor: pick(a.outfitColor, OUTFIT_COLORS, DEFAULT_AVATAR.outfitColor),
    hair: ok("hair", a.hair) ? a.hair : DEFAULT_AVATAR.hair,
    face: ok("face", a.face) ? a.face : DEFAULT_AVATAR.face,
    outfit: ok("outfit", a.outfit) ? a.outfit : DEFAULT_AVATAR.outfit,
    hat: ok("hat", a.hat) ? a.hat : null,
    glasses: ok("glasses", a.glasses) ? (a.glasses ?? null) : null,
    acc: ok("acc", a.acc) ? a.acc : null,
    bg: ok("bg", a.bg) ? a.bg : DEFAULT_AVATAR.bg,
  };
}
/** Did they put on anything they don't own? (The server refuses it.) */
export function unownedParts(raw: Partial<AvatarConfig>, owns: Owned): string[] {
  const a = upgradeAvatar(raw);
  const out: string[] = [];
  for (const part of ["hair", "face", "outfit", "hat", "glasses", "acc", "bg"] as AvatarPart[]) {
    const v = a[part as keyof AvatarConfig] as string | null | undefined;
    if (v && !FREE[part].includes(v) && !owns(v)) out.push(v);
  }
  return out;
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
