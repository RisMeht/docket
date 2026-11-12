import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { classifyAssignment } from "@/lib/status";
import { sendEmailBatch } from "@/lib/email";
import { shell, p, button, stats, itemList, bullets, callout, textToHtml, esc, type EmailItem } from "@/lib/email-templates";

export const TEMPLATES = {
  day_ahead: { label: "Looking ahead (assignments)", personal: true },
  weekly: { label: "Weekly summary", personal: true },
  winback: { label: "Still using Docket?", personal: true },
  whats_new: { label: "What's new / updates", personal: false },
  promo: { label: "Feature promo", personal: false },
  canvas_reconnect: { label: "Canvas connection needs a refresh", personal: true },
  custom: { label: "Custom message", personal: false },
} as const;
export type TemplateId = keyof typeof TEMPLATES;

export interface TemplateFields {
  subject?: string;
  message?: string;
  items?: string[];
  ctaLabel?: string;
  ctaUrl?: string;
}

type Recipient = {
  id: string;
  name: string;
  email: string;
  notificationEmail: string | null;
  timezone: string;
};

/** Canvas-login accounts carry a synthetic @docket.local address that
 * can't receive mail; they only get email once they set a real one. */
export function deliverableAddress(u: { email: string; notificationEmail: string | null }): string | null {
  if (u.notificationEmail) return u.notificationEmail;
  return u.email.endsWith("@docket.local") ? null : u.email;
}

const firstName = (n: string) => n.split(" ")[0] || "there";

async function loadAssignments(user: Recipient) {
  if (user.id.startsWith("extra:")) return [];
  const rows = await prisma.assignment.findMany({
    where: { userId: user.id, deletedAt: null, hidden: false, course: { isActive: true, archived: false } },
    include: { course: { select: { name: true, courseCode: true, color: true } } },
  });
  const now = new Date();
  return rows.map((a) => ({
    ...a,
    status: classifyAssignment(
      {
        dueAt: a.dueAt,
        submissionTypes: JSON.parse(a.submissionTypes || "[]"),
        submissionStatus: a.submissionStatus,
        excused: a.excused,
        missingFlag: a.missingFlag,
        completedOverride: a.completedOverride,
      },
      user.timezone,
      now
    ),
  }));
}

type Loaded = Awaited<ReturnType<typeof loadAssignments>>[number];

function toItem(a: Loaded, tz: string, tag?: EmailItem["tag"]): EmailItem {
  const due = a.dueAt ? DateTime.fromJSDate(a.dueAt).setZone(tz) : null;
  return {
    name: a.name,
    course: a.course.courseCode ?? a.course.name,
    color: a.course.color,
    when: due ? due.toFormat(due.hasSame(DateTime.now().setZone(tz), "day") ? "h:mm a" : "EEE, MMM d · h:mm a") : "No due date",
    url: null,
    tag,
  };
}

const byDue = (a: Loaded, b: Loaded) => (a.dueAt?.getTime() ?? 0) - (b.dueAt?.getTime() ?? 0);

