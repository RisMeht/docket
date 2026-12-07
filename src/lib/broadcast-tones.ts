/* The look options of an admin message (tones and marks), kept free of
   any validation library: students' pages import TONE_COLOR, and pulling
   zod in through here put ~60 KB of it in every page's JavaScript. The
   schema that checks a design lives in broadcast-design.ts. */

export const TONES = [
  { id: "docket", label: "Docket", hint: "The student's own accent" },
  { id: "calm", label: "Calm", hint: "Quiet and neutral" },
  { id: "celebrate", label: "Celebrate", hint: "Warm, for good news" },
  { id: "headsup", label: "Heads-up", hint: "Amber, worth noticing" },
  { id: "important", label: "Important", hint: "Red, for real problems" },
] as const;
export type Tone = (typeof TONES)[number]["id"];

export const MARKS = ["megaphone", "party", "gift", "lightbulb", "wrench", "calendar", "star", "heart", "bell", "book", "flame", "info", "alert"] as const;
export type Mark = (typeof MARKS)[number];

/** The colour behind each tone. "docket" follows the student's theme. */
export const TONE_COLOR: Record<Tone, string> = {
  docket: "var(--accent)",
  calm: "#64748b",
  celebrate: "#e8590c",
  headsup: "#d97706",
  important: "#dc2626",
};
