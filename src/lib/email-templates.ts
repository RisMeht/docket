/**
 * Email designs. Docket's mail should read like a well set note from a
 * person, not a marketing blast: warm paper, one white sheet, real type,
 * Docket green for the one action, hairlines instead of boxes.
 *
 * Built for the clients students actually use (Gmail on the web and on
 * phones, Apple Mail, Outlook): tables and inline styles only, no images at
 * all (nothing to block, nothing remote to fetch), no gradients, and every
 * color sits on a solid background so dark mode inversion stays readable.
 * Plain, image-free, text-first mail is also what school spam filters
 * trust most.
 */

export const INK = "#1c1b18";
export const BODY = "#4a4843";
export const MUTED = "#8a877f";
export const LINE = "#ebe9e3";
export const PAPER = "#f5f4f0";
export const GREEN = "#2f7a55";
export const RED = "#b42318";
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface Shell {
  preheader: string;
  title: string;
  body: string;
  appUrl: string;
  /** A short label at the top right, like a date. */
  eyebrow?: string;
  /** One line under the title. May contain markup. */
  subtitle?: string;
  /** Kept for older callers; the design uses one accent. */
  accent?: string;
  /** Why this person is getting this email, shown in the footer. */
  why?: string;
  /** One-click unsubscribe link, for updates (not account mail). */
  unsubscribe?: string;
}

const isRed = (c?: string) => !!c && /^#(dc2626|d93025|b42318|e5484d|ef4444)$/i.test(c);

