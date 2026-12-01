/*
 * Marketing analytics: a tiny, provider-agnostic funnel tracker for the
 * public site. It is OFF unless NEXT_PUBLIC_MARKETING_ANALYTICS=vercel, and
 * then it only talks to Vercel Web Analytics (window.va), cookieless.
 *
 * Privacy rule: never send names, emails, grades, class or assignment names,
 * Canvas URLs, tokens or school details. Only the event name and a few short
 * whitelisted labels (where a button sits, which page, which UTM source).
 */

export type MarketingEvent =
  | "landing_page_view"
  | "get_docket_clicked"
  | "signup_started"
  | "signup_completed"
  | "canvas_connect_started"
  | "canvas_connect_success"
  | "first_assignment_viewed"
  | "extension_install_clicked"
  | "referral_share_clicked"
  | "resource_cta_clicked"
  | "creator_page_cta_clicked";

const KEYS = ["placement", "page", "method", "source", "medium", "campaign"] as const;
type Props = Partial<Record<(typeof KEYS)[number], string>>;
const UTM_KEY = "docket-utm";

type Va = (kind: "event" | "pageview" | "beforeSend", data?: unknown) => void;
declare global {
  interface Window { va?: Va; vaq?: unknown[] }
}

export const analyticsEnabled = () => process.env.NEXT_PUBLIC_MARKETING_ANALYTICS === "vercel";

/** Only short, plain labels survive: anything that looks like an email, a
 * number-heavy id or free text is dropped. */
export function cleanProps(props: Record<string, unknown> = {}): Props {
  const out: Props = {};
  for (const k of KEYS) {
    const v = props[k];
    if (typeof v === "string" && /^[a-z0-9_\-/.]{1,80}$/i.test(v) && !/@|\d{4,}/.test(v)) out[k] = v.toLowerCase();
  }
  return out;
}

/** UTM tags from a URL, cleaned the same way. */
export function utmFrom(search: string): Props {
  const p = new URLSearchParams(search);
  return cleanProps({ source: p.get("utm_source") ?? undefined, medium: p.get("utm_medium") ?? undefined, campaign: p.get("utm_campaign") ?? undefined });
}

/** The first campaign that brought this visitor, kept for the session so
 * signup_completed can say which creator or post it came from. */
export function rememberUtm(search: string) {
  const utm = utmFrom(search);
  if (!utm.source) return;
  try { if (!sessionStorage.getItem(UTM_KEY)) sessionStorage.setItem(UTM_KEY, JSON.stringify(utm)); } catch {}
}

export function firstTouch(): Props {
  try { return cleanProps(JSON.parse(sessionStorage.getItem(UTM_KEY) ?? "{}")); } catch { return {}; }
}

/** Vercel's documented queue: calls made before the script loads are kept
 * in window.vaq and sent once it arrives. */
export function ensureVa(): Va {
  if (!window.va) window.va = (...args: unknown[]) => { (window.vaq = window.vaq ?? []).push(args); };
  return window.va;
}

export function track(event: MarketingEvent, props?: Record<string, unknown>) {
  if (typeof window === "undefined" || !analyticsEnabled()) return;
  try { ensureVa()("event", { name: event, data: { ...firstTouch(), ...cleanProps(props) } }); } catch {}
}
