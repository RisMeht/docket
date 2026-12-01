import { z } from "zod";
import { RELEASES } from "@/lib/changelog";
import { MARKS, designSchema, type Mark } from "@/lib/broadcast-design";

/* Ready-made messages (in code) and the admin's own saved ones (SiteFlag
   admin:templates). Both open the composer filled in. */

export const TEMPLATES_KEY = "admin:templates";

export type TemplateKind = "popup" | "banner" | "urgent" | "review" | "invite" | "rate" | "note";
export type Group = "ask" | "announce" | "help" | "back" | "grow" | "heads-up";
export const GROUPS: { id: Group; label: string }[] = [
  { id: "ask", label: "Ask" },
  { id: "announce", label: "Announce" },
  { id: "help", label: "Help" },
  { id: "back", label: "Bring back" },
  { id: "grow", label: "Grow" },
  { id: "heads-up", label: "Heads-up" },
];
export const DURATIONS = [
  { id: "1h", label: "1 hour", ms: 3_600_000 },
  { id: "1d", label: "1 day", ms: 86_400_000 },
  { id: "3d", label: "3 days", ms: 3 * 86_400_000 },
  { id: "7d", label: "1 week", ms: 7 * 86_400_000 },
  { id: "none", label: "Until I end it", ms: 0 },
] as const;
export type DurationId = (typeof DURATIONS)[number]["id"];

export type Template = { id: string; group: Group; label: string; hint: string; mark: Mark; kind: TemplateKind; title: string; body: string; ctaLabel: string; cta: string; audience: string; push?: boolean; duration?: DurationId };

