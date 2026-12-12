import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify, SignJWT, type JWTPayload } from "jose";
import { SESSION_COOKIE } from "@/lib/auth";

const PUBLIC_PATHS = new Set(["/", "/login", "/signup", "/forgot-password", "/reset-password", "/offline", "/privacy", "/terms", "/canvas-connect", "/connect-docket.js", "/canvas-planner", "/canvas-google-calendar", "/canvas-themes", "/canvas-grade-calculator", "/canvas-reminders", "/mystudylife-alternative", "/canvas-to-do-list", "/canvas-calendar", "/canvas-student-app-alternative", "/homework-planner", "/canvas-alternative", "/student-planner-for-canvas", "/assignment-tracker", "/canvas-due-dates", "/resources", "/creators", "/faq", "/chrome-extension"]);

const CANONICAL_HOST = "docketplanner.me";

const TEST_HOST = "test.docketplanner.me";

/** The test site: test.docketplanner.me, or any preview (non-production)
 * deployment — Vercel tells us which environment we're running in. */
function isTestHost(host: string): boolean {
  if (host === TEST_HOST) return true;
  // The staging branch's own address, by name — doesn't depend on Vercel
  // exposing VERCEL_ENV to the proxy.
  if (host.startsWith("docket-git-staging-") && host.endsWith(".vercel.app")) return true;
  return process.env.VERCEL_ENV !== undefined && process.env.VERCEL_ENV !== "production";
}

function isLocalHost(host: string): boolean {
  return host.startsWith("localhost:") || host.startsWith("127.0.0.1:") || host === "localhost";
}

async function validSession(request: NextRequest): Promise<JWTPayload | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const secret = process.env.SESSION_SECRET;
  if (!secret) return null;
  try {
    return (await jwtVerify(token, new TextEncoder().encode(secret))).payload;
  } catch {
    return null;
  }
}

// Sessions last 30 days from the last time you used Docket, not from the
// day you logged in: a session more than a day old is re-issued (same
// account, sign-in method and password fingerprint) as you open pages.
// Without this, everyone was signed out mid-use once a month.
const SESSION_SECONDS = 60 * 60 * 24 * 30;
const RENEW_AFTER_SECONDS = 60 * 60 * 24;

async function renewSession(res: NextResponse, payload: JWTPayload): Promise<NextResponse> {
  const secret = process.env.SESSION_SECRET;
  if (!secret || typeof payload.sub !== "string" || !payload.iat || Date.now() / 1000 - payload.iat < RENEW_AFTER_SECONDS) return res;
  const { sub, method, via, pv } = payload as JWTPayload & { method?: string; via?: string; pv?: string };
  const token = await new SignJWT({ sub, method, ...(via ? { via } : {}), ...(pv ? { pv } : {}) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(new TextEncoder().encode(secret));
  res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_SECONDS });
  return res;
}

/** What someone viewing a shared workspace may change: their tasks, notes
 * and lists, plus housekeeping. Everything else (Canvas submissions,
 * comments, settings, the assistant's actions) is read-only for them.
 * Workspace routes check sharing themselves. */
const SHARED_VIEWER_WRITABLE = [
  "/api/tasks",
  "/api/notes",
  "/api/lists",
  "/api/workspaces",
  "/api/auth/logout",
  "/api/activity",
  "/api/analytics",
  "/api/push",
  "/api/bug-reports",
  "/api/client-error",
  // Several reads in one request (only GET handlers run there).
  "/api/batch",
  // Pulling fresh data from Canvas only reads from it.
  "/api/canvas/sync",
  "/api/canvas/sync-light",
];

