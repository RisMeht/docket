import { DateTime } from "luxon";

/**
 * Pure layout rules for the Calendar's hour grid, month cells and the
 * merge of calendar events with Canvas assignments. Kept free of React so
 * the rules can be tested.
 */

export interface Span {
  /** Any comparable number: millis, minutes or hours. */
  start: number;
  end: number;
}

export interface Placed {
  /** Index into the list that was passed in. */
  index: number;
  /** Column the item starts in, and how many columns it spans. */
  col: number;
  span: number;
  /** Columns in its overlap group. left = col / cols, width = span / cols. */
  cols: number;
  /** Starts clearly later than everything it overlaps in the columns to its
   * left, so it can sit on top of them, inset (Google style), instead of
   * taking a narrow strip. */
  later: boolean;
  /** Among the items that aren't inset: which share of the width this one
   * takes, and how many shares there are. */
  share: number;
  shares: number;
}

/**
 * Lay overlapping items side by side, the way Google and Apple Calendar do:
 * items that overlap share columns, and each item then stretches right over
 * any columns that are free for its whole time, so a short clash doesn't
 * leave every later event squeezed into a narrow strip.
 */
export function packColumns(items: Span[], minGap = 0.25): Placed[] {
  const order = items
    .map((s, index) => ({ ...s, end: Math.max(s.end, s.start), index }))
    .sort((a, b) => a.start - b.start || b.end - a.end || a.index - b.index);
  const out: Placed[] = [];
  let group: { s: (typeof order)[number]; col: number }[] = [];
  let groupEnd = -Infinity;
  const flush = () => {
    if (!group.length) return;
    const cols = Math.max(...group.map((g) => g.col)) + 1;
    const isLater = (g: (typeof group)[number]) => {
      const left = group.filter((o) => o.col < g.col && o.s.start < g.s.end && g.s.start < o.s.end);
      return left.length > 0 && left.every((o) => g.s.start - o.s.start >= minGap);
    };
    const flat = [...new Set(group.filter((g) => !isLater(g)).map((g) => g.col))].sort((a, b) => a - b);
    for (const g of group) {
      // Stretch right while the next column is free for this item's time.
      let span = 1;
      for (let c = g.col + 1; c < cols; c++) {
        const blocked = group.some((o) => o.col === c && o.s.start < g.s.end && g.s.start < o.s.end);
        if (blocked) break;
        span++;
      }
      const later = isLater(g);
      out.push({ index: g.s.index, col: g.col, span, cols, later, share: Math.max(0, flat.indexOf(g.col)), shares: Math.max(1, flat.length) });
    }
    group = [];
  };
  for (const s of order) {
    if (group.length && s.start >= groupEnd) {
      flush();
      groupEnd = -Infinity;
    }
    const ends: number[] = [];
    for (const g of group) ends[g.col] = Math.max(ends[g.col] ?? -Infinity, g.s.end);
    let col = 0;
    while (ends[col] !== undefined && ends[col] > s.start) col++;
    group.push({ s, col });
    groupEnd = Math.max(groupEnd, s.end);
  }
  flush();
  return out.sort((a, b) => a.index - b.index);
}

/**
 * Left edge and width (fractions of the day column) for a placed item. In
 * a narrow column, an item that starts later than what it overlaps is
 * inset on top of it so its title stays readable; items that start
 * together share the width.
 */
export function blockBox(p: Placed, narrow: boolean): { left: number; width: number } {
  if (narrow && p.later) {
    const left = Math.min(p.col * 0.2, 0.5);
    return { left, width: 1 - left };
  }
  // In a narrow column, items that start together split the width between
  // themselves only; later ones sit on top instead of taking a share.
  if (narrow) return { left: p.share / p.shares, width: 1 / p.shares };
  return { left: p.col / p.cols, width: p.span / p.cols };
}

/**
 * Which hours the grid shows. School days live between 7 AM and 9 PM, so
 * those are always shown; earlier or later hours only appear when something
 * is on them. Hours are 0 to 24.
 */
export function hourWindow(spans: Span[], from = 7, to = 21): { from: number; to: number } {
  let lo = from;
  let hi = to;
  for (const s of spans) {
    lo = Math.min(lo, Math.floor(s.start));
    hi = Math.max(hi, Math.ceil(s.end));
  }
  return { from: Math.max(0, lo), to: Math.min(24, Math.max(hi, lo + 1)) };
}

/** Pixels per hour so the working part of the day fits the space, within limits. */
export function hourHeight(available: number, hours: number, min = 48, max = 72): number {
  if (!available || available <= 0) return 56;
  return Math.round(Math.max(min, Math.min(max, available / Math.max(1, Math.min(hours, 12)))));
}

/**
 * A timed event split into one piece per day it covers, so an evening that
 * runs past midnight shows on both days instead of being cut off at 12.
 * At most 14 pieces.
 */
export function splitByDay(start: DateTime, end: DateTime): { day: string; start: DateTime; end: DateTime }[] {
  if (end <= start) return [{ day: start.toISODate()!, start, end }];
  const out: { day: string; start: DateTime; end: DateTime }[] = [];
  let cur = start;
  while (cur < end && out.length < 14) {
    const next = cur.startOf("day").plus({ days: 1 });
    const pieceEnd = end < next ? end : next;
    // A piece that ends exactly at midnight belongs to the day before.
    out.push({ day: cur.toISODate()!, start: cur, end: pieceEnd });
    cur = pieceEnd;
  }
  return out;
}

/**
 * A title reduced for matching: lower case, no "[COURSE 101]" or
 * "(Due)" tags, no punctuation. Canvas calendar feeds add the class code in
 * brackets to every assignment.
 */
export function matchKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\((due|assignment|quiz)\)/g, " ")
    .replace(/^(due|assignment|quiz)\s*:\s*/, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Whether a calendar event is really an assignment Docket already shows,
 * which happens when a student links their Canvas calendar feed: every
 * assignment would then show twice. Same day and the same title.
 */
export function isAssignmentCopy(eventTitle: string, eventDay: string, dueKeys: Set<string>): boolean {
  const key = matchKey(eventTitle);
  return key.length > 2 && dueKeys.has(`${eventDay}|${key}`);
}

/** How many single-line rows fit in a month cell, keeping a row for "+N more". */
export function monthCapacity(cellHeight: number, count: number, header = 30, row = 18): number {
  const rows = Math.max(1, Math.floor((cellHeight - header) / row));
  if (count <= rows) return count;
  return Math.max(1, rows - 1);
}

/** Lines of title that fit in an event block of this height. */
export function titleLines(height: number, line = 14): number {
  return Math.max(1, Math.floor((height - 4) / line));
}
