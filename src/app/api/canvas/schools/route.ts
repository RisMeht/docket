import { NextRequest, NextResponse } from "next/server";
import { canvasHost } from "@/lib/canvas/host";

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

  // Best first: a school whose name is exactly what was typed ("UCLA"), then
  // a guessed <name>.instructure.com that exists (often the main campus),
  // then the rest of Canvas's search (programs, other campuses).
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
  const listed = ((search as { name: string; domain: string }[]) ?? []).filter((r) => r?.domain && canvasHost(r.domain));
  const exact = listed.filter((r) => norm(r.name) === slug);
  const results: { name: string; domain: string; verified: boolean | null }[] = [];
  const push = (name: string, domain: string) => {
    if (!results.some((x) => x.domain === domain)) results.push({ name, domain, verified: true });
  };
  for (const r of exact) push(r.name.trim(), r.domain);
  // The guess is the same Canvas as an exact match under another address.
  const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (!exact.length) for (const host of probes) if (host) push(title(host.replace(".instructure.com", "")), host);
  for (const r of listed) push(r.name.trim(), r.domain);
  return NextResponse.json(
    { results: results.slice(0, 8) },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}
