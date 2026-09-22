import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE } from "@/lib/auth";

const PUBLIC_PATHS = new Set(["/", "/login", "/signup"]);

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
  const { pathname } = request.nextUrl;
  const authed = await hasValidSession(request);

  if (PUBLIC_PATHS.has(pathname)) {
    if (authed && (pathname === "/login" || pathname === "/signup")) {
      return NextResponse.redirect(new URL("/today", request.url));
    }
    return NextResponse.next();
  }

  if (!authed) {
    const url = new URL("/login", request.url);
    if (pathname !== "/today") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Metadata file conventions (icon.svg, apple-icon, opengraph-image, etc.)
  // must stay reachable for logged-out visitors too — a favicon request
  // getting redirected to /login is a bug, not an auth boundary. Same for
  // the PWA manifest and its icons: the browser (and iOS's "Add to Home
  // Screen") fetches those before the user is necessarily logged in.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|apple-icon|opengraph-image|twitter-image|sitemap.xml|robots.txt|manifest.webmanifest|pwa-icon-).*)",
  ],
};
