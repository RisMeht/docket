/*
 * Boot values: the few things a page's first paint depends on that live in
 * the browser (localStorage choices like the sidebar's open classes, Today's
 * tab or a dismissed banner, and facts like "running from the home screen").
 * The browser mirrors them into small cookies (boot-client.ts), so the server
 * renders the page exactly as the student left it and hydration changes
 * nothing: no banner that flashes in then hides, no list that re-groups.
 */

/** localStorage key -> cookie suffix. Keep values small (cookies ride on every request). */
export const BOOT_KEYS: Record<string, string> = {
  "docket-sidebar": "sb",
  "docket-dashboard-widgets": "dw",
  "docket-wellbeing": "wb",
  "docket-cal-prefs": "cal",
  "docket-display": "dp",
  "docket-today-tab": "tt",
  "docket-everything-by": "tg",
  "docket-invite-prompt-until": "ip",
  "docket-install-dismissed": "id",
  "docket-push-state": "ps",
  "docket-push-prompt-dismissed": "pd",
  "docket-seen-version": "sv",
  "docket-xmas": "x",
  "docket-xmas-scene": "xo",
  "docket-xmas-scene-v2": "xs",
  "docket-tz-note-dismissed": "tz",
  "docket-today-more-hidden": "tm",
};

export const BOOT_PREFIX = "dkb_";
/** The environment cookie: standalone (home screen app), installable, device time zone. */
export const BOOT_ENV_COOKIE = "dkb_env";

export type BootValues = Record<string, string | null>;
export type BootEnv = {
  /** A phone (from the user agent), so phone-only layouts render on the server. */
  phone: boolean;
  ios: boolean;
  /** Opened from the home screen. */
  standalone: boolean;
  /** The browser offered installing on an earlier visit (Android/Chrome). */
  installable: boolean;
  /** The device's own time zone, last seen. */
  tz: string | null;
  /** The host can preview seasonal features (test site, local). */
  previewHost: boolean;
};
export type Boot = { values: BootValues; env: BootEnv };

export const EMPTY_BOOT: Boot = { values: {}, env: { phone: false, ios: false, standalone: false, installable: false, tz: null, previewHost: false } };

export function encodeEnv(e: Pick<BootEnv, "standalone" | "installable" | "tz">): string {
  return `${e.standalone ? 1 : 0}.${e.installable ? 1 : 0}.${e.tz ?? ""}`;
}
export function decodeEnv(raw: string | undefined | null): Pick<BootEnv, "standalone" | "installable" | "tz"> {
  const [s, i, tz] = (raw ?? "").split(".");
  return { standalone: s === "1", installable: i === "1", tz: tz ? tz : null };
}

const PHONE = /iPhone|iPod|Android.+Mobile|Mobile.+Firefox|Windows Phone/i;
const IOS = /iPad|iPhone|iPod/;
export function envFromRequest(ua: string, mobileHint: string | null, host: string, envCookie: string | undefined): BootEnv {
  const h = host.toLowerCase();
  return {
    phone: mobileHint === "?1" || PHONE.test(ua),
    ios: IOS.test(ua),
    previewHost: h === "test.docketplanner.me" || h.startsWith("localhost") || h.startsWith("127.0.0.1") || (h.endsWith(".vercel.app") && !h.startsWith("docket-self")),
    ...decodeEnv(envCookie),
  };
}

/** Parsed once per raw string, so a store's server snapshot is stable. */
const memo = new Map<string, unknown>();
export function parseBoot<T>(key: string, raw: string | null | undefined, parse: (raw: string | null) => T): T {
  const k = `${key}\u0000${raw ?? ""}`;
  if (memo.has(k)) return memo.get(k) as T;
  const v = parse(raw ?? null);
  if (memo.size > 200) memo.clear();
  memo.set(k, v);
  return v;
}
