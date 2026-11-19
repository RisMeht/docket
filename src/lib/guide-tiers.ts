/*
 * The three Docket Guide tiers. Safe to import on the client (no database).
 *
 * - Rising Guide: new, but off to a really strong start.
 * - Docket Guide: a regular who's been here week after week.
 * - OG Guide: the hardcore few. Only 3 seats, next to Rishaan.
 *
 * Accounts that were Guides before tiers existed have no tier stored and
 * count as "guide".
 */

export type GuideTier = "rising" | "guide" | "og";

export const GUIDE_TIERS: GuideTier[] = ["rising", "guide", "og"];
export const OG_SEATS = 3;

export type TierInfo = {
  name: string;
  short: string;
  /** One line on who it's for. */
  who: string;
  stipend: number;
  kudos: number;
  shout: boolean;
  vote: boolean;
};

export const TIERS: Record<GuideTier, TierInfo> = {
  rising: { name: "Rising Guide", short: "Rising", who: "New to Docket and off to a really strong start", stipend: 20, kudos: 1, shout: false, vote: false },
  guide: { name: "Docket Guide", short: "Guide", who: "A regular, here week after week", stipend: 40, kudos: 3, shout: true, vote: true },
  og: { name: "OG Guide", short: "OG", who: "One of the 3 most dedicated people on Docket", stipend: 80, kudos: 5, shout: true, vote: true },
};

export const tierRank = (t: GuideTier | null | undefined): number => (t ? GUIDE_TIERS.indexOf(t) + 1 : 0);

export function asTier(v: unknown): GuideTier {
  return v === "rising" || v === "og" ? v : "guide";
}

/** What each tier gets, written for the student. */
export function perksFor(t: GuideTier): string[] {
  const i = TIERS[t];
  const mark = t === "og" ? "A violet crown on your avatar and an OG tag" : t === "rising" ? "A sky blue spark on your avatar and a Rising tag" : "A gold star on your avatar and a Guide tag";
  return [
    mark,
    `${i.stipend} gems every week`,
    i.kudos === 1 ? "Kudos: give 1 classmate a boost each week" : `Kudos: give ${i.kudos} classmates a boost each week`,
    ...(i.shout ? ["A shout on your league's board"] : []),
    ...(i.vote ? ["A vote on what Docket builds next"] : []),
    t === "rising" ? "The Rising Guide title, free" : t === "og" ? "The whole Guide shelf, plus the OG title, Royal frame and Cosmic flame" : "The Guide shelf: exclusive items, free",
    "A direct line for ideas and bugs, read first",
  ];
}
