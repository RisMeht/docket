import { createHmac } from "node:crypto";
import { siteUrl } from "@/lib/site-url";
import { shell, p, button, small, esc } from "@/lib/email-templates";
import { activeProvider, deliver, pacing, PROVIDER_NAMES, type MailKind, type SendOutcome } from "@/lib/email-transport";

/** A real, monitored address reads better to filters than "noreply".
 * Gmail SMTP only sends as its own login, so that always wins there;
 * otherwise EMAIL_FROM. */
function fromAddress(): string {
  if (activeProvider() === "smtp" && process.env.SMTP_USER && !process.env.EMAIL_FROM?.includes(process.env.SMTP_USER)) return `Docket <${process.env.SMTP_USER}>`;
  return process.env.EMAIL_FROM ?? "Docket <onboarding@resend.dev>";
}
const REPLY_TO = process.env.EMAIL_REPLY_TO || undefined;
const APP_URL = siteUrl();

/** Plain-text alternative. Mail without one scores worse with spam and
 * phishing filters, and some clients prefer it. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|title)[\s\S]*?<\/\1>/gi, "")
    .replace(/<div style="display:none[^>]*>[\s\S]*?<\/div>/i, "")
    .replace(/<td data-mark[^>]*>[\s\S]*?<\/td>/i, "")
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

/** Signed, per-user unsubscribe token (no login needed to unsubscribe). */
export function unsubscribeToken(userId: string): string {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "dev").update(`unsub:${userId}`).digest("base64url").slice(0, 32);
}

export function unsubscribeUrl(userId: string): string {
  return `${APP_URL}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubscribeToken(userId)}`;
}

/**
 * School filters (Nueva's Gmail among them) learned to flag any email that
 * links to docketplanner.me. Tested Nov 2026: the same plain note landed in
 * the inbox with no link or a rishaan.app link, and in spam with a
 * docketplanner.me link, whichever service sent it. So links and mentions
 * in the body can go through EMAIL_LINK_HOST instead (a clean domain that
 * redirects to Docket, see src/proxy.ts). Headers keep the real address.
 */
export function viaLinkHost(html: string): string {
  const host = process.env.EMAIL_LINK_HOST?.trim();
  if (!host) return html;
  return html.replace(/(https?:\/\/)?(test\.)?docketplanner\.me/g, (_m, scheme: string | undefined) => `${scheme ? "https://" : ""}${host}`);
}

/** Gmail and Yahoo expect automated mail to support RFC 8058 one-click
 * unsubscribe. Account mail (verify, reset) is mail someone just asked
 * for, so it carries none: an unsubscribe link on a password reset is odd
 * and doesn't help it land. */
function message(to: string, subject: string, html: string, kind: MailKind, userId?: string, unsub?: string) {
  const headers: Record<string, string> = {};
  if (kind === "update") {
    if (userId && !userId.startsWith("extra:")) {
      headers["List-Unsubscribe"] = `<${unsub ?? unsubscribeUrl(userId)}>`;
      headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
    } else if (REPLY_TO) {
      headers["List-Unsubscribe"] = `<mailto:${REPLY_TO}?subject=Unsubscribe>`;
    }
  }
  const body = viaLinkHost(html);
  return { from: fromAddress(), to, subject, html: body, text: htmlToText(body), headers, replyTo: REPLY_TO, kind };
}

export function isEmailConfigured(): boolean {
  return activeProvider() !== null;
}

/** "Postmark", "SMTP (smtp.gmail.com)" and so on, for the admin. */
export function emailProviderLabel(): string | null {
  const p = activeProvider();
  if (!p) return null;
  return p === "smtp" ? `SMTP (${process.env.SMTP_HOST})` : PROVIDER_NAMES[p];
}

/**
 * Best-effort send: with no provider configured (local dev), this logs and
 * no-ops instead of throwing. Nothing that sends email should block the
 * request that triggered it (a signup, a cron run).
 */
