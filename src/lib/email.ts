import { createHmac } from "node:crypto";
import { siteUrl } from "@/lib/site-url";
import { Resend } from "resend";

const FROM = process.env.EMAIL_FROM ?? "Docket <onboarding@resend.dev>";
const REPLY_TO = process.env.EMAIL_REPLY_TO || undefined;
const APP_URL = siteUrl();

/** Plain-text alternative. Mail without one scores worse with spam and
 * phishing filters, and some clients prefer it. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|title)[\s\S]*?<\/\1>/gi, "")
    .replace(/<div style="display:none[^>]*>[\s\S]*?<\/div>/i, "")
    .replace(/<a [^>]*href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h1|h2|tr|table|div)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&rarr;/g, "->")
    .replace(/&#?\w+;/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*(\n\s*)+/g, "\n\n")
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .trim();
}

/** Headers Gmail expects from senders of automated mail. */
/** Signed, per-user unsubscribe token (no login needed to unsubscribe). */
export function unsubscribeToken(userId: string): string {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "dev").update(`unsub:${userId}`).digest("base64url").slice(0, 32);
}

export function unsubscribeUrl(userId: string): string {
  return `${APP_URL}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubscribeToken(userId)}`;
}

/** Gmail and Yahoo expect automated mail to support RFC 8058 one-click
 * unsubscribe; senders without it are treated with more suspicion. */
function message(to: string, subject: string, html: string, userId?: string) {
  const headers: Record<string, string> = userId && !userId.startsWith("extra:")
    ? { "List-Unsubscribe": `<${unsubscribeUrl(userId)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
    : { "List-Unsubscribe": `<${APP_URL}/settings>` };
  return { from: FROM, to, subject, html, text: htmlToText(html), headers, ...(REPLY_TO ? { replyTo: REPLY_TO } : {}) };
}

let client: Resend | null = null;

function getClient(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  if (!client) client = new Resend(key);
  return client;
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

/**
 * Best-effort send: with no RESEND_API_KEY set (local dev, or before it's
 * configured in Vercel), this logs and no-ops instead of throwing — nothing
 * that sends email should ever be allowed to block the request that
 * triggered it (a signup, a cron run) just because email isn't wired up yet.
 */
export async function sendEmail({ to, subject, html, userId }: { to: string; subject: string; html: string; userId?: string }): Promise<void> {
  const resend = getClient();
  if (!resend) {
    console.log(`[email] RESEND_API_KEY not set — skipping "${subject}" to ${to}`);
    return;
  }
  const { error } = await resend.emails.send(message(to, subject, html, userId));
  if (error) console.error(`[email] Resend rejected "${subject}" to ${to}:`, error);
}

const WRAPPER_STYLE =
  "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px;";
const BUTTON_STYLE =
  "display: inline-block; background: #2383e2; color: #ffffff; text-decoration: none; padding: 11px 20px; border-radius: 10px; font-weight: 600; font-size: 14px;";

function emailShell(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
  <body style="background:#f7f7f5; margin:0; padding:32px 16px;">
    <div style="${WRAPPER_STYLE} background:#ffffff; border-radius:18px; border:1px solid rgba(55,53,47,0.09);">
      <p style="font-size:20px; font-weight:700; color:#37352f; margin:0 0 4px;">Docket</p>
      <h1 style="font-size:18px; font-weight:600; color:#37352f; margin:20px 0 8px;">${title}</h1>
      ${bodyHtml}
      <p style="margin-top:28px; font-size:12px; color:#9b9a97;">
        Docket is an independent student productivity tool and is not affiliated with or endorsed by Instructure, Inc.
      </p>
    </div>
  </body>
</html>`;
}

export function verifyEmailHtml(name: string, verifyUrl: string): string {
  return emailShell(
    "Verify your email",
    `<p style="font-size:14px; line-height:1.6; color:#6b6a67; margin:0 0 20px;">
       Hi ${name.split(" ")[0]}, confirm this is your email address to finish setting up Docket.
     </p>
     <a href="${verifyUrl}" style="${BUTTON_STYLE}">Verify email</a>
     <p style="margin-top:20px; font-size:12px; color:#9b9a97;">This link expires in 24 hours.</p>`
  );
}


export function resetPasswordHtml(name: string, url: string): string {
  return emailShell(
    "Reset your password",
    `<p style="font-size:14px; line-height:1.6; color:#6b6a67; margin:0 0 20px;">
       Hi ${name.split(" ")[0]}, someone asked to reset your Docket password. If it was you, choose a new one below.
     </p>
     <a href="${url}" style="${BUTTON_STYLE}">Choose a new password</a>
     <p style="margin-top:20px; font-size:12px; color:#9b9a97;">This link works once and expires in an hour. If you didn't ask for it, ignore this email and nothing changes.</p>`
  );
}

export interface SendResult {
  userId: string;
  to: string;
  ok: boolean;
  error?: string;
}

/** Sends each email individually (never all-or-nothing like the batch
 * API, where one bad address rejects the whole group), 4 at a time with a
 * short pause to stay under Resend's rate limit. */
export async function sendEmailBatch(messages: { to: string; subject: string; html: string; userId: string }[]): Promise<SendResult[]> {
  const resend = getClient();
  if (!resend) {
    console.log(`[email] RESEND_API_KEY not set — skipping ${messages.length} emails`);
    return messages.map((m) => ({ userId: m.userId, to: m.to, ok: false, error: "Email not configured" }));
  }
  const results: SendResult[] = [];
  for (let i = 0; i < messages.length; i += 4) {
    const chunk = messages.slice(i, i + 4);
    const settled = await Promise.all(
      chunk.map(async (m) => {
        try {
          const { error } = await resend.emails.send(message(m.to, m.subject, m.html, m.userId));
          if (error) return { userId: m.userId, to: m.to, ok: false, error: error.message };
          return { userId: m.userId, to: m.to, ok: true };
        } catch (err) {
          return { userId: m.userId, to: m.to, ok: false, error: err instanceof Error ? err.message : "Send failed" };
        }
      })
    );
    results.push(...settled);
    if (i + 4 < messages.length) await new Promise((r) => setTimeout(r, 1100));
  }
  return results;
}
