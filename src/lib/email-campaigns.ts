import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { classifyAssignment } from "@/lib/status";
import { sendEmailBatch, unsubscribeUrl } from "@/lib/email";
import { shell, p, button, stats, itemList, bullets, callout, textToHtml, esc, INK, RED, type EmailItem } from "@/lib/email-templates";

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
    // Short enough to sit beside the name on a phone: a time today, a
    // weekday this week, a date otherwise.
    when: !due
      ? "No due date"
      : tag
        ? `Was due ${due.toFormat("MMM d")}`
        : due.hasSame(DateTime.now().setZone(tz), "day")
          ? due.toFormat("h:mm a")
          : due < DateTime.now().setZone(tz).plus({ days: 6 })
            ? due.toFormat("EEE h:mm a")
            : due.toFormat("MMM d"),
    url: null,
    tag: null,
  };
}

const byDue = (a: Loaded, b: Loaded) => (a.dueAt?.getTime() ?? 0) - (b.dueAt?.getTime() ?? 0);

/** Footer bits every update carries: why they got it and a one-click way
 * out. People who can leave easily don't hit "Report spam". */
function frame(user: Recipient, why: string) {
  return { why, unsubscribe: user.id.startsWith("extra:") ? undefined : unsubscribeUrl(user.id) };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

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

  // Subjects read like a person wrote them: what's due, in words, with the
  // day so each morning gets its own conversation in Gmail.
  const lead = dueToday[0] ?? tomorrow[0];
  const subject =
    dueToday.length === 1
      ? `${dueToday[0].name} is due today`
      : dueToday.length > 1
        ? `${dueToday.length} things due today, ${now.toFormat("EEE MMM d")}`
        : tomorrow.length === 1
          ? `${tomorrow[0].name} is due tomorrow`
          : tomorrow.length > 1
            ? `${tomorrow.length} things due tomorrow`
            : total > 0
              ? `Your week ahead, ${now.toFormat("EEE MMM d")}`
              : `Nothing due this week`;

  const first = esc(firstName(user.name));
  const subtitle =
    total === 0
      ? `Nothing due this week and nothing missing, ${first}. Enjoy it.`
      : dueToday.length
        ? `Morning, ${first}. ${plural(dueToday.length, "thing")} due today${tomorrow.length ? ` and ${tomorrow.length} tomorrow` : ""}.`
        : `Morning, ${first}. Nothing due today. Here's what's next.`;
  const body =
    (missing.length ? callout(`<b>${plural(missing.length, "assignment")} still missing.</b> Turning something in late usually beats a zero.`, RED) : "") +
    itemList("Due today", dueToday.map((a) => toItem(a, tz))) +
    itemList("Tomorrow", tomorrow.map((a) => toItem(a, tz))) +
    itemList("Later this week", week.slice(0, 6).map((a) => toItem(a, tz)), undefined, week.length) +
    itemList("Missing", missing.slice(0, 5).map((a) => toItem(a, tz, { label: "Missing", color: RED })), undefined, missing.length) +
    button("Open Docket", `${appUrl}/today`);

  return {
    subject,
    html: shell({
      preheader: lead ? `${lead.name} · ${lead.course.courseCode ?? lead.course.name}` : subtitle.replace(/<[^>]+>/g, ""),
      eyebrow: now.toFormat("EEEE, MMM d"),
      title: total ? (dueToday.length ? "Due today" : "Coming up") : "All clear",
      subtitle,
      hero: total
        ? stats([
            { value: dueToday.length, label: "Due today" },
            { value: tomorrow.length + week.length, label: "Rest of week" },
            { value: missing.length, label: "Missing", color: RED },
          ])
        : undefined,
      body,
      appUrl,
      ...frame(user, "You're getting this because daily emails are on in Docket."),
    }),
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
  const busiest = Object.entries(
    next.reduce<Record<string, number>>((acc, a) => {
      const k = DateTime.fromJSDate(a.dueAt!).setZone(tz).toFormat("cccc");
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1])[0];

  const subject = next.length ? `Your week: ${plural(next.length, "thing")} due${busiest && busiest[1] > 1 ? `, most on ${busiest[0]}` : ""}` : "Your week: nothing due yet";
  const first = esc(firstName(user.name));
  const subtitle = done.length ? `You finished ${plural(done.length, "thing")} last week, ${first}. Here's the week ahead.` : `Hi ${first}, here's the week ahead.`;
  const hero = stats([
    { value: next.length, label: "Due this week" },
    { value: done.length, label: "Done last week" },
    { value: missing.length, label: "Missing", color: RED },
  ]);
  const body =
    (busiest && busiest[1] > 1 ? callout(`<b>${busiest[0]}</b> is your busiest day, with ${busiest[1]} things due. Starting one early helps.`) : "") +
    itemList("This week", next.slice(0, 10).map((a) => toItem(a, tz)), undefined, next.length) +
    itemList("Missing", missing.slice(0, 5).map((a) => toItem(a, tz, { label: "Missing", color: RED })), undefined, missing.length) +
    button("Plan your week", `${appUrl}/upcoming`);
  return {
    subject,
    html: shell({ preheader: subtitle.replace(/<[^>]+>/g, ""), eyebrow: `Week of ${now.startOf("week").toFormat("MMM d")}`, title: "Your week", subtitle, hero, body, appUrl, ...frame(user, "You're getting this because the Sunday summary is on in Docket.") }),
  };
}

async function winback(user: Recipient, appUrl: string, f: TemplateFields) {
  const all = await loadAssignments(user);
  const upcoming = all.filter((a) => a.status === "upcoming" || a.status === "due_today").length;
  const missing = all.filter((a) => a.status === "missing").length;
  const subject = f.subject || (upcoming ? `${plural(upcoming, "assignment")} coming up in Canvas` : "Your Canvas classes, all in one place");
  const body =
    p(`Hi ${esc(firstName(user.name))}, Docket has kept syncing your classes while you were away, so everything is ready when you are.`) +
    (f.message ? textToHtml(f.message) : p("One look is usually enough to know what to do next.")) +
    button(f.ctaLabel || "Open Docket", f.ctaUrl || `${appUrl}/today`);
  return { subject, html: shell({ preheader: `${plural(upcoming, "thing")} coming up, ${missing} missing`, title: "Here's where you stand", hero: stats([{ value: upcoming, label: "Coming up" }, { value: missing, label: "Missing", color: RED }]), body, appUrl, ...frame(user, "You're getting this because you have a Docket account.") }) };
}

function whatsNew(user: Recipient, appUrl: string, f: TemplateFields) {
  const subject = f.subject || "New in Docket";
  const items = f.items?.length ? f.items : ["A fresh new look", "Faster syncing with Canvas"];
  const body =
    p(`Hi ${esc(firstName(user.name))}, here's what changed in Docket:`) +
    bullets(items) +
    (f.message ? textToHtml(f.message) : "") +
    button(f.ctaLabel || "See it in Docket", f.ctaUrl || `${appUrl}/today`);
  return { subject, html: shell({ preheader: items.slice(0, 2).join(", "), title: subject, body, appUrl, ...frame(user, "You're getting this because you have a Docket account.") }) };
}

function promo(user: Recipient, appUrl: string, f: TemplateFields) {
  const subject = f.subject || "A few things you can do in Docket";
  const body =
    p(`Hi ${esc(firstName(user.name))}, a few things in Docket you might not have found yet:`) +
    bullets(
      f.items?.length
        ? f.items
        : [
            "Turn in files to Canvas right from an assignment",
            "Star what matters most this week",
            "See your Google, Outlook or Apple calendar next to due dates",
            "Get a short summary of long assignment instructions",
          ]
    ) +
    (f.message ? textToHtml(f.message) : "") +
    button(f.ctaLabel || "Open Docket", f.ctaUrl || `${appUrl}/today`);
  return { subject, html: shell({ preheader: "Turn in files, star work, see your calendar", title: "Things worth trying", body, appUrl, ...frame(user, "You're getting this because you have a Docket account.") }) };
}

async function canvasReconnect(user: Recipient, appUrl: string, f: TemplateFields) {
  const conn = await prisma.canvasConnection.findUnique({ where: { userId: user.id }, select: { lastSyncedAt: true, lastSyncError: true } });
  const last = conn?.lastSyncedAt ? DateTime.fromJSDate(conn.lastSyncedAt).setZone(user.timezone).toFormat("MMM d 'at' h:mm a") : null;
  const subject = f.subject || "Docket stopped syncing with Canvas";
  const body =
    p(
      `Hi ${esc(firstName(user.name))}, Docket ${last ? `last synced with Canvas on <b style="color:${INK};">${last}</b>` : "hasn't been able to sync with Canvas"}. Until it reconnects, new assignments and grades won't show up.`
    ) +
    (f.message ? textToHtml(f.message) : "") +
    p("Press Reconnect below. Docket opens right to it, and the Docket extension makes a fresh connection in a few seconds.") +
    button(f.ctaLabel || "Reconnect Canvas", f.ctaUrl || `${appUrl}/today?connect=canvas`);
  return { subject, html: shell({ preheader: "Reconnect Canvas to keep your assignments up to date", title: "Reconnect Canvas", body, appUrl, ...frame(user, "You're getting this because your Docket account is linked to Canvas.") }) };
}

function custom(user: Recipient, appUrl: string, f: TemplateFields) {
  const subject = f.subject || "A note from Docket";
  const name = firstName(user.name);
  const body = (name !== "there" ? p(`Hi ${esc(name)},`) : "") + textToHtml(f.message || "") + (f.ctaUrl ? button(f.ctaLabel || "Open Docket", f.ctaUrl) : "");
  return { subject, html: shell({ preheader: (f.message || subject).slice(0, 90), title: subject, body, appUrl, ...frame(user, "You're getting this because you have a Docket account.") }) };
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
