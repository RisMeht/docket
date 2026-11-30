import { z } from "zod";

/* Targeting by what Docket already knows about a student. A rule is
   stored in Broadcast.audience as `rule:<json>` (the column is a plain
   string, so no schema change). Shared by the composer and the server. */

export const ACTIVITY = [
  { id: "any", label: "Anyone" },
  { id: "active1", label: "Active today" },
  { id: "active7", label: "Active this week" },
  { id: "active30", label: "Active this month" },
  { id: "quiet7", label: "Quiet for a week" },
  { id: "quiet14", label: "Quiet for 2 weeks" },
  { id: "quiet30", label: "Quiet for a month" },
  { id: "never", label: "Never opened Docket" },
] as const;
export const JOINED = [
  { id: "any", label: "Any time" },
  { id: "7", label: "In the last week" },
  { id: "30", label: "In the last month" },
  { id: "older30", label: "Over a month ago" },
] as const;
export const CANVAS = [
  { id: "any", label: "Either way" },
  { id: "connected", label: "Connected" },
  { id: "broken", label: "Needs a fix" },
  { id: "none", label: "Not connected" },
] as const;
export const METHOD = [
  { id: "any", label: "Any" },
  { id: "google", label: "Google" },
  { id: "canvas", label: "Canvas" },
  { id: "password", label: "Email and password" },
] as const;

const ids = <T extends readonly { id: string }[]>(a: T) => a.map((x) => x.id) as unknown as [T[number]["id"], ...T[number]["id"][]];

export const ruleSchema = z.object({
  activity: z.enum(ids(ACTIVITY)).default("any"),
  joined: z.enum(ids(JOINED)).default("any"),
  canvas: z.enum(ids(CANVAS)).default("any"),
  method: z.enum(ids(METHOD)).default("any"),
  push: z.boolean().default(false),
});
export type AudienceRule = z.infer<typeof ruleSchema>;
export const EMPTY_RULE: AudienceRule = { activity: "any", joined: "any", canvas: "any", method: "any", push: false };

export const ruleSpec = (r: AudienceRule) => `rule:${JSON.stringify(r)}`;
export function parseRule(spec: string): AudienceRule | null {
  if (!spec.startsWith("rule:")) return null;
  try {
    const r = ruleSchema.safeParse(JSON.parse(spec.slice(5)));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/** "Active this week, joined in the last month, with Canvas connected". */
export function describeRule(r: AudienceRule): string {
  const parts: string[] = [];
  if (r.activity !== "any") parts.push(ACTIVITY.find((x) => x.id === r.activity)!.label.toLowerCase());
  if (r.joined !== "any") parts.push(`joined ${JOINED.find((x) => x.id === r.joined)!.label.toLowerCase()}`);
  if (r.canvas === "connected") parts.push("Canvas connected");
  if (r.canvas === "broken") parts.push("Canvas needs a fix");
  if (r.canvas === "none") parts.push("no Canvas yet");
  if (r.method !== "any") parts.push(`signs in with ${METHOD.find((x) => x.id === r.method)!.label}`);
  if (r.push) parts.push("phone notifications on");
  if (!parts.length) return "Every active student";
  const s = parts.join(", ");
  return s[0].toUpperCase() + s.slice(1);
}
