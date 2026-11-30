import { z } from "zod";

/* How an admin message looks to students. Stored per broadcast in
   SiteFlag `bcd:<broadcastId>` (no schema change) and merged into what
   /api/broadcasts returns. Everything is optional: a broadcast without a
   design looks like it always did. */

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

export const designSchema = z.object({
  tone: z.enum(TONES.map((t) => t.id) as [Tone, ...Tone[]]).default("docket"),
  mark: z.enum(MARKS).default("megaphone"),
  /** Pop-ups: a big picture on top, or a compact card. */
  layout: z.enum(["hero", "simple"]).default("hero"),
  /** A short line above the title, like "New in 3.0". */
  eyebrow: z.string().trim().max(40).default(""),
  /** Signed at the bottom, like "Rishaan, who makes Docket". */
  signature: z.string().trim().max(60).default(""),
  /** The admin's own name for it in Sent. Students never see it. */
  label: z.string().trim().max(60).default(""),
});
export type Design = z.infer<typeof designSchema>;
export const DEFAULT_DESIGN: Design = { tone: "docket", mark: "megaphone", layout: "hero", eyebrow: "", signature: "", label: "" };

export const designKey = (broadcastId: string) => `bcd:${broadcastId}`;

export function parseDesign(raw: string | null | undefined): Design {
  if (!raw) return DEFAULT_DESIGN;
  try {
    const r = designSchema.safeParse(JSON.parse(raw));
    return r.success ? r.data : DEFAULT_DESIGN;
  } catch {
    return DEFAULT_DESIGN;
  }
}

/** The colour behind each tone. "docket" follows the student's theme. */
export const TONE_COLOR: Record<Tone, string> = {
  docket: "var(--accent)",
  calm: "#64748b",
  celebrate: "#e8590c",
  headsup: "#d97706",
  important: "#dc2626",
};
