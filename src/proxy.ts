import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE } from "@/lib/auth";

const PUBLIC_PATHS = new Set(["/", "/login", "/signup"]);

const CANONICAL_HOST = "docketplanner.me";

const TEST_HOST = "test.docketplanner.me";

/** The test site: test.docketplanner.me, or any preview (non-production)
 * deployment — Vercel tells us which environment we're running in. */
function isTestHost(host: string): boolean {
  return host === TEST_HOST || (process.env.VERCEL_ENV !== undefined && process.env.VERCEL_ENV !== "production");
}

function isLocalHost(host: string): boolean {
  return host.startsWith("localhost:") || host.startsWith("127.0.0.1:") || host === "localhost";
}

async function hasValidSession(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  const secret = process.env.SESSION_SECRET;
  if (!secret) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(secret));
    return true;
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Canonicalize the production domain: docketplanner.me is the one true
  // host for the live site — docket-self.vercel.app, www.docketplanner.me
  // and production deployment URLs redirect here. The test site (the
  // `staging` branch: test.docketplanner.me and its preview URLs) and local
  // dev are left alone, so changes can be tried before they go live.
  const host = request.headers.get("host") ?? "";
  const testSite = isTestHost(host);
  if (host && host !== CANONICAL_HOST && !isLocalHost(host) && !testSite) {
    return NextResponse.redirect(new URL(`https://${CANONICAL_HOST}${pathname}${search}`, request.url), 308);
  }
  // Keep the test site out of search results.
  const pass = () => {
    const res = NextResponse.next();
    if (testSite) res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  };

  const authed = await hasValidSession(request);

  if (PUBLIC_PATHS.has(pathname)) {
    if (authed && (pathname === "/login" || pathname === "/signup")) {
      return NextResponse.redirect(new URL("/today", request.url));
    }
    return pass();
  }

  if (!authed) {
    const url = new URL("/login", request.url);
    if (pathname !== "/today") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return pass();
}

export const config = {
  // Metadata file conventions (icon.svg, apple-icon, opengraph-image, etc.)
  // must stay reachable for logged-out visitors too — a favicon request
  // getting redirected to /login is a bug, not an auth boundary. Same for
  // the PWA manifest and its icons: the browser (and iOS's "Add to Home
  // Screen") fetches those before the user is necessarily logged in.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|apple-icon|opengraph-image|twitter-image|sitemap.xml|robots.txt|manifest.webmanifest|sw.js|pwa-icon-).*)",
  ],
};
