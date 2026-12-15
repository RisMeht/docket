/*
 * The scanner's memory budget (pure, tested). Phones kill a page that holds
 * too many full-size pictures (iOS gives a tab a few hundred MB and counts
 * every canvas), so each page is kept as one JPEG at most PAGE_SIDE on its
 * long side and the size steps down when there's less room: many pages, a
 * small-memory phone, or a worker that already ran out once.
 */
export const PAGE_SIDE = 2500;
export const MIN_SIDE = 1400;
export const SOURCE_QUALITY = 0.9;
export const PAGE_QUALITY = 0.82;
/** The live camera's stream: fixed for the whole scan, never re-asked. */
export const STREAM = { width: 1920, height: 1440 } as const;

export function pageSide({ pages = 0, deviceMemory, crashes = 0 }: { pages?: number; deviceMemory?: number | null; crashes?: number }): number {
  let side = PAGE_SIDE;
  if (deviceMemory && deviceMemory <= 2) side = 2000;
  if (pages >= 25) side = Math.min(side, 1600);
  else if (pages >= 15) side = Math.min(side, 2000);
  side = Math.round(side * Math.pow(0.8, Math.max(0, crashes)));
  return Math.max(MIN_SIDE, side);
}

/** The scale that brings a w×h picture inside `side` (never up). */
export const fitScale = (w: number, h: number, side: number) => Math.min(1, side / Math.max(1, w, h));
