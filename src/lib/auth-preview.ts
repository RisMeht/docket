/*
 * The Today preview on onboarding's Welcome step: a greeting for the time of
 * day, today's date, three sample assignments due from today, and an avatar
 * seeded by the name being typed. Pure, so it's easy to test.
 */
import { DEFAULT_AVATAR, FREE, HAIR_COLORS, SKINS, shuffleAvatar, type AvatarConfig } from "@/lib/rewards/avatar";

export function greetingFor(hour: number): string {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

/** "Rishaan" from "  rishaan mehta ". Capped so a pasted essay can't break the panel. */
export function firstName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  if (!first) return "";
  return (first[0].toLocaleUpperCase() + first.slice(1)).slice(0, 24);
}

/** "Due tonight", "Due tomorrow", then the weekday ("Due Thursday"). */
export function dueLabel(daysFromToday: number, now: Date): string {
  if (daysFromToday <= 0) return "Due tonight";
  if (daysFromToday === 1) return "Due tomorrow";
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysFromToday);
  return `Due ${d.toLocaleDateString("en-US", { weekday: "long" })}`;
}

/** "Sunday, December 6". */
export function todayLabel(now: Date): string {
  return now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

export const SAMPLE_WORK = [
  { title: "Read chapter 6", course: "AP Biology", color: "#2fa38f", days: 0 },
  { title: "Outline the Reconstruction essay", course: "US History", color: "#e78276", days: 1 },
  { title: "Lab 3 write-up", course: "Chemistry", color: "#3f8fd8", days: 3 },
] as const;

/** Small fast PRNG (mulberry32) from a string, so a name always gets the same look. */
function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Hair and faces a new student would plausibly pick; head coverings and
// gray hair are left for people to choose themselves.
const PREVIEW_HEADS = FREE.head.filter((h) => !/^(gray|hijab|turban|bear)/.test(h));
const PREVIEW_FACES = ["smile", "smileBig", "calm", "cute", "cheeky"];
const NATURAL_HAIR = HAIR_COLORS.slice(0, 8);

/** A Docket avatar picked from the free pieces, the same every time for a seed. */
export function seededAvatar(seed: string): AvatarConfig {
  const rand = seededRandom(seed.toLowerCase());
  const pick = <T,>(l: readonly T[]) => l[Math.floor(rand() * l.length)];
  const base: AvatarConfig = { ...DEFAULT_AVATAR, skin: pick(SKINS), hair: pick(NATURAL_HAIR), beard: null };
  return shuffleAvatar(base, { ...FREE, head: PREVIEW_HEADS, face: PREVIEW_FACES }, rand);
}