async function sharedViewerBlocked(request: NextRequest): Promise<boolean> {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") return false;
  const { pathname } = request.nextUrl;
  if (SHARED_VIEWER_WRITABLE.some((p) => pathname === p || pathname.startsWith(p + "/"))) return false;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const secret = process.env.SESSION_SECRET;
  if (!token || !secret) return false;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    return typeof payload.via === "string";
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // The clean domain email links go through (EMAIL_LINK_HOST): send people
  // on to the real Docket, keeping the path. 308 keeps POSTs as POSTs.
  const linkHost = process.env.EMAIL_LINK_HOST?.trim();
  if (linkHost && request.headers.get("host") === linkHost) {
    const target = process.env.VERCEL_ENV === "production" ? CANONICAL_HOST : TEST_HOST;
    return NextResponse.redirect(`https://${target}${pathname}${search}`, 308);
  }

  // API routes do their own auth; the proxy only enforces that shared
  // workspaces stay read-only.
  if (pathname.startsWith("/api/")) {
    // Cross-site writes: a page on another website can't make a signed-in
    // student's browser change things here. (Browser extensions, mail
    // providers and server-to-server calls don't send a web Origin.)
    // The one exception: the Connect Docket bookmark posts a key here from
    // the school's Canvas, and that route checks Origin itself.
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && pathname !== "/api/canvas/bookmark") {
      const origin = request.headers.get("origin");
      if (origin && /^https?:/.test(origin)) {
        const host = request.headers.get("host") ?? "";
        let originHost = "";
        try {
          originHost = new URL(origin).host;
        } catch {}
        if (originHost !== host) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
      }
    }
    if (await sharedViewerBlocked(request)) {
      return NextResponse.json({ error: "This workspace was shared with you, so you can only add tasks and notes here." }, { status: 403 });
    }
    return NextResponse.next();
  }

  // Canonicalize the production domain: docketplanner.me is the one true
  // host for the live site — docket-self.vercel.app, www.docketplanner.me
  // and production deployment URLs redirect here. The test site (the
  // `staging` branch: test.docketplanner.me and its preview URLs) and local
  // dev are left alone, so changes can be tried before they go live.
  const host = request.headers.get("host") ?? "";
  const testSite = isTestHost(host);
  if (host && host !== CANONICAL_HOST && !isLocalHost(host) && !testSite) {
    // Permanent (308) only for www — browsers cache permanent redirects
    // forever, and a cached one on a *.vercel.app address is what kept the
    // test site bouncing to the live one even after it was fixed.
    const status = host === `www.${CANONICAL_HOST}` ? 308 : 307;
    return NextResponse.redirect(new URL(`https://${CANONICAL_HOST}${pathname}${search}`, request.url), status);
  }
  // Keep the test site out of search results.
  const pass = () => {
    const res = NextResponse.next();
    if (testSite) res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  };

  const session = await validSession(request);
  const authed = !!session;

  if (pathname.startsWith("/family/") || pathname.startsWith("/r/") || pathname.startsWith("/resources/")) return pass();
  // Google Search Console's ownership file.
  if (/^\/google[0-9a-f]{16}\.html$/.test(pathname)) return pass();
  // IndexNow key (Bing and others check it before indexing pages we ping).
  if (pathname === "/421b4b478a7ea81be21ba754d2997ce5.txt") return pass();

  if (PUBLIC_PATHS.has(pathname)) {
    if (authed && (pathname === "/login" || pathname === "/signup")) {
      return NextResponse.redirect(new URL("/today", request.url));
    }
    return pass();
  }

  if (!session) {
    const url = new URL("/login", request.url);
    if (pathname !== "/today") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return renewSession(pass(), session);
}

export const config = {
  // Metadata file conventions (icon.svg, apple-icon, opengraph-image, etc.)
  // must stay reachable for logged-out visitors too — a favicon request
  // getting redirected to /login is a bug, not an auth boundary. Same for
  // the PWA manifest and its icons: the browser (and iOS's "Add to Home
  // Screen") fetches those before the user is necessarily logged in.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon|opengraph-image|twitter-image|sitemap.xml|robots.txt|manifest.webmanifest|sw.js|pwa-icon-|splash/|scenes/|themes/|landing/|help/|shop-art/|vendor/).*)",
  ],
};
