/*
 * Where Docket's email actually goes out from. One small interface, three
 * providers, picked by environment variables:
 *
 *   EMAIL_PROVIDER=smtp      SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS
 *                            (Google Workspace or Gmail with an app password,
 *                            or any SMTP service)
 *   EMAIL_PROVIDER=postmark  POSTMARK_TOKEN, optional POSTMARK_BROADCAST_STREAM
 *   EMAIL_PROVIDER=resend    RESEND_API_KEY
 *
 * Without EMAIL_PROVIDER, the first one that's configured wins in that order.
 *
 * Every provider sends with open and click tracking off. Tracking rewrites
 * links through the provider's own domain and adds a hidden pixel, and links
 * that don't match the sender's domain are one of the things school spam
 * filters weigh most.
 */
import type { Transporter } from "nodemailer";

export type Provider = "smtp" | "postmark" | "resend";

/** "account" is mail someone asked for (verify, reset). "update" is
 * everything else (reminders, summaries, announcements). Postmark keeps
 * the two on separate streams so updates can never hurt account mail. */
export type MailKind = "account" | "update";

export type OutgoingMail = {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
  replyTo?: string;
  kind: MailKind;
};

/** `id` is the provider's message id: proof the provider accepted it. */
export type SendOutcome = { ok: true; id?: string } | { ok: false; error: string };

const has = (...keys: string[]) => keys.every((k) => Boolean(process.env[k]));

export function activeProvider(): Provider | null {
  const want = process.env.EMAIL_PROVIDER?.toLowerCase();
  if (want === "smtp" && has("SMTP_HOST", "SMTP_USER", "SMTP_PASS")) return "smtp";
  if (want === "postmark" && has("POSTMARK_TOKEN")) return "postmark";
  if (want === "resend" && has("RESEND_API_KEY")) return "resend";
  if (has("SMTP_HOST", "SMTP_USER", "SMTP_PASS")) return "smtp";
  if (has("POSTMARK_TOKEN")) return "postmark";
  if (has("RESEND_API_KEY")) return "resend";
  return null;
}

export const PROVIDER_NAMES: Record<Provider, string> = { smtp: "SMTP", postmark: "Postmark", resend: "Resend" };

/** How many sends at once, and the pause between groups, per provider. */
export function pacing(p: Provider): { size: number; pauseMs: number } {
  if (p === "smtp") return { size: 1, pauseMs: 350 };
  if (p === "postmark") return { size: 8, pauseMs: 250 };
  return { size: 4, pauseMs: 1100 };
}

/* ----------------------------------------------------------------- SMTP */

let smtp: Transporter | null = null;
async function smtpTransport(): Promise<Transporter> {
  if (smtp) return smtp;
  const nodemailer = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT || 465);
  smtp = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    pool: true,
    maxConnections: 2,
  });
  return smtp;
}

async function sendSmtp(m: OutgoingMail): Promise<SendOutcome> {
  const t = await smtpTransport();
  const info = await t.sendMail({ from: m.from, to: m.to, subject: m.subject, html: m.html, text: m.text, headers: m.headers, replyTo: m.replyTo });
  if (info.rejected?.length && !info.accepted?.length) return { ok: false, error: `Rejected by ${process.env.SMTP_HOST}` };
  return { ok: true, id: info.messageId };
}

/* ------------------------------------------------------------- Postmark */

async function sendPostmark(m: OutgoingMail): Promise<SendOutcome> {
  const stream = m.kind === "update" ? process.env.POSTMARK_BROADCAST_STREAM || "outbound" : "outbound";
  const res = await fetch("https://api.postmarkapp.com/email", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-Postmark-Server-Token": process.env.POSTMARK_TOKEN! },
    body: JSON.stringify({
      From: m.from,
      To: m.to,
      Subject: m.subject,
      HtmlBody: m.html,
      TextBody: m.text,
      ReplyTo: m.replyTo,
      Headers: Object.entries(m.headers).map(([Name, Value]) => ({ Name, Value })),
      MessageStream: stream,
      TrackOpens: false,
      TrackLinks: "None",
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { Message?: string; MessageID?: string };
  if (res.ok) return { ok: true, id: body.MessageID };
  return { ok: false, error: body.Message ?? `Postmark said ${res.status}` };
}

/* --------------------------------------------------------------- Resend */

async function sendResend(m: OutgoingMail): Promise<SendOutcome> {
  const { Resend } = await import("resend");
  const client = new Resend(process.env.RESEND_API_KEY);
  const { data, error } = await client.emails.send({ from: m.from, to: m.to, subject: m.subject, html: m.html, text: m.text, headers: m.headers, ...(m.replyTo ? { replyTo: m.replyTo } : {}) });
  return error ? { ok: false, error: error.message } : { ok: true, id: data?.id };
}

/** Sends through the active provider. Every kind of mail, Canvas emails
 * included, goes the same way: on production that's Gmail SMTP as
 * docketplanner@gmail.com, which lands in school inboxes where a
 * docketplanner.me sender went to spam. */
export async function deliver(m: OutgoingMail): Promise<SendOutcome> {
  const p = activeProvider();
  if (!p) return { ok: false, error: "Email not configured" };
  try {
    if (p === "smtp") return await sendSmtp(m);
    if (p === "postmark") return await sendPostmark(m);
    return await sendResend(m);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Send failed" };
  }
}
