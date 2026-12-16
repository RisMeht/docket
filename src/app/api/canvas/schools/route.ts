import { NextRequest, NextResponse } from "next/server";
import { canvasHost } from "@/lib/canvas/host";
import { prisma } from "@/lib/prisma";
import { MIN_CONNECTS, rankSchools } from "@/lib/canvas/school-rank";

/*
 * School finder for the Canvas connect flow. Public (it's used before
 * sign-in) and only ever talks to Instructure: Canvas's own public school
 * search, plus a check that a <name>.instructure.com site exists. It never
 * fetches arbitrary hosts, so it can't be used to probe other servers.
 */

const HOST_RE = /^[a-z0-9-]{2,63}\.instructure\.com$/;

async function instructureHostExists(host: string): Promise<boolean> {
  if (!HOST_RE.test(host)) return false;
  try {
    const res = await fetch(`https://${host}/api/v1/users/self`, { redirect: "manual", signal: AbortSignal.timeout(6000) });
    // A real Canvas answers "sign in required"; an unknown subdomain 404s.
    return res.status === 401 || res.status === 403 || (res.status >= 300 && res.status < 400);
  } catch {
    return false;
  }
}

/** Canvas hosts Docket students have connected (2 or more each), cached for
 * ten minutes per server. Only school addresses, never who. */
let connectedCache: { at: number; rows: { host: string; count: number }[] } | null = null;
async function connectedHosts(): Promise<{ host: string; count: number }[]> {
  if (connectedCache && Date.now() - connectedCache.at < 10 * 60_000) return connectedCache.rows;
  try {
    const groups = await prisma.canvasConnection.groupBy({
      by: ["baseUrl"],
      where: { lastSyncedAt: { not: null } },
      _count: { _all: true },
    });
    const counts = new Map<string, number>();
    for (const g of groups) {
      const host = canvasHost(g.baseUrl);
      if (host) counts.set(host, (counts.get(host) ?? 0) + g._count._all);
    }
    const rows = [...counts].filter(([, n]) => n >= MIN_CONNECTS).map(([host, count]) => ({ host, count }));
    connectedCache = { at: Date.now(), rows };
    return rows;
  } catch {
    return connectedCache?.rows ?? [];
  }
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  if (q.length < 2 || q.length > 200) return NextResponse.json({ results: [] });

  // Anything that already looks like a Canvas address: verify just that.
  const pasted = canvasHost(q);
  if (pasted) {
    const ok = pasted.endsWith(".instructure.com") ? await instructureHostExists(pasted) : null;
    return NextResponse.json({ results: [{ name: pasted, domain: pasted, verified: ok }] });
  }

  if (q.includes(".") || /[:/@]/.test(q)) return NextResponse.json({ results: [] });

  const slug = q.replace(/[^a-z0-9]/g, "");
  const guesses = [...new Set([slug, `${slug}school`, slug.replace(/school$/, "")])].filter((g) => g.length >= 2).map((g) => `${g}.instructure.com`);

  const [search, ...probes] = await Promise.all([
    fetch(`https://canvas.instructure.com/api/v1/accounts/search?name=${encodeURIComponent(q)}&per_page=8`, { signal: AbortSignal.timeout(6000) })
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => []),
    ...guesses.map(async (host) => ((await instructureHostExists(host)) ? host : null)),
  ]);

  const listed = ((search as { name: string; domain: string }[]) ?? []).filter((r) => r?.domain && canvasHost(r.domain)).map((r) => ({ name: r.name, domain: canvasHost(r.domain) }));
  const results = rankSchools({ query: q, listed, probed: probes.filter((h): h is string => !!h), connected: await connectedHosts() });
  return NextResponse.json(
    { results: results.slice(0, 8) },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}
