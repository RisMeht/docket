/**
 * Email designs. Table layout + inline styles only: the subset that renders
 * consistently in Gmail, Apple Mail and Outlook. Gradients always sit on top
 * of a solid bgcolor, so clients that drop them (Outlook) still look right.
 * No images except the logo, hosted on the sending domain; a high text to
 * image ratio is part of staying out of spam.
 */

const INK = "#0f172a";
const MUTED = "#475569";
const SUBTLE = "#94a3b8";
const LINE = "#e2e8f0";
const CANVAS = "#eef1f6";
const ACCENT = "#2563eb";
const VIOLET = "#7c3aed";
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface Shell {
  preheader: string;
  eyebrow: string;
  title: string;
  body: string;
  appUrl: string;
  accent?: string;
  /** A short line under the title in the header. */
  subtitle?: string;
}

/** Two colors for the header glow, picked from the accent. */
function glow(accent: string): [string, string] {
  if (accent === VIOLET) return ["#4c1d95", "#db2777"];
  if (accent === "#16a34a") return ["#065f46", "#0ea5e9"];
  if (accent === "#d93025" || accent === "#dc2626") return ["#7f1d1d", "#f59e0b"];
  return ["#1e3a8a", VIOLET];
}

export function shell({ preheader, eyebrow, title, body, appUrl, accent = ACCENT, subtitle }: Shell): string {
  const [from, to] = glow(accent);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(title)}</title>
<style>
  @media (max-width:600px){ .px{padding-left:22px!important;padding-right:22px!important} .h1{font-size:28px!important} .stat{display:block!important;width:100%!important;padding:0 0 8px!important} .when{white-space:normal!important} .eyebrow{display:none!important} }
  a{color:${ACCENT}}
</style></head>
<body style="margin:0;padding:0;background:${CANVAS};font-family:${FONT};-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${CANVAS}" style="background:${CANVAS};">
<tr><td align="center" style="padding:28px 12px 40px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;">
    <tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:28px;overflow:hidden;box-shadow:0 24px 60px -28px rgba(15,23,42,0.35);">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td bgcolor="${from}" class="px" style="background-color:${from};background-image:linear-gradient(135deg,${from} 0%,${to} 100%);padding:28px 36px 34px;border-radius:28px 28px 0 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td valign="middle">
              <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                <td valign="middle"><img src="${appUrl}/pwa-icon-192" width="30" height="30" alt="" style="display:block;border:0;border-radius:9px;"></td>
                <td valign="middle" style="padding-left:10px;font-size:17px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">Docket</td>
              </tr></table>
            </td>
            <td class="eyebrow" align="right" valign="middle" style="font-size:12px;font-weight:600;color:rgba(255,255,255,0.75);letter-spacing:0.04em;text-transform:uppercase;">${esc(eyebrow)}</td>
          </tr></table>
          <h1 class="h1" style="margin:30px 0 0;font-size:34px;line-height:1.1;font-weight:800;letter-spacing:-1px;color:#ffffff;">${esc(title)}</h1>
          ${subtitle ? `<p style="margin:10px 0 0;font-size:15px;line-height:1.55;color:rgba(255,255,255,0.82);">${subtitle}</p>` : ""}
        </td></tr>
        <tr><td class="px" style="padding:30px 36px 36px;">
          ${body}
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:26px 20px 0;font-size:12px;line-height:1.7;color:${SUBTLE};">
      Made by a student, for students &nbsp;·&nbsp; <a href="${appUrl}" style="color:${MUTED};text-decoration:none;font-weight:600;">docketplanner.me</a><br>
      <a href="${appUrl}/settings" style="color:${MUTED};text-decoration:underline;">Email settings</a> &nbsp;·&nbsp; <a href="${appUrl}/today" style="color:${MUTED};text-decoration:underline;">Open Docket</a><br>
      <span style="color:#b6c0ce;">Docket is an independent student tool, not affiliated with Instructure, Inc.</span>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

export function p(text: string) {
  return `<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:${MUTED};">${text}</p>`;
}