export function shell({ preheader, title, body, appUrl, eyebrow, subtitle, why, unsubscribe }: Shell): string {
  const host = appUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const links = [`<a href="${appUrl}/settings" style="color:${BODY};text-decoration:underline;">Email settings</a>`, ...(unsubscribe ? [`<a href="${unsubscribe}" style="color:${BODY};text-decoration:underline;">Unsubscribe</a>`] : [])].join(" &nbsp;&middot;&nbsp; ");
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${esc(title)}</title>
<style>
  @media (max-width:600px){ .px{padding-left:24px!important;padding-right:24px!important} .h1{font-size:24px!important} .fig{font-size:24px!important} .outer{padding:12px 8px 28px!important} }
</style></head>
<body style="margin:0;padding:0;background:${PAPER};font-family:${FONT};-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${PAPER}" style="background:${PAPER};">
<tr><td class="outer" align="center" style="padding:32px 16px 40px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
    <tr><td bgcolor="#ffffff" style="background:#ffffff;border:1px solid ${LINE};border-radius:16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td class="px" style="padding:28px 40px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td valign="middle">
              <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                <td data-mark="1" width="20" height="20" bgcolor="${GREEN}" align="center" valign="middle" style="width:20px;height:20px;background:${GREEN};border-radius:6px;font-size:12px;line-height:20px;font-weight:700;color:#ffffff;">D</td>
                <td valign="middle" style="padding-left:9px;font-size:15px;font-weight:650;letter-spacing:-0.2px;color:${INK};">Docket</td>
              </tr></table>
            </td>
            ${eyebrow ? `<td align="right" valign="middle" style="font-size:13px;color:${MUTED};">${esc(eyebrow)}</td>` : ""}
          </tr></table>
        </td></tr>
        <tr><td class="px" style="padding:32px 40px 0;">
          <h1 class="h1" style="margin:0;font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-0.5px;color:${INK};">${esc(title)}</h1>
          ${subtitle ? `<p style="margin:10px 0 0;font-size:16px;line-height:1.55;color:${BODY};">${subtitle}</p>` : ""}
        </td></tr>
        <tr><td class="px" style="padding:24px 40px 36px;">
          ${body}
        </td></tr>
      </table>
    </td></tr>
    <tr><td class="px" style="padding:20px 40px 0;font-size:12px;line-height:1.7;color:${MUTED};">
      ${why ? `${esc(why)}<br>` : ""}${links}<br>
      Docket &middot; <a href="${appUrl}" style="color:${MUTED};text-decoration:none;">${esc(host)}</a> &middot; Not affiliated with Instructure
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

export function p(text: string) {
  return `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${BODY};">${text}</p>`;
}

/** Fine print under a button. */
export function small(text: string) {
  return `<p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:${MUTED};">${text}</p>`;
}

/** The one action. A real link styled as a button, so it works everywhere. */
export function button(label: string, href: string, ..._legacy: unknown[]) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 4px;"><tr><td bgcolor="${GREEN}" style="background:${GREEN};border-radius:10px;">
    <a href="${href}" style="display:inline-block;padding:13px 22px;font-size:15px;font-weight:600;line-height:1.2;color:#ffffff;text-decoration:none;">${esc(label)}</a>
  </td></tr></table>`;
}

/** A row of numbers between two hairlines. Red only when something's wrong. */
export function stats(items: { value: string | number; label: string; color?: string }[]) {
  const w = Math.floor(100 / items.length);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border-top:1px solid ${LINE};border-bottom:1px solid ${LINE};"><tr>
    ${items
      .map((s, i) => {
        const bad = isRed(s.color) && Number(s.value) > 0;
        return `<td width="${w}%" valign="top" style="padding:16px 0 15px ${i ? "16px" : "0"};${i ? `border-left:1px solid ${LINE};` : ""}">
        <div class="fig" style="font-size:28px;line-height:1;font-weight:700;letter-spacing:-0.6px;color:${bad ? RED : INK};">${s.value}</div>
        <div style="margin-top:6px;font-size:13px;color:${MUTED};">${esc(s.label)}</div>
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

/** A titled list of assignments, one per line, with the class color as a
 * thin bar. */
export function itemList(heading: string, items: EmailItem[], _headingColor?: string, total = items.length) {
  if (items.length === 0) return "";
  const more = total - items.length;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0;"><tr>
    <td style="padding:0 0 8px;font-size:14px;font-weight:650;color:${INK};">${esc(heading)}</td>
    <td align="right" style="padding:0 0 8px;font-size:13px;color:${MUTED};">${total}</td>
  </tr></table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
  ${items
    .map((a) => {
      const name = a.url ? `<a href="${a.url}" style="color:${INK};text-decoration:none;">${esc(a.name)}</a>` : esc(a.name);
      const tag = a.tag ? `<div style="font-size:12px;font-weight:600;color:${isRed(a.tag.color) ? RED : a.tag.color};">${esc(a.tag.label)}</div>` : "";
      return `<tr>
      <td width="3" style="border-top:1px solid ${LINE};padding:12px 0;"><div style="width:3px;height:34px;border-radius:2px;background:${a.color};"></div></td>
      <td style="border-top:1px solid ${LINE};padding:12px 0 12px 12px;">
        <div style="font-size:15px;line-height:1.35;font-weight:600;color:${INK};">${name}</div>
        <div style="margin-top:2px;font-size:13px;color:${MUTED};">${esc(a.course)}</div>
      </td>
      <td align="right" valign="middle" style="border-top:1px solid ${LINE};padding:12px 0 12px 12px;white-space:nowrap;font-size:13px;color:${/^Was due/.test(a.when) ? RED : BODY};">${tag}${esc(a.when)}</td>
    </tr>`;
    })
    .join("")}
  </table>${more > 0 ? `<p style="margin:-12px 0 20px;font-size:13px;color:${MUTED};">And ${more} more in Docket.</p>` : ""}`;
}

export function bullets(items: string[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">${items
    .map(
      (t) => `<tr><td width="20" valign="top" style="padding:9px 0 0;"><div style="width:7px;height:7px;border-radius:7px;background:${GREEN};margin-top:6px;"></div></td>
      <td style="padding:6px 0;font-size:16px;line-height:1.55;color:${INK};">${esc(t)}</td></tr>`
    )
    .join("")}</table>`;
}

/** One line that matters, set off with a bar on the left. */
export function callout(html: string, color = GREEN) {
  const bar = isRed(color) ? RED : color;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;"><tr>
    <td width="3" bgcolor="${bar}" style="background:${bar};border-radius:2px;"></td>
    <td bgcolor="#faf9f6" style="background:#faf9f6;padding:12px 16px;font-size:15px;line-height:1.55;color:${INK};">${html}</td>
  </tr></table>`;
}

export function textToHtml(text: string) {
  return text
    .split(/\n{2,}/)
    .map((para) => p(esc(para).replace(/\n/g, "<br>")))
    .join("");
}
