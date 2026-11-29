import { Upload, FileText, HelpCircle, MessageSquare, FileSignature, Link2, Mic, Users, Ban } from "@/components/icons";
import type { LucideIcon } from "@/components/icons";

/** Canvas's raw `submission_types` strings, mapped to something a student
 * can recognize at a glance without knowing Canvas's internal vocabulary.
 * `short` is the noun used when several are listed together. */
const TYPE_META: Record<string, { label: string; short: string; icon: LucideIcon }> = {
  online_upload: { label: "File upload", short: "file upload", icon: Upload },
  online_text_entry: { label: "Text answer", short: "text answer", icon: FileText },
  online_url: { label: "Website link", short: "link", icon: Link2 },
  media_recording: { label: "Audio or video", short: "recording", icon: Mic },
  online_quiz: { label: "Quiz", short: "quiz", icon: HelpCircle },
  discussion_topic: { label: "Discussion post", short: "discussion post", icon: MessageSquare },
  student_annotation: { label: "Annotation", short: "annotation", icon: FileSignature },
  on_paper: { label: "On paper or in class", short: "on paper", icon: Users },
  external_tool: { label: "External tool", short: "external tool", icon: Link2 },
  wiki_page: { label: "Wiki page", short: "wiki page", icon: FileText },
  none: { label: "No submission needed", short: "nothing", icon: Ban },
  not_graded: { label: "Not graded", short: "nothing", icon: Ban },
};

const meta = (t: string) => TYPE_META[t] ?? { label: t.replace(/_/g, " "), short: t.replace(/_/g, " "), icon: FileText };
const real = (types: string[]) => (Array.isArray(types) ? types.filter((t) => t !== "none" && t !== "not_graded") : []);

/** "a, b or c", the way a person would say it. */
export function joinOr(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
}

/** How to turn this in, in one label: the type when there's one, or every
 * accepted type when there are several ("File upload or text answer"), so
 * a list row never implies only one way is allowed. */
export function primarySubmissionType(types: string[]): { label: string; icon: LucideIcon } | null {
  if (!Array.isArray(types) || types.length === 0) return null;
  const list = real(types);
  if (list.length <= 1) return { label: meta(list[0] ?? types[0]).label, icon: meta(list[0] ?? types[0]).icon };
  const words = joinOr(list.map((t) => meta(t).short));
  return { label: words[0].toUpperCase() + words.slice(1), icon: meta(list[0]).icon };
}

/** One type with its article, for a sentence: "a file upload". */
export function submissionPhrase(type: string): string {
  const m = meta(type);
  return `${/^[aeiou]/.test(m.short) ? "an" : "a"} ${m.short}`;
}

/** File extensions as a student reads them: "PDF, DOCX or JPG". */
export function formatExtensions(exts: string[] | null | undefined): string {
  return joinOr((exts ?? []).map((x) => x.replace(/^\./, "").toUpperCase()));
}

/** Whether a file matches the teacher's allowed extensions (any file, when
 * there's no list). Canvas compares extensions without case. */
export function extensionAllowed(name: string, exts: string[] | null | undefined): boolean {
  if (!exts?.length) return true;
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  return exts.some((x) => x.replace(/^\./, "").toLowerCase() === ext);
}

/** The `accept` attribute for the file picker, so it only offers files the
 * teacher takes. */
export function acceptAttr(exts: string[] | null | undefined): string | undefined {
  return exts?.length ? exts.map((x) => `.${x.replace(/^\./, "")}`).join(",") : undefined;
}

export type DocExportFormat = "pdf" | "docx";

/** Which copy of a Google Doc an upload assignment can take. A PDF keeps
 * the layout exactly, so it wins unless the teacher only takes Word files. */
export function docExportFormat(exts: string[] | null | undefined): DocExportFormat | null {
  const allowed = (exts ?? []).map((x) => x.replace(/^\./, "").toLowerCase());
  if (!allowed.length || allowed.includes("pdf")) return "pdf";
  if (allowed.includes("docx")) return "docx";
  return null;
}

/** How a Google Doc can be turned in for this assignment, if at all: as a
 * PDF or Word copy when files are accepted, otherwise as a shared link. */
export function googleDocRoute(types: string[], exts: string[] | null | undefined): { type: "online_upload"; format: DocExportFormat } | { type: "online_url" } | null {
  const format = types.includes("online_upload") ? docExportFormat(exts) : null;
  if (format) return { type: "online_upload", format };
  if (types.includes("online_url")) return { type: "online_url" };
  return null;
}

/** One plain sentence of exactly what the teacher turned on, e.g. "Accepts
 * a file upload (PDF or DOCX) or a text answer." Types Docket can't take
 * itself are named as Canvas-only so nothing is implied that isn't there. */
export function acceptsSentence(types: string[], exts?: string[] | null): string | null {
  const list = real(types);
  if (!list.length) return null;
  const here = ["online_upload", "online_text_entry", "online_url", "media_recording"];
  const phrase = (t: string) => (t === "online_upload" && exts?.length ? `${submissionPhrase(t)} (${formatExtensions(exts)})` : submissionPhrase(t));
  const inDocket = list.filter((t) => here.includes(t));
  const elsewhere = list.filter((t) => !here.includes(t));
  const parts: string[] = [];
  if (inDocket.length) parts.push(`Accepts ${joinOr(inDocket.map(phrase))}.`);
  if (elsewhere.length) parts.push(`${inDocket.length ? "Also takes" : "Takes"} ${joinOr(elsewhere.map(phrase))} on Canvas.`);
  return parts.join(" ");
}
