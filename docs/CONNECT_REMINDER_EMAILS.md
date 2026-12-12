# Connect Canvas reminder emails (drafts, OFF)

Built in 3.15.0, **not sent**. Code: `src/lib/connect-reminders.ts`, sent from the daily
reminders cron (`/api/cron/reminders`) only when Admin > Site > Switches >
"Connect Canvas reminder emails" is on (SiteFlag `connect-reminders`, `everyone: true`).
No test-site or admin default: while it's off, nobody gets them. Owner: Rishaan; decide by 2027-02-01.

Who: active students who signed up 1 to 5 days ago, still have no Canvas connection and
haven't turned off emails. Each email at most once (marked in `workspaceEmoji.connectReminders`
before sending). Unsubscribe link in each. Button opens `/today?connect=canvas` (the connect window).

## Day 1 (24 to 48 hours after signup)
**Subject:** Your Docket planner is still empty
**Preview:** One minute and every class shows up by itself.
**Title:** One step left / Connect Canvas and your planner fills itself.

> Hi Maya, you signed up for Docket yesterday, but your planner is still empty because Canvas isn't connected yet.
>
> It takes about a minute: open Docket, tap Connect Canvas, and say yes in Canvas. Every class, due date, missing assignment and grade comes in by itself.
>
> **[Connect Canvas]**
>
> Docket never sees your Canvas password. School blocks extensions? Docket shows you another way that works.

## Day 3 (72 to 120 hours after signup, last one)
**Subject:** Stuck connecting Canvas?
**Preview:** Three ways to connect, one of them works on every school computer.
**Title:** Stuck on Canvas? / Here's the way that works everywhere.

> Hi Maya, if connecting Canvas didn't work the first time, you're not alone. School computers often block extensions, so Docket has two other ways.
>
> Open Docket on a computer, tap Connect Canvas, and pick the bookmark or the access key. Both take about a minute and work on any school computer.
>
> **[Finish connecting]**
>
> This is the last reminder. Docket never sees your Canvas password.

Rendered previews: `npx tsx scripts/render-connect-reminders.ts` writes both to `tmp/`.
