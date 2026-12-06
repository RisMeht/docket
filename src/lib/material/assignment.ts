import type { CanvasConnection } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { notecardText } from "@/lib/notecards";
import { gatherAssignmentMaterial, type MaterialImage } from "@/lib/material/gather";
import { fitMaterial, type Piece } from "@/lib/material/trim";
import type { MaterialReport } from "@/lib/material/summary-line";

/*
 * Server-only. An assignment's instructions, the student's notes and
 * everything the assignment links to, fitted into one AI-sized text. Used
 * by Summarize, Make notecards and the assistant.
 */

export type AssignmentMaterial = {
  assignment: { id: string; name: string; courseId: string };
  text: string;
  trimmed: boolean;
  images: MaterialImage[];
  report: MaterialReport;
  /** Characters of instructions and notes alone (before files). */
  ownChars: number;
};

export async function assignmentMaterial(opts: {
  userId: string;
  assignmentId: string;
  budget: number;
  description?: string | null;
  notes?: string | null;
  vision?: boolean;
  /** Leave out the student's notes (Summarize is about the assignment). */
  withNotes?: boolean;
  connection?: CanvasConnection | null;
}): Promise<AssignmentMaterial | null> {
  const assignment = await prisma.assignment.findUnique({
    where: { id: opts.assignmentId },
    select: { id: true, userId: true, name: true, courseId: true, canvasId: true, description: true, personalNotes: true, submissionTypes: true, course: { select: { canvasId: true } } },
  });
  if (!assignment || assignment.userId !== opts.userId) return null;
  const description = opts.description ?? assignment.description;
  const gathered = await gatherAssignmentMaterial({ userId: opts.userId, assignment, description, vision: opts.vision, connection: opts.connection });
  const instructions = notecardText(description);
  const notes = opts.withNotes === false ? "" : notecardText(opts.notes ?? assignment.personalNotes);
  const pieces: Piece[] = [
    { kind: "description", label: "", text: instructions },
    { kind: "notes", label: "", text: notes },
    ...gathered.pieces,
  ];
  const fit = fitMaterial(pieces, opts.budget);
  return {
    assignment: { id: assignment.id, name: assignment.name, courseId: assignment.courseId },
    text: fit.text,
    trimmed: fit.trimmed,
    images: gathered.images,
    report: gathered.report,
    ownChars: instructions.length + notes.length,
  };
}
