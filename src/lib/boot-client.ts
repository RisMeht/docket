import { BOOT_ENV_COOKIE, BOOT_KEYS, BOOT_PREFIX, encodeEnv } from "@/lib/boot";

/* Keeps the boot cookies (lib/boot.ts) equal to localStorage. Every write to
 * a mirrored key goes through Storage.setItem/removeItem, so those two are
 * wrapped once here: whatever code saves the sidebar, a dismissed banner or
 * Today's tab, the cookie follows in the same tick, and the next page load
 * renders with it. */

const YEAR = 365 * 86400;

function cookieFor(code: string, raw: string | null) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = raw == null ? `${BOOT_PREFIX}${code}=; path=/; max-age=0; samesite=lax${secure}` : `${BOOT_PREFIX}${code}=${encodeURIComponent(raw)}; path=/; max-age=${YEAR}; samesite=lax${secure}`;
}

function readCookies(): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of document.cookie.split("; ")) {
    const i = part.indexOf("=");
    if (i > 0) out.set(part.slice(0, i), part.slice(i + 1));
  }
  return out;
}

/** Copies every mirrored key into its cookie where they differ (first visit after an update, or another tab). */
export function syncBootCookies() {
  try {
    const now = readCookies();
    for (const [key, code] of Object.entries(BOOT_KEYS)) {
      const raw = localStorage.getItem(key);
      const have = now.get(BOOT_PREFIX + code);
      const want = raw == null ? undefined : encodeURIComponent(raw);
      if (have !== want && !(raw == null && have === undefined)) cookieFor(code, raw);
    }
  } catch {
    // storage or cookies unavailable: the page just renders with defaults
  }
}

let installable = false;
export function writeBootEnv(next: { installable?: boolean } = {}) {
  try {
    if (next.installable) installable = true;
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const prev = readCookies().get(BOOT_ENV_COOKIE) ?? "";
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
    const was = prev.split(".")[1] === "1";
    const value = encodeEnv({ standalone, installable: installable || was, tz });
    if (value !== prev) document.cookie = `${BOOT_ENV_COOKIE}=${value}; path=/; max-age=${YEAR}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  } catch {}
}

let wrapped = false;
export function mirrorStorageWrites() {
  if (wrapped || typeof window === "undefined") return;
  wrapped = true;
  try {
    const proto = Storage.prototype;
    const set = proto.setItem;
    const remove = proto.removeItem;
    const clear = proto.clear;
    proto.setItem = function (this: Storage, key: string, value: string) {
      set.call(this, key, value);
      const code = BOOT_KEYS[key];
      if (code && this === window.localStorage) cookieFor(code, String(value));
    };
    proto.removeItem = function (this: Storage, key: string) {
      remove.call(this, key);
      const code = BOOT_KEYS[key];
      if (code && this === window.localStorage) cookieFor(code, null);
    };
    proto.clear = function (this: Storage) {
      clear.call(this);
      if (this === window.localStorage) for (const code of Object.values(BOOT_KEYS)) cookieFor(code, null);
    };
  } catch {}
}
