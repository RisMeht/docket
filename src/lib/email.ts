import { Resend } from "resend";

const FROM = process.env.EMAIL_FROM ?? "Docket <onboarding@resend.dev>";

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
export async function sendEmail({ to, subject, html }: { to: string; subject: string; html: string }): Promise<void> {
  const resend = getClient();
  if (!resend) {
    console.log(`[email] RESEND_API_KEY not set — skipping "${subject}" to ${to}`);
    return;
  }
  const { error } = await resend.emails.send({ from: FROM, to, subject, html });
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

export function dueReminderHtml(
  name: string,
  items: { name: string; courseName: string; dueLabel: string }[],
  appUrl: string
): string {
  const rows = items
    .map(
      (a) => `<tr>
        <td style="padding:8px 0; font-size:14px; color:#37352f;">${a.name}<br/><span style="font-size:12px; color:#9b9a97;">${a.courseName}</span></td>
        <td style="padding:8px 0; font-size:12px; color:#6b6a67; text-align:right; white-space:nowrap;">${a.dueLabel}</td>
      </tr>`
    )
    .join("");
  return emailShell(
    `${items.length} assignment${items.length === 1 ? "" : "s"} due soon`,
    `<p style="font-size:14px; line-height:1.6; color:#6b6a67; margin:0 0 16px;">
       Hi ${name.split(" ")[0]}, here's what's coming up in the next day:
     </p>
     <table style="width:100%; border-collapse:collapse;">${rows}</table>
     <a href="${appUrl}/today" style="${BUTTON_STYLE} margin-top:20px;">Open Docket</a>`
  );
}
