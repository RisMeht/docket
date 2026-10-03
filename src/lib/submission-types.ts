import { Upload, FileText, HelpCircle, MessageSquare, FileSignature, Link2, Mic, Users, Ban } from "@/components/icons";
import type { LucideIcon } from "@/components/icons";

/** Canvas's raw `submission_types` strings, mapped to something a student
 * can recognize at a glance without knowing Canvas's internal vocabulary. */
const TYPE_META: Record<string, { label: string; icon: LucideIcon }> = {
  online_upload: { label: "File upload", icon: Upload },
  online_text_entry: { label: "Text entry", icon: FileText },
  online_quiz: { label: "Quiz", icon: HelpCircle },
  discussion_topic: { label: "Discussion post", icon: MessageSquare },
  online_url: { label: "URL submission", icon: Link2 },
  media_recording: { label: "Media recording", icon: Mic },
  student_annotation: { label: "Annotation", icon: FileSignature },
  on_paper: { label: "On paper / in class", icon: Users },
  external_tool: { label: "External tool", icon: Link2 },
  wiki_page: { label: "Wiki page", icon: FileText },
  none: { label: "No submission needed", icon: Ban },
  not_graded: { label: "Not graded", icon: Ban },
};

/** Picks one representative type to show when an assignment allows several
 * (Canvas often lists both online_upload and online_text_entry, etc.). */
export function primarySubmissionType(types: string[]): { label: string; icon: LucideIcon } | null {
  if (!Array.isArray(types) || types.length === 0) return null;
  const real = types.find((t) => t !== "none" && t !== "not_graded");
  const key = real ?? types[0];
  return TYPE_META[key] ?? { label: key.replace(/_/g, " "), icon: FileText };
}