const latest = RELEASES[0];
export const BUILT_IN: Template[] = [
  // Ask
  { id: "rate", group: "ask", label: "Rating check-in", hint: "Must rate 1-5 and name a feature", mark: "lightbulb", kind: "rate", title: "Quick check-in: how's Docket?", body: "Rate Docket from 1 to 5 and tell me one feature you wish Docket had. It takes 15 seconds, and the most wanted ideas get built first.", ctaLabel: "", cta: "", audience: "active7", duration: "7d" },
  { id: "review", group: "ask", label: "Ask for a review", hint: "Stars and a comment, skippable", mark: "star", kind: "review", title: "Enjoying Docket?", body: "Tap a star and tell me what you think. It takes 10 seconds and helps me make Docket better for you.", ctaLabel: "", cta: "", audience: "all" },
  { id: "ideas", group: "ask", label: "What should I build?", hint: "Opens the idea form", mark: "lightbulb", kind: "banner", title: "What should I build next?", body: "Tell me one thing you wish Docket did. The most asked-for ideas get built first.", ctaLabel: "Share an idea", cta: "docket:idea", audience: "active7", duration: "3d" },
  { id: "feedback", group: "ask", label: "Ask for feedback", hint: "Opens the bug form", mark: "wrench", kind: "banner", title: "Something bugging you? Tell me", body: "Bugs, ideas, anything. It goes straight to me, and you'll see my answer.", ctaLabel: "Send feedback", cta: "docket:bug", audience: "active7" },
  // Announce
  { id: "release", group: "announce", label: "New release", hint: `What's new in v${latest.version}`, mark: "megaphone", kind: "popup", title: `What's new in Docket ${latest.version}`, body: latest.items.slice(0, 4).map((x) => `• ${x}`).join("\n"), ctaLabel: "See what's new", cta: "docket:updates", audience: "all" },
  { id: "fixed", group: "announce", label: "You asked, I fixed it", hint: "Close the loop on reports", mark: "wrench", kind: "popup", title: "You asked, I fixed it", body: "Thanks to everyone who reported bugs this week. Here's what's fixed:\n• \n• \n• \nKeep them coming.", ctaLabel: "Report another", cta: "docket:bug", audience: "all" },
  { id: "friends", group: "announce", label: "Friends are here", hint: "Friends and buddy streaks", mark: "heart", kind: "popup", title: "Add your friends on Docket", body: "You can now add anyone already on Docket as a friend. Finish something on the same days to build a buddy streak, and you both earn gems at 3, 7, 14 and 30 days. Cheer each other on and see who's having the best week.", ctaLabel: "Find friends", cta: "/friends", audience: "all", push: true },
  { id: "holidays", group: "announce", label: "Happy holidays", hint: "Holidays on Docket, from Dec 1", mark: "gift", kind: "popup", title: "Happy holidays from Docket", body: "Finish work to earn candy canes and spend them in the Winter Market on holiday-only pieces. Open an advent door every day until the 24th, try the new Christmas Eve background, and invite a friend for double gems and a holiday gift for you both.", ctaLabel: "Open Holidays", cta: "/rewards?tab=advent", audience: "all", push: true },
  { id: "shop", group: "announce", label: "New in the shop", hint: "Point at fresh items", mark: "gift", kind: "banner", title: "New in the shop", body: "Fresh pieces just landed. Take a look before they rotate out.", ctaLabel: "Open the shop", cta: "/rewards?tab=browse", audience: "active7", duration: "3d" },
  // Help
  { id: "tip", group: "help", label: "Quick tip", hint: "Point at a feature", mark: "lightbulb", kind: "banner", title: "Tip: ask the assistant to plan your night", body: "Try “what should I do first tonight?”", ctaLabel: "Try it", cta: "docket:assistant", audience: "active7" },
  { id: "finals", group: "help", label: "Finals are coming", hint: "Plan study days for tests", mark: "calendar", kind: "popup", title: "Finals are coming. Let's plan them", body: "Tell Docket when each test is and it spreads short study sessions over the days before, around everything else you have due.", ctaLabel: "Plan my studying", cta: "docket:study", audience: "active7", push: true, duration: "7d" },
  { id: "week", group: "help", label: "Sunday reset", hint: "Look at the week ahead", mark: "calendar", kind: "banner", title: "Sunday reset: see your week", body: "Two minutes now saves a stressful Wednesday. Here's everything due in the next two weeks.", ctaLabel: "See my weeks", cta: "docket:workload", audience: "active7", duration: "1d" },
  { id: "canvas", group: "help", label: "Connect Canvas", hint: "For students without it", mark: "heart", kind: "popup", title: "Bring in your assignments", body: "Connect Canvas once and everything due shows up here automatically.", ctaLabel: "Connect Canvas", cta: "/settings?tab=connections", audience: "no_canvas" },
  { id: "fix", group: "help", label: "Fix your sync", hint: "Canvas sync is broken", mark: "wrench", kind: "banner", title: "Your Canvas connection needs a refresh", body: "Your assignments may be out of date. It takes a minute to fix.", ctaLabel: "Fix it", cta: "/settings?tab=connections", audience: "canvas_stale" },
  // Bring back
  { id: "back", group: "back", label: "Welcome back", hint: "For quiet students", mark: "party", kind: "popup", title: "Good to see you again", body: "A lot has improved while you were away. Take a look.", ctaLabel: "See what's new", cta: "docket:updates", audience: "dormant14" },
  { id: "start", group: "back", label: "Finish setting up", hint: "Signed up, never used it", mark: "book", kind: "popup", title: "Let's get you set up", body: "A two-minute tour shows you where everything is, and Docket does the rest.", ctaLabel: "Start the tour", cta: "docket:tour", audience: "never_used" },
  // Grow
  { id: "invite", group: "grow", label: "Invite push", hint: "Double gems weekend", mark: "gift", kind: "invite", title: "Double gems on every invite this weekend", body: "Bring a friend to Docket and you both get 600 gems instead of 300. 3 friends makes you an Ambassador, and the top 3 inviters this month win prizes.", ctaLabel: "Invite friends", cta: "/invite", audience: "all", push: true },
  // Heads-up
  { id: "maintenance", group: "heads-up", label: "Maintenance", hint: "Urgent heads-up", mark: "info", kind: "urgent", title: "Docket will be down briefly tonight", body: "A short update at 11 pm. Your work is safe.", ctaLabel: "", cta: "", audience: "all", push: true },
  { id: "canvas-down", group: "heads-up", label: "Canvas is having trouble", hint: "When Canvas itself is down", mark: "alert", kind: "banner", title: "Canvas is having trouble right now", body: "New assignments may show up late. Everything already in Docket is safe, and it catches up on its own.", ctaLabel: "", cta: "", audience: "all", duration: "1d" },
];

export const savedTemplateSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(60),
  kind: z.enum(["popup", "banner", "urgent", "review", "invite", "rate", "note"]),
  title: z.string().max(120),
  body: z.string().max(2000),
  ctaLabel: z.string().max(40).default(""),
  cta: z.string().max(500).default(""),
  audience: z.string().max(4000).default("all"),
  push: z.boolean().default(false),
  duration: z.enum(["1h", "1d", "3d", "7d", "none"]).default("1d"),
  design: designSchema.optional(),
  savedAt: z.string().max(40),
});
export type SavedTemplate = z.infer<typeof savedTemplateSchema>;
export const savedTemplatesSchema = z.array(savedTemplateSchema).max(100);

export const isMark = (m: string): m is Mark => (MARKS as readonly string[]).includes(m);
