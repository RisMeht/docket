/*
 * The weekly style contest (pure: shared by the server, the page and the
 * tests). Each League group gets a theme for the week. Members enter their
 * avatar and give up to 3 votes to other entries. When the week ends the
 * top 3 win gems, and the winner gets the champion rosette.
 */
import type { AvatarConfig } from "@/lib/rewards/avatar";

export const STYLE = { votes: 3, prizes: [150, 100, 60], rosette: "av-acc-rosette" } as const;

export const THEMES: { name: string; hint: string }[] = [
  { name: "Space week", hint: "Out of this world. Think stars, suits and galaxies." },
  { name: "Cozy week", hint: "Sweaters, scarves and warm colors." },
  { name: "Science fair", hint: "Lab coats, goggles and big ideas." },
  { name: "Game day", hint: "Jerseys, caps and team colors." },
  { name: "Wizard week", hint: "Pointy hats, stars and a little magic." },
  { name: "Art studio", hint: "Paint, berets and bold colors." },
  { name: "Matching colors", hint: "Hair, outfit and background that go together." },
  { name: "Dress to impress", hint: "Your sharpest look." },
  { name: "Snow day", hint: "Winter vibes: hats, scarves and snow." },
  { name: "Bookworm", hint: "Glasses, cardigans and a pencil behind the ear." },
];
const hash = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
};
export const themeFor = (week: string) => THEMES[hash(`style:${week}`) % THEMES.length];

export type Contest = {
  week: string;
  entries: Record<string, { name: string; avatar: AvatarConfig; at: string }>;
  /** Voter id to the entries they voted for. */
  votes: Record<string, string[]>;
  paid?: boolean;
};
export const emptyContest = (week: string): Contest => ({ week, entries: {}, votes: {} });
export const contestKey = (week: string, tier: number, grp: number) => `style:${week}:${tier}:${grp}`;

/** Entries ranked by votes (an earlier entry wins a tie). */
export function tally(c: Contest): { userId: string; name: string; avatar: AvatarConfig; votes: number; at: string }[] {
  const n: Record<string, number> = {};
  for (const [voter, ids] of Object.entries(c.votes)) for (const id of new Set(ids)) if (id !== voter && c.entries[id]) n[id] = (n[id] ?? 0) + 1;
  return Object.entries(c.entries)
    .map(([userId, e]) => ({ userId, name: e.name, avatar: e.avatar, votes: n[userId] ?? 0, at: e.at }))
    .sort((x, y) => y.votes - x.votes || (x.at < y.at ? -1 : 1));
}

/** Your votes, cleaned: only other people's entries, no repeats, at most 3. */
export function cleanVotes(c: Contest, voter: string, ids: string[]): string[] {
  return [...new Set(ids)].filter((id) => id !== voter && !!c.entries[id]).slice(0, STYLE.votes);
}

/** Who wins what. Only entries with at least one vote place, and a place
 * needs at least two entries in the contest. */
export function prizes(c: Contest): { userId: string; place: number; gems: number }[] {
  const ranked = tally(c);
  if (ranked.length < 2) return [];
  return ranked.slice(0, STYLE.prizes.length).filter((e) => e.votes > 0).map((e, i) => ({ userId: e.userId, place: i + 1, gems: STYLE.prizes[i] }));
}