export async function sendEmail({ to, subject, html, userId, kind = "update" }: { to: string; subject: string; html: string; userId?: string; kind?: MailKind }): Promise<void> {
  if (!isEmailConfigured()) {
    console.log(`[email] no provider configured, skipping a ${kind} email${userId ? ` for user ${userId}` : ""}`);
    return;
  }
  const r = await deliver(message(to, subject, html, kind, userId));
  if (!r.ok) console.error(`[email] ${kind} email${userId ? ` for user ${userId}` : ""} failed: ${safeError(r.error)}`);
}

/** Error text safe for logs: no addresses. */
export const safeError = (e: string) => e.replace(/[^\s<>"']+@[^\s<>"']+/g, "<address>").slice(0, 200);

/** An update email with its own unsubscribe link, sent the same way as
 * every other Docket email (the active provider and its sender). Logs
 * carry the user id only, never the subject (it holds class names). */
export async function sendUpdateEmail({ to, subject, html, userId, unsubscribe }: { to: string; subject: string; html: string; userId: string; unsubscribe: string }): Promise<SendOutcome> {
  if (!isEmailConfigured()) return { ok: false, error: "Email not configured" };
  const r = await deliver(message(to, subject, html, "update", userId, unsubscribe));
  if (!r.ok) console.error(`[email] update for user ${userId} failed: ${safeError(r.error)}`);
  return r;
}

/* Account emails: short, plain, one button, and the link written out too
 * so it still works if the button is stripped. */
const firstOf = (name: string) => esc(name.split(" ")[0] || "there");

export function verifyEmailHtml(name: string, verifyUrl: string): string {
  return shell({
    preheader: "Confirm your email to finish setting up Docket.",
    title: "Confirm your email",
    body:
      p(`Hi ${firstOf(name)}, thanks for signing up. Confirm this is your email and you can connect Canvas and see every class on one page.`) +
      button("Confirm my email", verifyUrl) +
      small(`Or paste this link into your browser:<br><a href="${verifyUrl}" style="color:#55534e;word-break:break-all;">${esc(verifyUrl)}</a>`) +
      small("The link works for 24 hours. If you didn't sign up for Docket, you can ignore this email."),
    appUrl: APP_URL,
    why: "You're getting this because someone signed up for Docket with this address.",
  });
}

export function resetPasswordHtml(name: string, url: string): string {
  return shell({
    preheader: "Choose a new Docket password.",
    title: "Reset your password",
    body:
      p(`Hi ${firstOf(name)}, someone asked to reset the password on your Docket account. If it was you, choose a new one below. Your other devices will be signed out.`) +
      button("Choose a new password", url) +
      small(`Or paste this link into your browser:<br><a href="${url}" style="color:#55534e;word-break:break-all;">${esc(url)}</a>`) +
      small("The link works once and expires in an hour. If you didn't ask for this, ignore it and nothing changes."),
    appUrl: APP_URL,
    why: "You're getting this because a password reset was requested for your Docket account.",
  });
}

export interface SendResult {
  userId: string;
  to: string;
  ok: boolean;
  error?: string;
}

/** Sends each email individually (never all-or-nothing, where one bad
 * address rejects the whole group), paced to suit the provider. */
export async function sendEmailBatch(messages: { to: string; subject: string; html: string; userId: string }[]): Promise<SendResult[]> {
  const provider = activeProvider();
  if (!provider) {
    console.log(`[email] no provider configured, skipping ${messages.length} emails`);
    return messages.map((m) => ({ userId: m.userId, to: m.to, ok: false, error: "Email not configured" }));
  }
  const { size, pauseMs } = pacing(provider);
  const results: SendResult[] = [];
  for (let i = 0; i < messages.length; i += size) {
    const chunk = messages.slice(i, i + size);
    const settled = await Promise.all(
      chunk.map(async (m) => {
        const r = await deliver(message(m.to, m.subject, m.html, "update", m.userId));
        return r.ok ? { userId: m.userId, to: m.to, ok: true } : { userId: m.userId, to: m.to, ok: false, error: r.error };
      })
    );
    results.push(...settled);
    if (i + size < messages.length) await new Promise((r) => setTimeout(r, pauseMs));
  }
  return results;
}
