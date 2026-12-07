/*
 * The weekly style contest, on the server. One SiteFlag row per League group
 * per week (`style:<week>:<tier>:<grp>`, see style-contest.ts). Every write is
 * compare-and-set on the row's value, so two people voting at once can't
 * lose each other's votes and prizes are paid once.
 */
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { groupFor } from "@/lib/rewards/league";
import { grantGems, grantItem, readState } from "@/lib/rewards/server";
import { displayName } from "@/lib/rewards/league-rules";
import { shownAvatar, type AvatarConfig } from "@/lib/rewards/avatar";
import { STYLE, cleanVotes, contestKey, emptyContest, prizes, tally, themeFor, type Contest } from "@/lib/rewards/style-contest";

const parse = (v: string | null | undefined, week: string): Contest => {
  try {
    const c = JSON.parse(v ?? "") as Contest;
    return c && c.entries && c.votes ? c : emptyContest(week);
  } catch {
    return emptyContest(week);
  }
};

/** Read, change, write back only if nobody changed it meanwhile (3 tries). */
async function change(key: string, week: string, fn: (c: Contest) => Contest | string): Promise<Contest | string> {
  for (let i = 0; i < 3; i++) {
    const row = await prisma.siteFlag.findUnique({ where: { key } });
    const cur = parse(row?.value, week);
    const next = fn(cur);
    if (typeof next === "string") return next;
    const value = JSON.stringify(next);
    if (!row) {
      const made = await prisma.siteFlag.create({ data: { key, value } }).then(() => true).catch(() => false);
      if (made) return next;
      continue;
    }
    const n = await prisma.siteFlag.updateMany({ where: { key, value: row.value }, data: { value } });
    if (n.count) return next;
  }
  return "Busy right now. Try again";
}

export type StyleView = {
  open: boolean;
  week: string | null;
  theme: { name: string; hint: string };
  endsAt: string | null;
  entered: boolean;
  myVotes: string[];
  votesLeft: number;
  /** Entries, best first. Vote counts stay hidden until the week ends. */
  entries: { userId: string; name: string; avatar: AvatarConfig; you: boolean; voted: boolean }[];
  /** Last contest you were in: the podium and your place. */
  last: { theme: string; podium: { name: string; avatar: AvatarConfig; votes: number; place: number; you: boolean }[]; mine: { place: number | null; votes: number; gems: number } } | null;
  /** Prizes paid on this visit, for a celebration. */
  paidNow: { place: number; gems: number } | null;
};

async function settle(key: string, c: Contest) {
  // Pay the podium once, then tell them.
  if (c.paid) return;
  const done = await change(key, c.week, (cur) => (cur.paid ? "paid" : { ...cur, paid: true }));
  if (typeof done === "string") return;
  for (const p of prizes(c)) {
    await grantGems(p.userId, p.gems);
    if (p.place === 1) await grantItem(p.userId, STYLE.rosette);
    await prisma.adminNotification.create({ data: { userId: p.userId, batchId: `style:${key}:${p.userId}`, title: p.place === 1 ? "You won the style contest" : `${p.place === 2 ? "2nd" : "3rd"} place in the style contest`, body: p.place === 1 ? `${p.gems} gems and the Champion rosette for your avatar.` : `You got ${p.gems} gems.` } }).catch(() => {});
  }
}

export async function styleView(userId: string, tz: string): Promise<StyleView> {
  const monday = DateTime.now().setZone(tz).startOf("week").toISODate()!;
  const g = await groupFor(userId).catch(() => null);
  const open = !!g && g.week >= monday;
  const week = g?.week ?? null;
  const key = g ? contestKey(g.week, g.tier, g.grp) : null;
  const row = key ? await prisma.siteFlag.findUnique({ where: { key } }) : null;
  const c = parse(row?.value, week ?? monday);
  const mine = cleanVotes(c, userId, c.votes[userId] ?? []);

  // Your last finished contest (any week before this one you entered).
  const prev = await prisma.siteFlag.findMany({ where: { key: { startsWith: "style:", lt: key ?? `style:${monday}` }, value: { contains: `"${userId}"` } }, orderBy: { key: "desc" }, take: 1 }).catch(() => []);
  let last: StyleView["last"] = null;
  let paidNow: StyleView["paidNow"] = null;
  if (prev[0]) {
    const pc = parse(prev[0].value, prev[0].key.split(":")[1]);
    const unpaid = !pc.paid;
    if (unpaid) await settle(prev[0].key, pc);
    const ranked = tally(pc);
    const won = prizes(pc);
    const me = won.find((p) => p.userId === userId);
    if (unpaid && me) paidNow = { place: me.place, gems: me.gems };
    last = {
      theme: themeFor(pc.week).name,
      podium: won.map((p) => ({ name: pc.entries[p.userId].name, avatar: pc.entries[p.userId].avatar, votes: ranked.find((r) => r.userId === p.userId)!.votes, place: p.place, you: p.userId === userId })),
      mine: { place: me?.place ?? null, votes: ranked.find((r) => r.userId === userId)?.votes ?? 0, gems: me?.gems ?? 0 },
    };
  }

  return {
    open,
    week,
    theme: themeFor(week ?? monday),
    endsAt: week ? DateTime.fromISO(week, { zone: tz }).plus({ weeks: 1 }).toISO() : null,
    entered: !!c.entries[userId],
    myVotes: mine,
    votesLeft: STYLE.votes - mine.length,
    // Shuffle-free but fair: newest entries first so late entries get seen.
    entries: Object.entries(c.entries)
      .sort((a, b) => (a[1].at < b[1].at ? 1 : -1))
      .map(([id, e]) => ({ userId: id, name: e.name, avatar: e.avatar, you: id === userId, voted: mine.includes(id) })),
    last,
    paidNow,
  };
}

export async function styleAction(userId: string, tz: string, body: { type: "enter" } | { type: "leave" } | { type: "vote"; ids: string[] }): Promise<string | null> {
  const monday = DateTime.now().setZone(tz).startOf("week").toISODate()!;
  const g = await groupFor(userId).catch(() => null);
  if (!g || g.week < monday) return "Join this week's League to enter";
  const key = contestKey(g.week, g.tier, g.grp);
  if (body.type === "enter") {
    const st = await readState(userId);
    const avatar = shownAvatar(st?.prefs ? { ...st.prefs, avatarPic: true, mono: null } : null);
    if (!avatar) return "Make your avatar first";
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    const r = await change(key, g.week, (c) => ({ ...c, entries: { ...c.entries, [userId]: { name: displayName(u?.name ?? null), avatar, at: c.entries[userId]?.at ?? new Date().toISOString() } } }));
    return typeof r === "string" ? r : null;
  }
  if (body.type === "leave") {
    const r = await change(key, g.week, (c) => {
      const { [userId]: _gone, ...entries } = c.entries;
      void _gone;
      return { ...c, entries };
    });
    return typeof r === "string" ? r : null;
  }
  const r = await change(key, g.week, (c) => ({ ...c, votes: { ...c.votes, [userId]: cleanVotes(c, userId, body.ids) } }));
  return typeof r === "string" ? r : null;
}
