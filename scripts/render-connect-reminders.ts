/* Writes the two Connect Canvas reminder emails to tmp/ to look at. Sends nothing. */
import { mkdirSync, writeFileSync } from "node:fs";
import { connectReminderEmail } from "../src/lib/connect-reminders";

mkdirSync("tmp", { recursive: true });
for (const kind of ["day1", "day3"] as const) {
  const { subject, html } = connectReminderEmail(kind, "Maya", "https://docketplanner.me", "https://docketplanner.me/api/email/unsubscribe?u=preview");
  writeFileSync(`tmp/connect-reminder-${kind}.html`, html);
  console.log(`${kind}: ${subject} -> tmp/connect-reminder-${kind}.html`);
}
