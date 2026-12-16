/*
 * Ranks the School step's results. Canvas's own school search doesn't know
 * which Canvas a district's students actually sign in to: "Providence" put
 * providence.instructure.com first, while Providence Public Schools students
 * use providencepsd.instructure.com (which Canvas's search doesn't list at
 * all). So results are ranked by, in order:
 *   1. a Canvas that Docket students have really connected (2 or more), whose
 *      address or known name matches what was typed;
 *   2. a known district whose name or address matches;
 *   3. a school whose name is exactly what was typed;
 *   4. a guessed <name>.instructure.com that exists;
 *   5. the rest of Canvas's search.
 * Pure (no fetch, no database) so it can be tested.
 */

export interface SchoolResult { name: string; domain: string; verified: boolean | null }

/** Canvas addresses whose district name isn't in Canvas's search. */
export const KNOWN_SCHOOLS: Record<string, string> = {
  "providencepsd.instructure.com": "Providence Public School District",
  "sequoia.instructure.com": "Sequoia Union High School District",
};

/** Fewer connects than this don't count (and say nothing about one person). */
export const MIN_CONNECTS = 2;

export const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
const slugOf = (host: string) => host.replace(/\.instructure\.com$/, "").split(".")[0];
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Does this school match the typed words? Address or name starts with them,
 * or the name has a word that does ("prov" → "Providence Day School"). */
export function matches(query: string, name: string, host: string): boolean {
  const q = norm(query);
  if (q.length < 2) return false;
  if (norm(slugOf(host)).startsWith(q) || norm(name).startsWith(q)) return true;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const nameWords = name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return words.length > 0 && words.every((w) => nameWords.some((n) => n.startsWith(w)));
}

export function rankSchools(input: {
  query: string;
  /** Canvas's public search (name + domain). */
  listed: { name: string; domain: string }[];
  /** Guessed <name>.instructure.com hosts that exist. */
  probed: string[];
  /** Canvas hosts Docket students connected, with how many. */
  connected: { host: string; count: number }[];
}): SchoolResult[] {
  const { query, listed, probed, connected } = input;
  const q = norm(query);
  const nameFor = (host: string) => KNOWN_SCHOOLS[host] ?? listed.find((r) => r.domain === host)?.name.trim() ?? title(slugOf(host));
  const scored = new Map<string, { name: string; score: number }>();
  const add = (domain: string, name: string, score: number) => {
    const cur = scored.get(domain);
    if (!cur) scored.set(domain, { name, score });
    else cur.score = Math.max(cur.score, score);
  };

  for (const r of listed) add(r.domain, r.name.trim(), norm(r.name) === q ? 300 : 100);
  // With an exact name match the guess is usually the same school under
  // another address, so it's left out (as before).
  if (!listed.some((r) => norm(r.name) === q)) for (const host of probed) add(host, nameFor(host), 200);
  for (const [host, name] of Object.entries(KNOWN_SCHOOLS)) if (matches(query, name, host)) add(host, name, 400);
  for (const { host, count } of connected) {
    if (count < MIN_CONNECTS) continue;
    const name = nameFor(host);
    if (!matches(query, name, host)) continue;
    // More students, higher; always above anything Canvas's search alone found.
    add(host, name, 500 + Math.min(count, 99));
  }

  // A known district's name wins over a search result's for the same address.
  return [...scored.entries()]
    .map(([domain, v], i) => ({ domain, name: KNOWN_SCHOOLS[domain] ?? v.name, score: v.score, i }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ name, domain }) => ({ name, domain, verified: true }));
}
