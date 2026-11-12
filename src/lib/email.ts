import { createHmac } from "node:crypto";
import { siteUrl } from "@/lib/site-url";
import { Resend } from "resend";
import { shell, p, button, esc } from "@/lib/email-templates";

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

/* Account emails use the same design as everything else Docket sends. */
const firstOf = (name: string) => esc(name.split(" ")[0] || "there");

export function verifyEmailHtml(name: string, verifyUrl: string): string {
  return shell({
    preheader: "Confirm your email to finish setting up Docket.",
    eyebrow: "Welcome",
    title: "One tap and you're in",
    subtitle: `Hi ${firstOf(name)}, confirm this is your email to finish setting up Docket.`,
    body:
      p("Docket puts every class, due date and grade on one page. Confirm your email and you're ready to connect Canvas.") +
      button("Verify my email", verifyUrl) +
      `<p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#94a3b8;">This link expires in 24 hours. If you didn't sign up for Docket, you can ignore this email.</p>`,
    appUrl: APP_URL,
  });
}

export function resetPasswordHtml(name: string, url: string): string {
  return shell({
    preheader: "Choose a new Docket password.",
    eyebrow: "Account",
    title: "Reset your password",
    subtitle: `Hi ${firstOf(name)}, someone asked to reset your Docket password.`,
    body:
      p("If it was you, choose a new one below. Your other devices will be signed out.") +
      button("Choose a new password", url) +
      `<p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#94a3b8;">This link works once and expires in an hour. If you didn't ask for it, ignore this email and nothing changes.</p>`,
    appUrl: APP_URL,
  });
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
