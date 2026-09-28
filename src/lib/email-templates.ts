/**
 * Email designs. Table layout + inline styles only — the subset that
 * renders consistently in Gmail, Apple Mail and Outlook.
 */

const INK = "#1f1e1b";
const MUTED = "#6b6a67";
const SUBTLE = "#9b9a97";
const LINE = "#ecebe8";
const ACCENT = "#1b76d0";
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
}

export function shell({ preheader, eyebrow, title, body, appUrl, accent = ACCENT }: Shell): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f3f0;font-family:${FONT};-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f3f0;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
    <tr><td style="padding:0 8px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="width:26px;height:26px;background:${ACCENT};border-radius:7px;text-align:center;vertical-align:middle;color:#fff;font-size:15px;font-weight:700;line-height:26px;">&#10003;</td>
        <td style="padding-left:9px;font-size:17px;font-weight:700;color:${INK};letter-spacing:-0.2px;">Docket</td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#ffffff;border-radius:20px;border:1px solid ${LINE};overflow:hidden;">
      <div style="height:5px;background:${accent};background-image:linear-gradient(90deg,${accent},#8b5cf6);"></div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:32px 32px 36px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${accent};">${esc(eyebrow)}</p>
        <h1 style="margin:0 0 18px;font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-0.5px;color:${INK};">${esc(title)}</h1>
        ${body}
      </td></tr></table>
    </td></tr>
    <tr><td style="padding:20px 16px 0;text-align:center;font-size:12px;line-height:1.6;color:${SUBTLE};">
      Add <b style="color:${MUTED};">hello@docketplanner.me</b> to your contacts so these always reach your inbox.<br>
      <a href="${appUrl}/settings" style="color:${MUTED};text-decoration:underline;">Email preferences</a> &nbsp;·&nbsp; <a href="${appUrl}/today" style="color:${MUTED};text-decoration:underline;">Open Docket</a><br>
      Docket is an independent student tool, not affiliated with or endorsed by Instructure, Inc.
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

export function p(text: string) {
  return `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:${MUTED};">${text}</p>`;
}

export function button(label: string, href: string, color = ACCENT) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 4px;"><tr><td style="background:${color};border-radius:12px;">
    <a href="${href}" style="display:inline-block;padding:13px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">${esc(label)} &rarr;</a>
  </td></tr></table>`;
}

export function stats(items: { value: string | number; label: string; color: string }[]) {
  const w = Math.floor(100 / items.length);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 24px;"><tr>
    ${items
      .map(
        (s, i) => `<td width="${w}%" style="padding:${i ? "0 0 0 8px" : "0"};">
      <div style="background:#f7f7f5;border-radius:14px;padding:14px 12px;text-align:center;">
        <div style="font-size:26px;font-weight:700;letter-spacing:-0.5px;color:${s.color};">${s.value}</div>
        <div style="margin-top:3px;font-size:12px;color:${MUTED};">${esc(s.label)}</div>
      </div></td>`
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
  return `<p style="margin:22px 0 8px;font-size:13px;font-weight:700;color:${headingColor};">${esc(heading)} <span style="color:${SUBTLE};font-weight:500;">· ${total}</span></p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:14px;border-collapse:separate;">
    ${items
      .map(
        (a, i) => `<tr><td style="padding:12px 14px;${i ? `border-top:1px solid ${LINE};` : ""}">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          <td width="4" style="background:${a.color};border-radius:4px;"></td>
          <td style="padding-left:12px;">
            ${a.url ? `<a href="${a.url}" style="font-size:14.5px;font-weight:600;color:${INK};text-decoration:none;">${esc(a.name)}</a>` : `<span style="font-size:14.5px;font-weight:600;color:${INK};">${esc(a.name)}</span>`}
            <div style="margin-top:2px;font-size:12.5px;color:${SUBTLE};">${esc(a.course)}</div>
          </td>
          <td align="right" style="white-space:nowrap;font-size:12.5px;color:${MUTED};padding-left:8px;">
            ${a.tag ? `<span style="display:inline-block;padding:2px 8px;border-radius:99px;background:${a.tag.color}1a;color:${a.tag.color};font-weight:600;font-size:11.5px;">${esc(a.tag.label)}</span><br>` : ""}
            ${esc(a.when)}
          </td>
        </tr></table>
      </td></tr>`
      )
      .join("")}
  </table>${more > 0 ? `<p style="margin:8px 0 0;font-size:12.5px;color:${SUBTLE};">+ ${more} more in Docket</p>` : ""}`;
}

export function bullets(items: string[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 8px;">${items
    .map(
      (t) => `<tr><td width="26" valign="top" style="padding:6px 0;"><div style="width:20px;height:20px;border-radius:99px;background:${ACCENT}1a;color:${ACCENT};text-align:center;font-size:12px;line-height:20px;font-weight:700;">&#10003;</div></td>
      <td style="padding:6px 0;font-size:15px;line-height:1.55;color:${INK};">${esc(t)}</td></tr>`
    )
    .join("")}</table>`;
}

export function textToHtml(text: string) {
  return text
    .split(/\n{2,}/)
    .map((para) => p(esc(para).replace(/\n/g, "<br>")))
    .join("");
}
