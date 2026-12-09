/*
 * Reads a Canvas Calendar Feed (.ics) into the same shapes the Canvas API
 * gives, so the normal sync (upsertCoursesAndAssignments) can store it.
 *
 * Canvas writes each assignment as a VEVENT with
 *   UID:event-assignment-<assignment id>   (or event-assignment-override-<id>)
 *   SUMMARY:<assignment name> [<class>]
 *   URL:https://<school>/calendar?include_contexts=course_<course id>…#assignment_<id>
 *       (older Canvas: https://<school>/courses/<id>/assignments/<id>)
 *   DTSTART: the due time, or a plain date for work due at 11:59pm.
 * Course calendar events are UID:event-calendar-event-<id>.
 *
 * The ids are Canvas's real ids, so upgrading to a token later updates the
 * same rows instead of making duplicates.
 */
import ical, { type ParameterValue } from "node-ical";
import { DateTime } from "luxon";
import type { CanvasAssignment, CanvasCalendarEvent, CanvasCourse } from "@/lib/canvas/client";

export interface FeedImport {
  courses: CanvasCourse[];
  assignmentsByCourse: Map<number, CanvasAssignment[]>;
  events: CanvasCalendarEvent[];
}

function text(v: ParameterValue | undefined | null): string | null {
  if (v == null) return null;
  return (typeof v === "string" ? v : v.val)?.trim() || null;
}

/** "Lab write-up [CHEM 2]" → ["Lab write-up", "CHEM 2"]. */
export function splitSummary(summary: string): [string, string | null] {
  const m = /^(.*\S)\s*\[([^\]]+)\]\s*$/.exec(summary.trim());
  return m ? [m[1], m[2].trim()] : [summary.trim(), null];
}

/** Course and assignment ids from an event's UID and URL. */
export function idsFromEvent(uid: string | null, url: string | null): { courseId: number | null; assignmentId: number | null; eventId: number | null } {
  const course = url ? /(?:include_contexts=course_|\/courses\/)(\d+)/.exec(url)?.[1] : undefined;
  const fromUrl = url ? /(?:#assignment_|\/assignments\/)(\d+)/.exec(url)?.[1] : undefined;
  const plain = uid ? /^event-assignment-(\d+)$/.exec(uid)?.[1] : undefined;
  const event = uid ? /^event-calendar-event-(\d+)$/.exec(uid)?.[1] : undefined;
  const isAssignment = !!uid && uid.startsWith("event-assignment");
  return {
    courseId: course ? Number(course) : null,
    assignmentId: isAssignment ? Number(fromUrl ?? plain ?? NaN) || null : null,
    eventId: event ? Number(event) : null,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** A due date as an instant. Canvas writes 11:59pm work as a plain date,
 * which means 11:59pm in the student's own time zone. */
function dueInstant(d: Date & { dateOnly?: boolean }, timezone: string): Date {
  if (!d.dateOnly) return d;
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const local = DateTime.fromISO(`${day}T23:59:00`, { zone: timezone });
  return (local.isValid ? local : DateTime.fromISO(`${day}T23:59:00`, { zone: "America/New_York" })).toJSDate();
}

/** Every class, assignment and class event in a Canvas feed. */
export function parseCanvasFeed(raw: string, opts: { host: string; timezone: string }): FeedImport {
  const body = raw.replace(/^﻿/, "");
  if (!/BEGIN:VCALENDAR/i.test(body.slice(0, 2000))) throw new Error("not a calendar");
  const data = ical.parseICS(body);
  const courseNames = new Map<number, string>();
  const byCourse = new Map<number, Map<number, CanvasAssignment>>();
  const events: CanvasCalendarEvent[] = [];

  for (const key of Object.keys(data)) {
    const e = data[key];
    if (!e || e.type !== "VEVENT") continue;
    const start = e.start as (Date & { dateOnly?: boolean }) | undefined;
    if (!(start instanceof Date) || Number.isNaN(start.getTime())) continue;
    const uid = text(e.uid as ParameterValue) ?? key;
    const url = text((e as { url?: ParameterValue }).url);
    const { courseId, assignmentId, eventId } = idsFromEvent(uid, url);
    const [title, label] = splitSummary(text(e.summary) ?? "Untitled");
    if (courseId && label && !courseNames.has(courseId)) courseNames.set(courseId, label);
    const description = text(e.description)?.slice(0, 4000) ?? null;

    if (assignmentId && courseId) {
      const list = byCourse.get(courseId) ?? new Map<number, CanvasAssignment>();
      byCourse.set(courseId, list);
      const due = dueInstant(start, opts.timezone).toISOString();
      // An override (a different due date for this student) replaces the
      // assignment's own date: it's the one that applies to them.
      if (list.has(assignmentId) && !uid.startsWith("event-assignment-override")) continue;
      list.set(assignmentId, {
        id: assignmentId,
        name: title,
        description,
        due_at: due,
        lock_at: null,
        unlock_at: null,
        points_possible: null,
        html_url: `https://${opts.host}/courses/${courseId}/assignments/${assignmentId}`,
        // The feed doesn't say how work is handed in, so nothing here asks
        // for a Canvas submission; students check work off themselves.
        submission_types: [],
        workflow_state: "published",
        updated_at: "",
      });
    } else if (eventId && courseId) {
      const allDay = Boolean(start.dateOnly);
      const end = e.end instanceof Date && !Number.isNaN(e.end.getTime()) ? (e.end as Date & { dateOnly?: boolean }) : null;
      const iso = (d: Date & { dateOnly?: boolean }) => (d.dateOnly ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00:00.000Z` : d.toISOString());
      events.push({
        id: eventId,
        title,
        description,
        start_at: iso(start),
        end_at: end ? iso(end) : null,
        all_day: allDay,
        location_name: text(e.location),
        html_url: url,
        context_code: `course_${courseId}`,
        context_name: label,
        workflow_state: "active",
      });
    }
  }

  const ids = new Set<number>([...byCourse.keys(), ...events.map((ev) => Number(ev.context_code?.slice(7)))].filter(Boolean));
  const courses: CanvasCourse[] = [...ids].map((id) => {
    const name = courseNames.get(id) ?? `Class ${id}`;
    return { id, name, course_code: name, workflow_state: "available" };
  });
  const assignmentsByCourse = new Map<number, CanvasAssignment[]>([...ids].map((id) => [id, [...(byCourse.get(id)?.values() ?? [])]]));
  return { courses, assignmentsByCourse, events };
}

/** The first import skips work that was due before today: the feed can't
 * say what was turned in, so old work would all look missing. Work Docket
 * already has stays (so nothing the student starred or noted disappears). */
export function keepForImport(a: CanvasAssignment, opts: { since: Date; known: Set<string> }): boolean {
  if (opts.known.has(String(a.id))) return true;
  return !a.due_at || new Date(a.due_at).getTime() >= opts.since.getTime();
}
