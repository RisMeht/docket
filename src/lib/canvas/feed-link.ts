/*
 * The one paste box on onboarding's Connect step. A student can paste
 * almost anything from Canvas there; this works out what it is and what
 * to do next. Pure and client-safe (no network), so it's easy to test.
 *
 * The happy path is the Canvas Calendar Feed: Calendar > "Calendar Feed"
 * (bottom right) gives a read-only link like
 *   https://school.instructure.com/feeds/calendars/user_AbC123….ics
 * with every assignment and due date, for every class. No token, no
 * extension, nothing that expires.
 */
import { canvasHost } from "@/lib/canvas/host";

/** A Canvas personal access token looks like "1234~" + a long code. */
export const TOKEN_SHAPE = /^\d+~[A-Za-z0-9]{40,}$/;

export type PasteKind =
  | { kind: "empty" }
  | { kind: "feed"; url: string; host: string }
  | { kind: "token"; token: string }
  /** A feed for one class or group, not the student's own calendar. */
  | { kind: "course-feed"; host: string }
  /** The feed link, cut off before ".ics" (copied only partly). */
  | { kind: "partial"; host: string }
  /** Any other Canvas page (a class, an assignment, the dashboard). */
  | { kind: "canvas-page"; host: string }
  /** A Google / Microsoft sign-in page, not Canvas. */
  | { kind: "sign-in" }
  | { kind: "short-token" }
  | { kind: "unknown" };

const FEED_PATH = /^\/feeds\/calendars\/(user|course|group)_([A-Za-z0-9]+)\.ics$/;
const SIGN_IN_HOSTS = /^(accounts\.google\.com|login\.microsoftonline\.com|login\.live\.com|sso\.|.*\.okta\.com$|.*clever\.com$|.*classlink\.com$)/i;

/** What was pasted, with the fix when it isn't the feed. */
export function classifyPaste(raw: string): PasteKind {
  let value = raw.trim().replace(/^<|>$/g, "").replace(/^["']|["']$/g, "");
  if (!value) return { kind: "empty" };
  if (TOKEN_SHAPE.test(value)) return { kind: "token", token: value };
  if (/^\d+~[A-Za-z0-9]{4,}$/.test(value)) return { kind: "short-token" };
  // Calendar apps copy the feed as webcal://; it's the same file over https.
  if (/^webcals?:\/\//i.test(value)) value = `https://${value.replace(/^webcals?:\/\//i, "")}`;
  if (!/^https?:\/\//i.test(value) && /^[a-z0-9.-]+\.[a-z]{2,}\//i.test(value)) value = `https://${value}`;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { kind: "unknown" };
  }
  if (SIGN_IN_HOSTS.test(url.hostname)) return { kind: "sign-in" };
  const host = canvasHost(url.toString());
  if (!host) return { kind: "unknown" };
  const path = url.pathname.replace(/\/+$/, "");
  const feed = FEED_PATH.exec(path);
  if (feed) {
    if (feed[1] !== "user") return { kind: "course-feed", host };
    return { kind: "feed", url: `https://${host}${path}`, host };
  }
  if (/^\/feeds\/calendars(\/|$)/.test(path)) return { kind: "partial", host };
  return { kind: "canvas-page", host };
}

/** The friendly line under the paste box for anything that isn't ready yet. */
export function pasteHint(kind: PasteKind, school?: string): string | null {
  const where = school ? ` on ${school}` : "";
  switch (kind.kind) {
    case "empty":
    case "feed":
    case "token":
      return null;
    case "course-feed":
      return "That's the feed for one class. Open Calendar (not a class), then copy the Calendar Feed link at the bottom right.";
    case "partial":
      return "That link got cut off. It should end in .ics. Copy it again from Calendar Feed.";
    case "canvas-page":
      return `That's a Canvas page${where}. Open Calendar, click Calendar Feed at the bottom right, and copy that link instead.`;
    case "sign-in":
      return "That's a sign-in page, not Canvas. Sign in first, then open Calendar in Canvas.";
    case "short-token":
      return "That token looks cut off. Copy the whole code from Canvas.";
    case "unknown":
      return "That doesn't look like a Canvas link. It starts with https:// and ends in .ics.";
  }
}

/** Where a student finds their feed: the Canvas calendar page. */
export function calendarPageUrl(host: string): string {
  return `https://${host}/calendar`;
}
