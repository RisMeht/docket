/**
 * Docket's email design.
 *
 * The look follows the app: Docket green, soft mint paper, white sheets
 * with generous radius, class colors as small tinted chips. A soft green
 * hero holds the headline and the day's numbers, then a clean list.
 *
 * Built for Gmail (web and phone), Apple Mail and Outlook: tables and
 * inline styles, every gradient sits on a solid bgcolor so clients that
 * drop gradients still look right, and the only image is the logo.
 */

export const INK = "#14231b";
export const BODY = "#3f4b44";
export const MUTED = "#7c8a82";
export const LINE = "#e6ece8";
export const PAPER = "#eef3f0";
export const GREEN = "#2f7a55";
export const GREEN_DARK = "#1f5c3e";
export const MINT = "#e7f3ec";
export const RED = "#c2410c";
const RED_SOFT = "#fdeee6";
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface Shell {
  preheader: string;
  title: string;
  body: string;
  appUrl: string;
  /** A small pill above the title, like a date. */
  eyebrow?: string;
  /** One line under the title. May contain markup. */
  subtitle?: string;
  /** Markup shown at the bottom of the hero, usually stats(). */
  hero?: string;
  /** Kept for older callers. */
  accent?: string;
  /** Why this person is getting this email, shown in the footer. */
  why?: string;
  /** One-click unsubscribe link, for updates (not account mail). */
  unsubscribe?: string;
}

const isRed = (c?: string) => !!c && /^#(dc2626|d93025|b42318|c2410c|e5484d|ef4444)$/i.test(c);

/** Gmail pads the preview text with whatever follows; this keeps it clean. */
const PREVIEW_PAD = "&#847;&zwnj;&nbsp;".repeat(60);

