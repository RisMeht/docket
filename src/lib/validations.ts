import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  timezone: z.string().min(1).max(100).default("America/New_York"),
  ref: z.string().trim().max(200).optional(),
  // Clickwrap: the web form sends true once the agreement box is ticked.
  // Optional so older clients (the iPhone app) can still sign up; those
  // accounts are asked to accept on their first visit to the planner.
  acceptTerms: z.boolean().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const canvasConnectSchema = z.object({
  baseUrl: z.string().trim().min(4, "Enter your Canvas URL"),
  token: z.string().trim().min(10, "That doesn't look like a valid access token"),
  /** The expiry date the student picked in Canvas (YYYY-MM-DD), so Docket
   * can warn before the token stops working. */
  expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  /** Answer as soon as the key is saved and sync after the response (the
   * extension and the new connect flow, which watch /api/canvas/progress). */
  background: z.boolean().optional(),
});

export const workspaceCreateSchema = z.object({
  label: z.string().trim().min(1, "Give this workspace a name").max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

export const workspaceAppearanceSchema = z
  .object({
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
    logo: z
      .string()
      .max(120_000, "That logo is too big")
      .regex(/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/, "Logo must be an image")
      .nullable()
      .optional(),
    scene: z.string().regex(/^[a-z-]{1,24}$/).nullable().optional(),
    shortName: z.string().trim().max(12).nullable().optional(),
  })
  .strict();

export const workspaceUpdateSchema = z
  .object({
    label: z.string().trim().min(1).max(40).optional(),
    appearance: workspaceAppearanceSchema.optional(),
  })
  .strict();

export const workspaceShareSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter an email address"),
});

const priorityEnum = z.enum(["low", "medium", "high"]).nullable();

export const assignmentUpdateSchema = z
  .object({
    starred: z.boolean().optional(),
    priority: priorityEnum.optional(),
    completedOverride: z.boolean().nullable().optional(),
    personalNotes: z.string().max(10_000).nullable().optional(),
    listId: z.string().nullable().optional(),
    reminderAt: z.string().datetime().nullable().optional(),
    hidden: z.boolean().optional(),
    // Kept in the PlanItem table, not on the Assignment row.
    estimateMinutes: z.number().int().min(5).max(24 * 60).nullable().optional(),
    plannedFor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  })
  .strict();

const taskLinkSchema = z.object({ id: z.string().max(40), url: z.string().trim().min(1).max(2000), title: z.string().trim().max(120).nullable().optional() });
const taskLinksSchema = z.array(taskLinkSchema).max(20).nullable().optional();
const taskStatusSchema = z.enum(["doing"]).nullable().optional();

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().max(10_000).nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  priority: priorityEnum.optional(),
  listId: z.string().nullable().optional(),
  starred: z.boolean().optional(),
  subtasks: z.array(z.object({ id: z.string().max(40), title: z.string().trim().max(300), done: z.boolean(), minutes: z.number().int().min(1).max(600).nullable().optional() })).max(50).nullable().optional(),
  courseId: z.string().max(40).nullable().optional(),
  reminderAt: z.string().datetime().nullable().optional(),
  repeat: z.enum(["daily", "weekdays", "weekly", "biweekly", "monthly"]).nullable().optional(),
  estimateMinutes: z.number().int().min(1).max(24 * 60).nullable().optional(),
  links: taskLinksSchema,
  status: taskStatusSchema,
});

export const taskUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(300).optional(),
    description: z.string().max(10_000).nullable().optional(),
    dueAt: z.string().datetime().nullable().optional(),
    completed: z.boolean().optional(),
    starred: z.boolean().optional(),
    priority: priorityEnum.optional(),
    listId: z.string().nullable().optional(),
    subtasks: z.array(z.object({ id: z.string().max(40), title: z.string().trim().max(300), done: z.boolean(), minutes: z.number().int().min(1).max(600).nullable().optional() })).max(50).nullable().optional(),
    courseId: z.string().max(40).nullable().optional(),
    reminderAt: z.string().datetime().nullable().optional(),
    repeat: z.enum(["daily", "weekdays", "weekly", "biweekly", "monthly"]).nullable().optional(),
    estimateMinutes: z.number().int().min(1).max(24 * 60).nullable().optional(),
    addFocusMinutes: z.number().int().min(1).max(600).optional(),
    links: taskLinksSchema,
    status: taskStatusSchema,
  })
  .strict();

export const listCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  icon: z.string().max(50).nullable().optional(),
});

export const listUpdateSchema = listCreateSchema.partial();

export const noteCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().max(50_000).optional(),
  courseId: z.string().nullable().optional(),
  pinned: z.boolean().optional(),
});

export const noteUpdateSchema = noteCreateSchema.partial();

export const userUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    timezone: z.string().min(1).max(100).optional(),
    emailNotificationsEnabled: z.boolean().optional(),
    weeklySummaryEnabled: z.boolean().optional(),
    notificationEmail: z.union([z.string().trim().toLowerCase().email().max(200), z.literal("")]).optional(),
  })
  .strict();

export const courseUpdateSchema = z
  .object({
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    archived: z.boolean().optional(),
    courseCode: z.string().trim().max(20).nullable().optional(),
  })
  .strict();
