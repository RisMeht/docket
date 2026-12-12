/*
 * Gentle "finish connecting Canvas" emails: one on day 1 and one on day 3
 * after signup, only to students who still haven't connected Canvas. Built
 * but OFF: the reminders cron sends them only when the "connect-reminders"
 * SiteFlag says everyone: true (no test-site or admin default, because the
 * test site shares the production database). Drafts: docs/CONNECT_REMINDER_EMAILS.md.
 */
import { button, esc, p, shell, small } from "@/lib/email-templates";

export const CONNECT_REMINDER_FLAG = "connect-reminders";
export type ConnectReminder = "day1" | "day3";
const DAY = 86_400_000;

type Sent = Partial<Record<ConnectReminder, number>>;
export function remindersSentOf(raw: string | null | undefined): Sent {
  try {
    const v = (JSON.parse(raw ?? "{}") as { connectReminders?: Sent }).connectReminders;
    return v && typeof v === "object" ? v : {};
  } catch { return {}; }
}
export function withReminderSent(raw: string | null | undefined, kind: ConnectReminder, at: number): string {
  let o: Record<string, unknown> = {};
  try { o = JSON.parse(raw ?? "{}") as Record<string, unknown>; } catch { /* start fresh */ }
  return JSON.stringify({ ...o, connectReminders: { ...remindersSentOf(raw), [kind]: at } });
}

/** Strict: only an explicit everyone: true turns these on. */
export function remindersOn(flagValue: string | null | undefined): boolean {
  try { return (JSON.parse(flagValue ?? "{}") as { everyone?: unknown }).everyone === true; } catch { return false; }
}

/** Which reminder (if any) is due now. Day 1 between 24h and 48h after
 * signup, day 3 between 72h and 120h; never twice, never once connected,
 * never to someone who turned off email or is deactivated. */
export function reminderDue(u: { createdAt: Date; connected: boolean; isActive: boolean; emailOk: boolean; workspaceEmoji: string | null }, now: number): ConnectReminder | null {
  if (u.connected || !u.isActive || !u.emailOk) return null;
  const age = now - u.createdAt.getTime();
  const sent = remindersSentOf(u.workspaceEmoji);
  if (age >= 3 * DAY && age < 5 * DAY && !sent.day3) return "day3";
  if (age >= DAY && age < 2 * DAY && !sent.day1) return "day1";
  return null;
}

export function connectReminderEmail(kind: ConnectReminder, firstName: string | null, appUrl: string, unsubscribe?: string): { subject: string; html: string } {
  const hi = firstName ? `Hi ${esc(firstName)},` : "Hi,";
  const link = `${appUrl}/today?connect=canvas`;
  if (kind === "day1") {
    return {
      subject: "Your Docket planner is still empty",
      html: shell({
        preheader: "One minute and every class shows up by itself.",
        title: "One step left",
        subtitle: "Connect Canvas and your planner fills itself.",
        appUrl,
        why: "You signed up for Docket yesterday and haven't connected Canvas yet.",
        unsubscribe,
        body: [
          p(`${hi} you signed up for Docket yesterday, but your planner is still empty because Canvas isn't connected yet.`),
          p("It takes about a minute: open Docket, tap Connect Canvas, and say yes in Canvas. Every class, due date, missing assignment and grade comes in by itself."),
          button("Connect Canvas", link),
          small("Docket never sees your Canvas password. School blocks extensions? Docket shows you another way that works."),
        ].join(""),
      }),
    };
  }
  return {
    subject: "Stuck connecting Canvas?",
    html: shell({
      preheader: "Three ways to connect, one of them works on every school computer.",
      title: "Stuck on Canvas?",
      subtitle: "Here's the way that works everywhere.",
      appUrl,
      why: "You signed up for Docket a few days ago and Canvas isn't connected yet. This is the last reminder.",
      unsubscribe,
      body: [
        p(`${hi} if connecting Canvas didn't work the first time, you're not alone. School computers often block extensions, so Docket has two other ways.`),
        p("Open Docket on a computer, tap Connect Canvas, and pick the bookmark or the access key. Both take about a minute and work on any school computer."),
        button("Finish connecting", link),
        small("This is the last reminder. Docket never sees your Canvas password."),
      ].join(""),
    }),
  };
}