async function dayAhead(user: Recipient, appUrl: string, requireContent: boolean) {
  const tz = user.timezone;
  const all = await loadAssignments(user);
  const now = DateTime.now().setZone(tz);
  const active = all.filter((a) => a.status !== "completed" && a.status !== "excused");
  const dueToday = active.filter((a) => a.status === "due_today").sort(byDue);
  const tomorrow = active.filter((a) => a.dueAt && DateTime.fromJSDate(a.dueAt).setZone(tz).hasSame(now.plus({ days: 1 }), "day")).sort(byDue);
  const week = active
    .filter((a) => {
      if (!a.dueAt) return false;
      const d = DateTime.fromJSDate(a.dueAt).setZone(tz);
      return d > now.plus({ days: 1 }).endOf("day") && d <= now.plus({ days: 7 }).endOf("day");
    })
    .sort(byDue);
  const missing = active.filter((a) => a.status === "missing" || a.status === "overdue").sort(byDue);
  const total = dueToday.length + tomorrow.length + week.length + missing.length;
  // The automatic daily email only goes out when something is due today or
  // tomorrow. The same missing list every morning reads as nagging, and
  // ignored mail is what gets a sender filed as spam.
  if (requireContent && dueToday.length + tomorrow.length === 0) return null;

  // The date keeps each day's email in its own Gmail conversation instead
  // of piling onto an older one with the same subject.
  const summary =
    dueToday.length > 0
      ? `${dueToday.length} due today${missing.length ? ` · ${missing.length} missing` : ""}`
      : tomorrow.length > 0
        ? `${tomorrow.length} due tomorrow`
        : total > 0
          ? `${week.length + missing.length} to keep an eye on this week`
          : "You're all clear";
  const subject = `${now.toFormat("EEE, MMM d")} · ${summary}`;

  const first = esc(firstName(user.name));
  const subtitle =
    total === 0
      ? `Nothing due this week and nothing missing, ${first}. Enjoy it.`
      : dueToday.length
        ? `Morning, ${first}. ${dueToday.length} thing${dueToday.length === 1 ? "" : "s"} due today. Here's the plan.`
        : `Morning, ${first}. Nothing due today, so here's what's coming.`;
  const body =
    stats([
      { value: dueToday.length, label: "Due today", color: "#2563eb" },
      { value: tomorrow.length + week.length, label: "Rest of week", color: "#7c3aed" },
      { value: missing.length, label: "Missing", color: missing.length ? "#dc2626" : "#cbd5e1" },
    ]) +
    (missing.length ? callout(`<b>${missing.length} missing</b> ${missing.length === 1 ? "assignment is" : "assignments are"} still open. Turning in late usually beats a zero.`, "#dc2626") : "") +
    itemList("Due today", dueToday.map((a) => toItem(a, tz)), "#2563eb") +
    itemList("Tomorrow", tomorrow.map((a) => toItem(a, tz)), "#7c3aed") +
    itemList("Later this week", week.slice(0, 8).map((a) => toItem(a, tz)), undefined, week.length) +
    itemList("Missing", missing.slice(0, 5).map((a) => toItem(a, tz, { label: "Missing", color: "#dc2626" })), "#dc2626", missing.length) +
    button("Open today in Docket", `${appUrl}/today`);

  return {
    subject,
    html: shell({ preheader: subject, eyebrow: now.toFormat("EEEE, MMM d"), title: total ? "Your day ahead" : "You're all clear", subtitle, body, appUrl }),
  };
}

