/*
 * Notecards from an assignment: the pure parts (no database, no AI), kept
 * apart so they're unit-tested in src/test/notecards.test.ts. The route is
 * src/app/api/flashcards/from-assignment/route.ts.
 */

/** Most material sent to the AI for one deck. Long instructions keep their
 * start (where the task and key terms usually are) and the student's own
 * notes keep a share of their own, so neither crowds the other out. */
export const NOTECARD_MAX_CHARS = 12_000;
const NOTES_SHARE = 4_000;
/** Less than this (after tags are stripped) isn't enough to make cards. */
export const NOTECARD_MIN_CHARS = 60;

/** Canvas HTML or rich notes as plain lines. */
export function notecardText(html: string | null | undefined): string {
  return (html ?? "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/li|\/div|\/tr|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  // End on a sentence or line break when there's one near the limit.
  const end = Math.max(cut.lastIndexOf("\n"), cut.lastIndexOf(". "));
  return (end > max * 0.8 ? cut.slice(0, end + 1) : cut).trim();
}

/** What to make cards from, or null when there's too little. */
export function notecardSource(description: string | null | undefined, notes: string | null | undefined): { text: string; trimmed: boolean } | null {
  const instructions = notecardText(description);
  const mine = notecardText(notes);
  if (instructions.length + mine.length < NOTECARD_MIN_CHARS) return null;
  const notesRoom = Math.min(mine.length, instructions ? NOTES_SHARE : NOTECARD_MAX_CHARS);
  const myPart = clip(mine, notesRoom);
  const theirPart = clip(instructions, NOTECARD_MAX_CHARS - myPart.length);
  const parts = [theirPart && `Assignment instructions:\n${theirPart}`, myPart && `My notes:\n${myPart}`].filter(Boolean);
  return { text: parts.join("\n\n"), trimmed: theirPart.length < instructions.length || myPart.length < mine.length };
}

/** One deck per assignment, so a second tap opens the same deck. */
export const assignmentDeckId = (assignmentId: string) => `a-${assignmentId}`.slice(0, 40);
