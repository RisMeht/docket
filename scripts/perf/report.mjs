/**
 * Before/after tables for docs/PERF_REPORT.md, from the harness summaries.
 *
 *   node scripts/perf/report.mjs --before before --after after
 *
 * Rewrites the block between <!-- perf:tables --> and <!-- /perf:tables -->
 * in docs/PERF_REPORT.md (or prints it if the markers aren't there), and
 * writes the frame-by-frame jump list for each label to
 * perf-artifacts/<label>/jumps.md.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe } from "./jumps.mjs";

const OUT = process.env.PERF_OUT ?? "perf-artifacts";
const args = Object.fromEntries(process.argv.slice(2).join(" ").split("--").filter(Boolean).map((a) => { const [k, ...v] = a.trim().split(" "); return [k, v.join(" ") || true]; }));
const BEFORE = args.before ?? "before";
const AFTER = args.after ?? null;
const REPORT = args.report ?? "docs/PERF_REPORT.md";

const load = (label) => {
  const p = join(OUT, label, "summary.json");
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
};
const before = load(BEFORE);
const after = AFTER ? load(AFTER) : null;
if (!before) throw new Error(`no ${BEFORE} summary`);

const r0 = (n) => (n == null || Number.isNaN(n) ? "–" : String(Math.round(n)));
const cls = (n) => (n == null ? "–" : n.toFixed(3));
const kb = (n) => (n == null ? "–" : `${Math.round(n / 1024)}`);
const pair = (b, a, f = r0) => (after ? `${f(b)} → ${f(a)}` : f(b));
const longest = (m) => m?.trace?.longestTaskMs ?? (m?.longtasks?.length ? Math.max(...m.longtasks.map((t) => t.d)) : 0);
const jumpCount = (v) => v?.jumps?.total ?? null;

const PROFILE_TITLE = { desktop: "Desktop 1440×900", phone: "Phone 390×844", "phone-slow": "Phone 390×844, 4× CPU + Fast 4G" };

function loadsTable(profile) {
  const b = before[profile]?.loads ?? {};
  const a = after?.[profile]?.loads ?? {};
  const routes = [...new Set([...Object.keys(b), ...Object.keys(a)])];
  if (!routes.length) return "";
  const rows = [
    `### ${PROFILE_TITLE[profile] ?? profile}: page loads (cold / fresh context)`,
    "",
    "| Route | TTFB ms | FCP ms | LCP ms | CLS | Longest task ms | JS KB (wire) | Client API calls | Jumps in first 3s (cold / reload) |",
    "|---|---|---|---|---|---|---|---|---|",
  ];
  for (const r of routes) {
    const bc = b[r]?.metrics?.cold, ac = a[r]?.metrics?.cold;
    const bj = `${jumpCount(b[r]?.visual?.cold) ?? "–"}/${jumpCount(b[r]?.visual?.reload) ?? "–"}`;
    const aj = `${jumpCount(a[r]?.visual?.cold) ?? "–"}/${jumpCount(a[r]?.visual?.reload) ?? "–"}`;
    rows.push(`| \`${r}\` | ${pair(bc?.ttfb, ac?.ttfb)} | ${pair(bc?.fcp, ac?.fcp)} | ${pair(bc?.lcp, ac?.lcp)} | ${pair(bc?.cls, ac?.cls, cls)} | ${pair(longest(bc), longest(ac))} | ${pair(bc?.jsBytes, ac?.jsBytes, kb)} | ${pair(bc?.apiCount, ac?.apiCount)} | ${after ? `${bj} → ${aj}` : bj} |`);
  }
  return rows.join("\n");
}

function flowsTable(profile) {
  const steps = (s) => (Array.isArray(s?.[profile]?.flows?.steps) ? s[profile].flows.steps : []);
  const b = new Map(steps(before).map((x) => [x.name, x]));
  const a = new Map(steps(after).map((x) => [x.name, x]));
  const names = [...new Set([...b.keys(), ...a.keys()])];
  if (!names.length) return "";
  const rows = [
    `### ${PROFILE_TITLE[profile] ?? profile}: interactions (warm session)`,
    "",
    "| Step | INP ms | CLS | Longest task ms | Dropped frames % | Note |",
    "|---|---|---|---|---|---|",
  ];
  for (const n of names) {
    const x = b.get(n), y = a.get(n);
    const note = [x?.error && `before: ${x.error.slice(0, 60)}`, y?.error && `after: ${y.error.slice(0, 60)}`].filter(Boolean).join("; ");
    rows.push(`| ${n} | ${pair(x?.inp, y?.inp)} | ${pair(x?.cls, y?.cls, cls)} | ${pair(x?.trace?.longestTaskMs, y?.trace?.longestTaskMs)} | ${pair(x?.trace?.droppedPct, y?.trace?.droppedPct)} | ${note} |`);
  }
  return rows.join("\n");
}

function jumpList(label) {
  const lines = [`# Frame-by-frame jump list: ${label}`, "", "Every element (outermost landmark boxes, depth ≤ 5) that appears late, moves, resizes, fades or blanks in the first 3 s, from the per-frame sampler. Times are ms from navigation start.", ""];
  for (const profile of ["desktop", "phone", "phone-slow"]) {
    const dir = join(OUT, label, profile, "loads");
    const s = load(label)?.[profile]?.loads ?? {};
    for (const r of Object.keys(s)) {
      const slug = r.replace(/^\//, "").replace(/[/?=:&]+/g, "_") || "root";
      for (const kind of ["cold", "reload"]) {
        const p = join(dir, slug, "visual", kind, "jumps.json");
        if (!existsSync(p)) continue;
        const j = JSON.parse(readFileSync(p, "utf8"));
        const ev = j.events ?? [];
        lines.push(`## ${profile} ${r} (${kind}): ${ev.length} events${j.themeSwaps?.length ? `, ${j.themeSwaps.length} theme swaps` : ""}`);
        for (const e of ev) lines.push(`- ${describe(e)}`);
        if (!ev.length) lines.push("- (none)");
        lines.push("");
      }
    }
  }
  writeFileSync(join(OUT, label, "jumps.md"), lines.join("\n"));
  return join(OUT, label, "jumps.md");
}

const blocks = [];
for (const p of ["desktop", "phone", "phone-slow"]) {
  const t = loadsTable(p);
  if (t) blocks.push(t);
}
for (const p of ["desktop", "phone", "phone-slow"]) {
  const t = flowsTable(p);
  if (t) blocks.push(t);
}
const tables = `<!-- perf:tables -->\n${after ? `Before → after (\`${BEFORE}\` → \`${AFTER}\`).` : `Before (\`${BEFORE}\`).`} Generated by \`node scripts/perf/report.mjs\`.\n\n${blocks.join("\n\n")}\n<!-- /perf:tables -->`;

console.log("jump lists:", jumpList(BEFORE), after ? jumpList(AFTER) : "");
if (existsSync(REPORT) && readFileSync(REPORT, "utf8").includes("<!-- perf:tables -->")) {
  const md = readFileSync(REPORT, "utf8").replace(/<!-- perf:tables -->[\s\S]*<!-- \/perf:tables -->/, tables);
  writeFileSync(REPORT, md);
  console.log(`updated ${REPORT}`);
} else {
  console.log(tables);
}
