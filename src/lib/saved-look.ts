import { z } from "zod";

/*
 * The student's look (light or dark, background scene, accent, paused
 * background and the Customize Docket display settings), saved on their
 * account as well as in the browser. The browser copy is what paints the
 * page; the account copy brings it back in a new browser, or after a
 * browser (like a managed school profile) wipes Docket's saved data.
 * Kept under "look" in the account's settings JSON (User.workspaceEmoji),
 * so it needs no migration. An uploaded custom background isn't saved
 * (too big); a scene of "custom" isn't restored.
 */

// In its own zod-free file so the browser code that reads it doesn't ship zod.
export { LOOK_STORAGE } from "@/lib/look-storage";

export const savedLookSchema = z
  .object({
    theme: z.enum(["light", "dark"]).optional(),
    /** Follow the device's light or dark setting. */
    auto: z.boolean().optional(),
    scene: z.string().regex(/^[a-z-]{1,24}$/).optional(),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
    still: z.boolean().optional(),
    display: z.string().max(2000).optional(),
    /** The Calendar view the student last picked, so it follows them to a
     * new browser (Day until they pick another). */
    calView: z.enum(["day", "week", "month", "list"]).optional(),
  })
  .strict();
export type SavedLook = z.infer<typeof savedLookSchema>;

export function lookFromJson(raw: string | null | undefined): SavedLook | null {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    const parsed = savedLookSchema.safeParse((v as Record<string, unknown>).look);
    return parsed.success && Object.keys(parsed.data).length ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The settings JSON with `look` replaced, other keys untouched. */
export function withLook(raw: string | null | undefined, look: SavedLook): string {
  let v: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? "null");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) v = parsed as Record<string, unknown>;
  } catch {}
  return JSON.stringify({ ...v, look });
}