export function button(label: string, href: string, color = ACCENT) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 2px;"><tr><td bgcolor="${INK}" style="background:${INK};border-radius:999px;">
    <a href="${href}" style="display:inline-block;padding:15px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;letter-spacing:-0.1px;">${esc(label)} <span style="color:${color === ACCENT ? "#93c5fd" : "#c4b5fd"};">&rarr;</span></a>
  </td></tr></table>`;
}

export function stats(items: { value: string | number; label: string; color: string }[]) {
  const w = Math.floor(100 / items.length);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:2px 0 26px;"><tr>
    ${items
      .map(
        (s, i) => `<td class="stat" width="${w}%" valign="top" style="padding:${i ? "0 0 0 10px" : "0"};">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#f8fafc" style="background:#f8fafc;border:1px solid ${LINE};border-radius:18px;padding:16px 16px 14px;">
        <div style="width:22px;height:4px;border-radius:4px;background:${s.color};"></div>
        <div style="margin-top:12px;font-size:32px;line-height:1;font-weight:800;letter-spacing:-1px;color:${INK};">${s.value}</div>
        <div style="margin-top:6px;font-size:12.5px;font-weight:600;color:${MUTED};">${esc(s.label)}</div>
      </td></tr></table></td>`
      )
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

export function itemList(heading: string, items: EmailItem[], headingColor = INK, total = items.length) {
  if (items.length === 0) return "";
  const more = total - items.length;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 10px;"><tr>
    <td style="font-size:13px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:${headingColor};">${esc(heading)}</td>
    <td align="right" style="font-size:12px;font-weight:700;color:${SUBTLE};">${total}</td>
  </tr></table>
  ${items
    .map(
      (a) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;"><tr><td style="border:1px solid ${LINE};border-radius:16px;padding:13px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td width="10" valign="middle"><div style="width:10px;height:10px;border-radius:99px;background:${a.color};"></div></td>
        <td valign="middle" style="padding-left:12px;">
          ${a.url ? `<a href="${a.url}" style="font-size:15px;font-weight:700;color:${INK};text-decoration:none;">${esc(a.name)}</a>` : `<span style="font-size:15px;font-weight:700;color:${INK};">${esc(a.name)}</span>`}
          <div style="margin-top:2px;font-size:12.5px;color:${SUBTLE};">${esc(a.course)}</div>
        </td>
        <td class="when" align="right" valign="middle" style="white-space:nowrap;padding-left:10px;">
          ${a.tag ? `<div style="display:inline-block;margin-bottom:4px;padding:3px 9px;border-radius:99px;background:${a.tag.color}1f;color:${a.tag.color};font-weight:700;font-size:11px;">${esc(a.tag.label)}</div><br>` : ""}
          <span style="display:inline-block;padding:4px 10px;border-radius:99px;background:#f1f5f9;font-size:12px;font-weight:600;color:${MUTED};">${esc(a.when)}</span>
        </td>
      </tr></table>
    </td></tr></table>`
    )
    .join("")}${more > 0 ? `<p style="margin:6px 0 0;font-size:13px;font-weight:600;color:${SUBTLE};">+ ${more} more in Docket</p>` : ""}`;
}

export function bullets(items: string[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 8px;">${items
    .map(
      (t) => `<tr><td width="34" valign="top" style="padding:8px 0;"><div style="width:24px;height:24px;border-radius:99px;background:${ACCENT};color:#ffffff;text-align:center;font-size:13px;line-height:24px;font-weight:800;">&#10003;</div></td>
      <td style="padding:9px 0;font-size:16px;line-height:1.55;color:${INK};font-weight:500;">${esc(t)}</td></tr>`
    )
    .join("")}</table>`;
}

/** A soft highlighted box for one important line. */
export function callout(html: string, color = ACCENT) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;"><tr><td style="background:${color}12;border-radius:16px;padding:14px 16px;font-size:14.5px;line-height:1.6;color:${INK};">${html}</td></tr></table>`;
}

export function textToHtml(text: string) {
  return text
    .split(/\n{2,}/)
    .map((para) => p(esc(para).replace(/\n/g, "<br>")))
    .join("");
}