async function weekly(user: Recipient, appUrl: string) {
  const tz = user.timezone;
  const all = await loadAssignments(user);
  const now = DateTime.now().setZone(tz);
  const weekAgo = now.minus({ days: 7 }).toJSDate();
  const done = all.filter((a) => a.status === "completed" && ((a.completedAt && a.completedAt >= weekAgo) || (a.submittedAt && a.submittedAt >= weekAgo)));
  const active = all.filter((a) => a.status !== "completed" && a.status !== "excused");
  const missing = active.filter((a) => a.status === "missing" || a.status === "overdue");
  const next = active
    .filter((a) => a.dueAt && DateTime.fromJSDate(a.dueAt).setZone(tz) >= now.startOf("day") && DateTime.fromJSDate(a.dueAt).setZone(tz) <= now.plus({ days: 7 }).endOf("day"))
    .sort(byDue);
  const minutes = await prisma.userActivityDay.aggregate({
    where: { userId: user.id, day: { gte: now.minus({ days: 7 }).toISODate() ?? "" } },
    _sum: { activeMinutes: true },
  });
  const busiest = Object.entries(
    next.reduce<Record<string, number>>((acc, a) => {
      const k = DateTime.fromJSDate(a.dueAt!).setZone(tz).toFormat("cccc");
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1])[0];

  const subject = `Week of ${now.startOf("week").toFormat("MMM d")} · ${done.length} done, ${next.length} coming up`;
  const first = esc(firstName(user.name));
  const subtitle = done.length ? `${done.length} done last week, ${first}. Nice work. Here's what's next.` : `Hi ${first}. Here's your week at a glance.`;
  const body =
    stats([
      { value: done.length, label: "Done last week", color: "#16a34a" },
      { value: next.length, label: "Due this week", color: "#2563eb" },
      { value: missing.length, label: "Missing", color: missing.length ? "#dc2626" : "#cbd5e1" },
    ]) +
    (busiest && busiest[1] > 1 ? callout(`Heads up: <b>${busiest[0]}</b> is your busiest day, with ${busiest[1]} things due.`, "#7c3aed") : "") +
    (minutes._sum.activeMinutes ? p(`You spent <b style="color:#0f172a;">${minutes._sum.activeMinutes} minutes</b> planning in Docket this week.`) : "") +
    itemList("The week ahead", next.slice(0, 10).map((a) => toItem(a, tz)), "#2563eb", next.length) +
    itemList("Missing", missing.slice(0, 5).map((a) => toItem(a, tz, { label: "Missing", color: "#dc2626" })), "#dc2626", missing.length) +
    itemList("Finished last week", done.slice(0, 5).map((a) => toItem(a, tz, { label: "Done", color: "#16a34a" })), "#16a34a", done.length) +
    button("Plan your week", `${appUrl}/upcoming`, "#7c3aed");
  return { subject, html: shell({ preheader: subject, eyebrow: "Weekly summary", title: "Your week in Docket", subtitle, body, appUrl, accent: "#7c3aed" }) };
}

async function winback(user: Recipient, appUrl: string, f: TemplateFields) {
  const all = await loadAssignments(user);
  const upcoming = all.filter((a) => a.status === "upcoming" || a.status === "due_today").length;
  const missing = all.filter((a) => a.status === "missing").length;
  const subject = f.subject || "Still using Docket? Your planner misses you";
  const body =
    p(`Hi ${esc(firstName(user.name))}, it's been a little while. Your Canvas work kept moving while you were away:`) +
    stats([
      { value: upcoming, label: "Coming up", color: "#1b76d0" },
      { value: missing, label: "Missing", color: missing ? "#d93025" : "#9b9a97" },
    ]) +
    (f.message ? textToHtml(f.message) : p("Docket is still syncing everything for you. One look is all it takes to know exactly where you stand.")) +
    button(f.ctaLabel || "Jump back in", f.ctaUrl || `${appUrl}/today`);
  return { subject, html: shell({ preheader: "Here's what's waiting for you", eyebrow: "We saved your spot", title: "Welcome back?", body, appUrl }) };
}

function whatsNew(user: Recipient, appUrl: string, f: TemplateFields) {
  const subject = f.subject || "What's new in Docket";
  const body =
    p(`Hi ${esc(firstName(user.name))}, we've been busy. Here's what just landed:`) +
    bullets(f.items?.length ? f.items : ["A fresh new look", "Faster syncing with Canvas"]) +
    (f.message ? textToHtml(f.message) : "") +
    button(f.ctaLabel || "See what's new", f.ctaUrl || `${appUrl}/inbox`);
  return { subject, html: shell({ preheader: f.items?.[0] ?? "New in Docket", eyebrow: "Product update", title: "Fresh in Docket", body, appUrl, accent: "#16a34a" }) };
}

function promo(user: Recipient, appUrl: string, f: TemplateFields) {
  const subject = f.subject || "5 ways to get more out of Docket";
  const body =
    p(`Hi ${esc(firstName(user.name))}, a few things students love about Docket that you might not have tried yet:`) +
    bullets(
      f.items?.length
        ? f.items
        : [
            "Submit files straight to Canvas from any assignment",
            "Star and prioritize what matters most this week",
            "See Google, Outlook or Apple calendar events next to your due dates",
            "Get an AI summary of long assignment instructions",
            "Pick a living theme: Ocean, Forest, Aurora, or your own photo",
          ]
    ) +
    (f.message ? textToHtml(f.message) : "") +
    button(f.ctaLabel || "Try it now", f.ctaUrl || `${appUrl}/today`);
  return { subject, html: shell({ preheader: "Little features, big difference", eyebrow: "Tips & tricks", title: "Get more out of Docket", body, appUrl, accent: "#e5484d" }) };
}

async function canvasReconnect(user: Recipient, appUrl: string, f: TemplateFields) {
  const conn = await prisma.canvasConnection.findUnique({ where: { userId: user.id }, select: { lastSyncedAt: true, lastSyncError: true } });
  const last = conn?.lastSyncedAt ? DateTime.fromJSDate(conn.lastSyncedAt).setZone(user.timezone).toFormat("MMM d 'at' h:mm a") : null;
  const subject = f.subject || "Your Docket and Canvas sync has paused";
  const body =
    p(
      `Hi ${esc(firstName(user.name))}, Docket ${last ? `last synced with Canvas on <b style="color:#1f1e1b;">${last}</b>` : "hasn't been able to sync with Canvas"}. Until it syncs again, new assignments and grades won't show up in Docket.`
    ) +
    (f.message ? textToHtml(f.message) : "") +
    p("To fix it, open Docket and go to Settings, then Canvas. It takes about a minute.") +
    button(f.ctaLabel || "Open Docket settings", f.ctaUrl || `${appUrl}/settings`, "#d97706");
  return { subject, html: shell({ preheader: "Keep your assignments in sync", eyebrow: "Canvas connection", title: "Let's get you synced again", body, appUrl, accent: "#d97706" }) };
}

function custom(user: Recipient, appUrl: string, f: TemplateFields) {
  const subject = f.subject || "A note from Docket";
  const body =
    p(`Hi ${esc(firstName(user.name))},`) +
    textToHtml(f.message || "") +
    (f.ctaUrl ? button(f.ctaLabel || "Open Docket", f.ctaUrl) : "");
  return { subject, html: shell({ preheader: (f.message || subject).slice(0, 90), eyebrow: "From the Docket team", title: subject, body, appUrl }) };
}

/** Builds one email for one user. Returns null when there's nothing worth
 * sending (only possible for day_ahead with requireContent). */
export async function buildEmail(
  template: TemplateId,
  user: Recipient,
  appUrl: string,
  fields: TemplateFields = {},
  requireContent = false
): Promise<{ subject: string; html: string } | null> {
  const built = await (async () => {
    switch (template) {
      case "day_ahead":
        return dayAhead(user, appUrl, requireContent);
      case "weekly":
        return weekly(user, appUrl);
      case "winback":
        return winback(user, appUrl, fields);
      case "whats_new":
        return whatsNew(user, appUrl, fields);
      case "promo":
        return promo(user, appUrl, fields);
      case "canvas_reconnect":
        return canvasReconnect(user, appUrl, fields);
      case "custom":
        return custom(user, appUrl, fields);
    }
  })();
  if (built && fields.subject && template !== "day_ahead" && template !== "weekly") built.subject = fields.subject;
  return built;
}

export const RECIPIENT_SELECT = { id: true, name: true, email: true, notificationEmail: true, timezone: true } as const;

export interface RecipientResult {
  userId: string;
  name: string;
  to: string | null;
  ok: boolean;
  error?: string;
}

/** Builds and sends a template to many users, one email each, and reports
 * the outcome per recipient. Only users with no address at all are
 * skipped (nothing to send to). */
export async function sendTemplateToUsers(
  template: TemplateId,
  users: Recipient[],
  appUrl: string,
  fields: TemplateFields = {},
  requireContent = false
) {
  const messages: { to: string; subject: string; html: string; userId: string }[] = [];
  const results: RecipientResult[] = [];
  const names = new Map(users.map((u) => [u.id, u.name]));
  for (const u of users) {
    const to = deliverableAddress(u);
    if (!to) {
      results.push({ userId: u.id, name: u.name, to: null, ok: false, error: "No email address on file" });
      continue;
    }
    const built = await buildEmail(template, u, appUrl, fields, requireContent);
    if (!built) {
      results.push({ userId: u.id, name: u.name, to, ok: false, error: "Nothing to send" });
      continue;
    }
    messages.push({ to, ...built, userId: u.id });
  }
  for (const r of await sendEmailBatch(messages)) results.push({ ...r, name: names.get(r.userId) ?? "" });
  const sentUserIds = results.filter((r) => r.ok).map((r) => r.userId);
  return { sent: sentUserIds.length, skipped: results.length - sentUserIds.length, sentUserIds, results };
}
