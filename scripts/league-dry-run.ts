/*
 * League dry run: replays the weekly rollover with the real rules, read-only.
 *
 *   DATABASE_URL="file:/path/to/copy.db" npx tsx scripts/league-dry-run.ts [lastWeek] [--synthetic N]
 *
 * Reads last week's RewardBoard rows (never writes), settles every student
 * the way placeInWeek does, places them into next week's groups with
 * chooseGroup, then plays one simulated League v2 week and settles that too.
 * Prints group sizes, zones and results, and fails loudly on a broken rule.
 * Point it at a COPY of the data (or a read-only role), never the live DB.
 */
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { LEAGUES, LEAGUE_V2_WEEK, leagueMoves, leagueZones } from "@/lib/rewards/engine";
import { chooseGroup, groupSizeFor, settleWeek, sortForGrouping } from "@/lib/rewards/league-rules";
import { readLeagueConfig } from "@/lib/rewards/league-config";

type Row = { userId: string; tier: number; grp: number; xp: number };
const args = process.argv.slice(2);
const lastWeek = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) ?? "2026-12-07";
const synthetic = Number(args[args.indexOf("--synthetic") + 1]) || 0;
const week = DateTime.fromISO(lastWeek).plus({ weeks: 1 }).toISODate()!;
const next = DateTime.fromISO(week).plus({ weeks: 1 }).toISODate()!;
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };

function groupsOf(rows: Row[]) {
  const g = new Map<string, Row[]>();
  for (const r of rows) g.set(`${r.tier}|${r.grp}`, [...(g.get(`${r.tier}|${r.grp}`) ?? []), r]);
  for (const v of g.values()) v.sort((a, b) => b.xp - a.xp);
  return g;
}

/** Settles `from` (week `w`) and places everyone into week `to`. */
function rollover(rows: Row[], w: string, to: string, ladder: number[]) {
  const groups = groupsOf(rows);
  const tally = { promoted: 0, stayed: 0, demoted: 0 };
  const settled = rows.map((r) => {
    const s = settleWeek({ tier: r.tier, xp: r.xp, week: w }, groups.get(`${r.tier}|${r.grp}`)!, r.userId, ladder);
    tally[s.last.result]++;
    if (s.last.result === "promoted") check(r.xp > 0, `${r.userId} promoted with 0 XP`);
    if (r.tier === ladder.at(-1)) check(s.tier === r.tier || s.last.result === "demoted", `top tier moved up: ${r.userId}`);
    if (r.tier === ladder[0]) check(s.last.result !== "demoted", `bottom tier dropped: ${r.userId}`);
    return { id: r.userId, tier: s.tier, lastXp: r.xp };
  });
  // Same order placeInWeek's batch uses: most active first.
  const order = sortForGrouping(settled, new Map(settled.map((s) => [s.id, s.lastXp])));
  const sizes = new Map<string, number>();
  const cap = groupSizeFor(to);
  const placed: Row[] = order.map((s) => ({ userId: s.id, tier: s.tier, grp: chooseGroup(sizes, s.tier, cap), xp: 0 }));
  for (const [k, n] of sizes) check(n <= cap, `group ${k} has ${n} > ${cap}`);
  return { tally, placed, sizes };
}

function show(label: string, w: string, rows: Row[], ladder: number[]) {
  console.log(`\n${label} (${w}, ${w >= LEAGUE_V2_WEEK ? "League v2" : "v1"})`);
  for (const [k, g] of [...groupsOf(rows)].sort()) {
    const [tier] = k.split("|").map(Number);
    const { up, down } = leagueMoves(g.length, tier, ladder, w);
    const zones = w >= LEAGUE_V2_WEEK ? leagueZones(g.map((r) => ({ userId: r.userId, xp: r.xp })), up, down) : null;
    const n = (z: string) => (zones ? [...zones.values()].filter((v) => v.zone === z).length : 0);
    console.log(`  ${LEAGUES[tier].name.padEnd(8)} group ${k.split("|")[1]}: ${String(g.length).padStart(3)} students, up ${up} down ${down}${zones ? ` (zones: ${n("up")} up, ${n("down")} down)` : ""}`);
    if (zones) check(n("up") >= Math.min(up, g.filter((r) => r.xp > 0).length) || up === 0 || g.some((r) => r.xp === 0), `${k}: fewer in up zone than slots`);
  }
}

async function main() {
  const config = await readLeagueConfig();
  const ladder = config.tiers;
  const rows: Row[] = (await prisma.$queryRawUnsafe<{ userId: string; tier: number | bigint; grp: number | bigint; xp: number | bigint }[]>(
    `SELECT "userId","tier","grp","xp" FROM "RewardBoard" WHERE "week" = ${(process.env.DATABASE_URL ?? "").startsWith("file:") ? "?" : "$1"}`,
    lastWeek
  ).catch(() => [])).map((r) => ({ userId: r.userId, tier: Number(r.tier), grp: Number(r.grp), xp: Number(r.xp) }));
  console.log(`ladder ${ladder.map((t) => LEAGUES[t].name).join(" > ")}; prizes ${config.prizes ? "on" : "off"}; ${rows.length} real rows for ${lastWeek}`);
  if (synthetic) {
    const sizes = new Map<string, number>();
    for (let i = 0; i < synthetic; i++) {
      const tier = ladder[Math.floor(rand() * ladder.length)];
      rows.push({ userId: `sim-${i}`, tier, grp: chooseGroup(sizes, tier, groupSizeFor(lastWeek)), xp: rand() < 0.2 ? 0 : Math.round(rand() * 400) });
    }
  }
  show("Last week", lastWeek, rows, ladder);
  const a = rollover(rows, lastWeek, week, ladder);
  console.log(`\nRollover into ${week}:`, a.tally);
  // A simulated week: some idle students, some ties.
  const played = a.placed.map((r) => ({ ...r, xp: rand() < 0.25 ? 0 : 10 * Math.round(rand() * 30) }));
  show("Simulated week", week, played, ladder);
  const b = rollover(played, week, next, ladder);
  console.log(`\nRollover into ${next}:`, b.tally);
  console.log(problems.length ? `\nPROBLEMS:\n- ${problems.join("\n- ")}` : "\nNo rule broken.");
  process.exitCode = problems.length ? 1 : 0;
}
main().finally(() => prisma.$disconnect());
