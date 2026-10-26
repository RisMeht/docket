/** Canvas's current detail response wins over the last background sync.
 * An explicit empty description is different from an omitted field: teachers
 * can remove instructions, and a failed request must retain the saved copy. */
export type InstructionDetails = {
  description?: string | null;
  discussion_topic?: { message?: string | null } | null;
};

export function resolveAssignmentDescription(saved: string | null | undefined, live?: InstructionDetails): string | null {
  if (typeof live?.description === "string" && live.description.trim()) return live.description;
  if (typeof live?.discussion_topic?.message === "string" && live.discussion_topic.message.trim()) return live.discussion_topic.message;
  if (live && live.description !== undefined) return live.description || null;
  return saved || null;
}