export function shell({ preheader, title, body, appUrl, eyebrow, subtitle, hero, why, unsubscribe }: Shell): string {
  const host = appUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const sep = `<span style="color:#c3cdc7;">&nbsp;&nbsp;&middot;&nbsp;&nbsp;</span>`;
  const links = [
    `<a href="${appUrl}/today" style="color:${BODY};text-decoration:none;font-weight:600;">Open Docket</a>`,
    `<a href="${appUrl}/settings" style="color:${BODY};text-decoration:none;font-weight:600;">Email settings</a>`,
    ...(unsubscribe ? [`<a href="${unsubscribe}" style="color:${BODY};text-decoration:none;font-weight:600;">Unsubscribe</a>`] : []),
  ].join(sep);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${esc(title)}</title>
<style>
  @media (max-width:600px){
    .px{padding-left:22px!important;padding-right:22px!important}
    .hero{padding:26px 22px 22px!important}
    .h1{font-size:27px!important}
    .outer{padding:16px 10px 32px!important}
    .chip{display:none!important}
  }
</style></head>
<body style="margin:0;padding:0;background:${PAPER};font-family:${FONT};-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(preheader)}${PREVIEW_PAD}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${PAPER}" style="background:${PAPER};">
<tr><td class="outer" align="center" style="padding:28px 16px 44px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:584px;">
    <tr><td align="center" style="padding:4px 0 22px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td data-mark="1" valign="middle"><img src="${appUrl}/pwa-icon-192" width="30" height="30" alt="" style="display:block;border:0;border-radius:9px;"></td>
        <td valign="middle" style="padding-left:10px;font-size:19px;font-weight:700;letter-spacing:-0.4px;color:${INK};">Docket</td>
      </tr></table>
    </td></tr>
    <tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:24px;border:1px solid #dfe8e3;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="padding:8px 8px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td class="hero" bgcolor="${MINT}" style="background-color:${MINT};background-image:linear-gradient(160deg,#dff0e6 0%,#f1f8f4 60%,#f7fbf9 100%);border-radius:18px;padding:30px 32px 26px;">
              ${eyebrow ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;"><tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:99px;padding:5px 12px;font-size:12.5px;font-weight:600;color:${GREEN_DARK};">${esc(eyebrow)}</td></tr></table>` : ""}
              <h1 class="h1" style="margin:0;font-size:32px;line-height:1.12;font-weight:750;letter-spacing:-1px;color:${INK};">${esc(title)}</h1>
              ${subtitle ? `<p style="margin:10px 0 0;font-size:16px;line-height:1.55;color:${BODY};">${subtitle}</p>` : ""}
              ${hero ? `<div style="margin-top:22px;">${hero}</div>` : ""}
            </td>
          </tr></table>
        </td></tr>
        <tr><td class="px" style="padding:26px 36px 34px;">
          ${body}
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" class="px" style="padding:24px 36px 0;font-size:12.5px;line-height:1.8;color:${MUTED};">
      ${links}<br>
      ${why ? `${esc(why)}<br>` : ""}
      <span style="color:#a3b0a9;">Docket, the planner for Canvas &middot; <a href="${appUrl}" style="color:#a3b0a9;text-decoration:none;">${esc(host)}</a> &middot; Not affiliated with Instructure</span>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

export function p(text: string) {
  return `<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:${BODY};">${text}</p>`;
}

/** Fine print under a button. */
export function small(text: string) {
  return `<p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:${MUTED};">${text}</p>`;
}

/** The one action: a real link styled as a pill, works everywhere. */
export function button(label: string, href: string, ..._legacy: unknown[]) {
  void _legacy;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 4px;"><tr><td bgcolor="${GREEN}" style="background-color:${GREEN};background-image:linear-gradient(180deg,#3a8a62 0%,${GREEN} 100%);border-radius:14px;box-shadow:0 6px 16px -6px rgba(47,122,85,0.55);">
    <a href="${href}" style="display:inline-block;padding:15px 26px;font-size:15.5px;font-weight:650;line-height:1.2;color:#ffffff;text-decoration:none;letter-spacing:-0.1px;">${esc(label)}&nbsp;&nbsp;&rarr;</a>
  </td></tr></table>`;
}

/** The day's numbers, as small white tiles that sit inside the hero. */
export function stats(items: { value: string | number; label: string; color?: string }[]) {
  const w = Math.floor(100 / items.length);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    ${items
      .map((s, i) => {
        const bad = isRed(s.color) && Number(s.value) > 0;
        return `<td width="${w}%" valign="top" style="padding:0 0 0 ${i ? "8px" : "0"};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:14px;padding:14px 14px 13px;">
          <div style="font-size:26px;line-height:1;font-weight:750;letter-spacing:-0.8px;color:${bad ? RED : INK};">${s.value}</div>
          <div style="margin-top:6px;font-size:12.5px;line-height:1.3;font-weight:600;color:${bad ? RED : MUTED};">${esc(s.label)}</div>
        </td></tr></table>
      </td>`;
      })
      .join("")}
  </tr></table>`;
}

export interface EmailItem {
  name: string;
  course: string;
  color: string;
  when: string;
  url?: string | null;
  tag?: { label: string; color: string } | null;
}

/** Two letters for a class chip: "CHEM101 Fall 2026" -> "CH". */
export function initials(course: string): string {
  const words = course.replace(/[^A-Za-z0-9 ]+/g, " ").trim().split(/\s+/);
  const letters = words[0]?.match(/[A-Za-z]/g) ?? [];
  if (letters.length >= 2) return (letters[0] + letters[1]).toUpperCase();
  return ((words[0]?.[0] ?? "?") + (words[1]?.[0] ?? "")).toUpperCase();
}

const hex = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : GREEN);

/** A titled group of assignments, each a soft row with a class chip. */
export function itemList(heading: string, items: EmailItem[], _headingColor?: string, total = items.length) {
  void _headingColor;
  if (items.length === 0) return "";
  const more = total - items.length;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 10px;"><tr>
    <td style="font-size:15px;font-weight:700;letter-spacing:-0.2px;color:${INK};">${esc(heading)}</td>
    <td align="right"><span style="display:inline-block;min-width:18px;padding:2px 8px;border-radius:99px;background:#f1f5f3;font-size:12px;font-weight:700;color:${MUTED};text-align:center;">${total}</span></td>
  </tr></table>
  ${items
    .map((a) => {
      const c = hex(a.color);
      const late = /^Was due/.test(a.when);
      const name = a.url ? `<a href="${a.url}" style="color:${INK};text-decoration:none;">${esc(a.name)}</a>` : esc(a.name);
      const pill = late
        ? `<span style="display:inline-block;padding:5px 10px;border-radius:99px;background:${RED_SOFT};font-size:12px;font-weight:700;color:${RED};white-space:nowrap;">${esc(a.when.replace(/^Was due /, "Missing · "))}</span>`
        : `<span style="display:inline-block;padding:5px 10px;border-radius:99px;background:#f1f5f3;font-size:12px;font-weight:650;color:${BODY};white-space:nowrap;">${esc(a.when)}</span>`;
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;"><tr><td bgcolor="#fbfcfb" style="background:#fbfcfb;border:1px solid ${LINE};border-radius:16px;padding:12px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td class="chip" width="50" valign="middle">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="38" height="38" align="center" valign="middle" bgcolor="${c}1f" style="width:38px;height:38px;background:${c}1f;border-radius:11px;font-size:12.5px;font-weight:800;color:${c};letter-spacing:0.2px;">${esc(initials(a.course))}</td></tr></table>
        </td>
        <td valign="middle">
          <div style="font-size:15px;line-height:1.35;font-weight:650;color:${INK};">${name}</div>
          <div style="margin-top:3px;font-size:12.5px;line-height:1.4;color:${MUTED};"><span style="display:inline-block;width:7px;height:7px;border-radius:7px;background:${c};vertical-align:1px;"></span>&nbsp; ${esc(a.course)}</div>
        </td>
        <td align="right" valign="middle" style="padding-left:10px;">${pill}</td>
      </tr></table>
    </td></tr></table>`;
    })
    .join("")}${more > 0 ? `<p style="margin:4px 0 0;font-size:13px;font-weight:600;color:${MUTED};">+ ${more} more in Docket</p>` : ""}
  <div style="height:16px;line-height:16px;">&nbsp;</div>`;
}

export function bullets(items: string[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:2px 0 14px;">${items
    .map(
      (t, i) => `<tr><td width="40" valign="top" style="padding:7px 0;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="26" height="26" align="center" valign="middle" bgcolor="${MINT}" style="width:26px;height:26px;background:${MINT};border-radius:8px;font-size:12.5px;font-weight:800;color:${GREEN_DARK};">${i + 1}</td></tr></table>
      </td>
      <td valign="top" style="padding:9px 0;font-size:16px;line-height:1.5;color:${INK};font-weight:500;">${esc(t)}</td></tr>`
    )
    .join("")}</table>`;
}

/** One line that matters, in a soft tinted box. */
export function callout(html: string, color = GREEN) {
  const red = isRed(color);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;"><tr>
    <td bgcolor="${red ? RED_SOFT : MINT}" style="background:${red ? RED_SOFT : MINT};border-radius:14px;padding:14px 16px;font-size:15px;line-height:1.55;color:${red ? "#7c2d12" : GREEN_DARK};">${html}</td>
  </tr></table>`;
}

export function textToHtml(text: string) {
  return text
    .split(/\n{2,}/)
    .map((para) => p(esc(para).replace(/\n/g, "<br>")))
    .join("");
}
