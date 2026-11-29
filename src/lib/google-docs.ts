import { cookies } from "next/headers";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { refreshGoogleAccessToken } from "@/lib/google-calendar";
import type { DocExportFormat as ExportFormat } from "@/lib/submission-types";

/** Google Docs for submissions. Docket asks only for `drive.file`, Google's
 * narrowest Drive scope: it can see and change the Docs Docket itself
 * creates, and nothing else in the student's Drive.
 *
 * The grant is kept in an encrypted, http-only cookie on this device rather
 * than in the database, so this needs no schema change. Docs are found again
 * through Drive (each carries the Docket assignment id), so a student who
 * connects on a second device still sees the Doc they started. */

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";
const DRIVE = "https://www.googleapis.com/drive/v3";
const SCOPE = "openid email https://www.googleapis.com/auth/drive.file";
const DOC_MIME = "application/vnd.google-apps.document";
const FOLDER_MIME = "application/vnd.google-apps.folder";
export const GOOGLE_DOCS_COOKIE = "docket_gdocs";
/** Google only sends students back to addresses registered on Docket's
 * OAuth client, so Docs reuses the Calendar one (see google-docs-callback). */
export const GOOGLE_DOCS_REDIRECT_PATH = "/api/google-calendar/callback";

/** A Google Docs problem written for students. `reconnect` means the grant
 * is gone and the student needs to connect Google again. */
export class GoogleDocsError extends Error {
  constructor(message: string, public status = 422, public reconnect = false) {
    super(message);
  }
}

export function isGoogleDocsConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function buildGoogleDocsAuthUrl(redirectUri: string, state: string, loginHint?: string): string {
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPE);
  url.searchParams.set("state", state);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("include_granted_scopes", "true");
  // Consent every time guarantees a refresh token; students with a school
  // and a personal account also get to pick which one holds the Doc.
  url.searchParams.set("prompt", "consent select_account");
  if (loginHint) url.searchParams.set("login_hint", loginHint);
  return url.toString();
}

interface Grant {
  /** The Docket user this grant belongs to, so a shared computer never
   * hands one student's Drive to another. */
  u: string;
  e: string;
  r: string;
  a: string;
  x: number;
}

export async function exchangeGoogleDocsCode(code: string, redirectUri: string, userId: string): Promise<Grant> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new GoogleDocsError("Google didn't finish connecting. Try again.");
  const tokens = (await res.json()) as { access_token: string; refresh_token?: string; expires_in: number; scope?: string };
  if (!tokens.scope?.includes("drive.file")) throw new GoogleDocsError("Docket needs permission to create Docs. Connect again and leave that box checked.");
  if (!tokens.refresh_token) throw new GoogleDocsError("Google didn't keep you signed in. Try connecting again.");
  const profile = await fetch(GOOGLE_USERINFO_URL, { headers: { Authorization: `Bearer ${tokens.access_token}` } }).then((r) => (r.ok ? r.json() : {})) as { email?: string };
  return { u: userId, e: profile.email ?? "", r: tokens.refresh_token, a: tokens.access_token, x: Date.now() + tokens.expires_in * 1000 };
}

type CookieStore = Awaited<ReturnType<typeof cookies>>;

export function saveGrant(store: CookieStore, grant: Grant) {
  store.set(GOOGLE_DOCS_COOKIE, encryptSecret(JSON.stringify(grant)), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
  });
}

function readGrant(store: CookieStore, userId: string): Grant | null {
  const raw = store.get(GOOGLE_DOCS_COOKIE)?.value;
  if (!raw) return null;
  try {
    const grant = JSON.parse(decryptSecret(raw)) as Grant;
    return grant.u === userId && grant.r ? grant : null;
  } catch {
    return null;
  }
}

export async function googleDocsStatus(userId: string): Promise<{ configured: boolean; connected: boolean; email: string | null }> {
  if (!isGoogleDocsConfigured()) return { configured: false, connected: false, email: null };
  const grant = readGrant(await cookies(), userId);
  return { configured: true, connected: !!grant, email: grant?.e || null };
}

export async function forgetGoogleDocs() {
  const store = await cookies();
  const raw = store.get(GOOGLE_DOCS_COOKIE)?.value;
  store.delete(GOOGLE_DOCS_COOKIE);
  if (!raw) return;
  try {
    const grant = JSON.parse(decryptSecret(raw)) as Grant;
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(grant.r)}`, { method: "POST" });
  } catch {}
}

/** A working Drive client for this student, refreshing the access token
 * when it's about to run out. */
export async function driveFor(userId: string) {
  if (!isGoogleDocsConfigured()) throw new GoogleDocsError("Google Docs isn't set up on Docket yet.", 503);
  const store = await cookies();
  const grant = readGrant(store, userId);
  if (!grant) throw new GoogleDocsError("Connect Google to use Docs here.", 401, true);
  if (grant.x - Date.now() < 60_000) {
    try {
      const fresh = await refreshGoogleAccessToken(grant.r);
      grant.a = fresh.accessToken;
      grant.x = fresh.expiresAt.getTime();
      saveGrant(store, grant);
    } catch {
      store.delete(GOOGLE_DOCS_COOKIE);
      throw new GoogleDocsError("Google signed Docket out. Connect again to keep going.", 401, true);
    }
  }
  return new Drive(grant.a, grant.e);
}

export interface AssignmentDoc {
  id: string;
  name: string;
  url: string;
  modifiedAt: string;
}

type DriveFile = { id: string; name: string; webViewLink?: string; modifiedTime: string; trashed?: boolean; appProperties?: Record<string, string> };
const FIELDS = "id,name,webViewLink,modifiedTime,trashed,appProperties";

/** Drive's query language quotes with single quotes. */
const q = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

export const EXPORT_FORMATS = {
  pdf: { mime: "application/pdf", ext: "pdf" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx" },
} as const;

export class Drive {
  constructor(private token: string, readonly email: string) {}

  private async call(path: string, init: RequestInit = {}): Promise<Response> {
    const res = await fetch(`${DRIVE}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.token}`, ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
    });
    if (res.status === 401) throw new GoogleDocsError("Google signed Docket out. Connect again to keep going.", 401, true);
    if (res.status === 403) {
      const reason = (await res.clone().json().catch(() => null))?.error?.errors?.[0]?.reason as string | undefined;
      if (reason === "accessNotConfigured" || reason === "SERVICE_DISABLED") throw new GoogleDocsError("Google Docs isn't switched on for Docket yet.", 503);
      if (reason === "insufficientPermissions") throw new GoogleDocsError("Docket needs permission to create Docs. Connect Google again and leave that box checked.", 401, true);
    }
    return res;
  }

  private toDoc(f: DriveFile): AssignmentDoc {
    const url = new URL(f.webViewLink ?? `https://docs.google.com/document/d/${f.id}/edit`);
    // Students often have a school and a personal account: open the one
    // that owns the Doc instead of whichever Google picked last.
    if (this.email) url.searchParams.set("authuser", this.email);
    return { id: f.id, name: f.name, url: url.toString(), modifiedAt: f.modifiedTime };
  }

  /** The newest Doc Docket made for this assignment, if it's still around. */
  async findForAssignment(assignmentId: string): Promise<AssignmentDoc | null> {
    const query = `appProperties has { key='docketAssignment' and value='${q(assignmentId)}' } and mimeType='${DOC_MIME}' and trashed=false`;
    const res = await this.call(`/files?${new URLSearchParams({ q: query, orderBy: "modifiedTime desc", pageSize: "1", fields: `files(${FIELDS})` })}`);
    if (!res.ok) throw new GoogleDocsError("Couldn't reach Google Docs. Try again in a moment.", 502);
    const file = ((await res.json()) as { files?: DriveFile[] }).files?.[0];
    return file ? this.toDoc(file) : null;
  }

  /** One Doc, only if Docket made it for this assignment. */
  async getForAssignment(fileId: string, assignmentId: string): Promise<AssignmentDoc> {
    if (!/^[\w-]{10,200}$/.test(fileId)) throw new GoogleDocsError("That Doc couldn't be found.", 404);
    const res = await this.call(`/files/${fileId}?fields=${FIELDS}`);
    if (res.status === 404) throw new GoogleDocsError("That Doc was deleted or moved out of reach. Create a new one.", 404);
    if (!res.ok) throw new GoogleDocsError("Couldn't reach Google Docs. Try again in a moment.", 502);
    const file = (await res.json()) as DriveFile;
    if (file.trashed) throw new GoogleDocsError("That Doc is in your Google Drive trash. Restore it or create a new one.", 404);
    if (file.appProperties?.docketAssignment !== assignmentId) throw new GoogleDocsError("That Doc belongs to a different assignment.", 404);
    return this.toDoc(file);
  }

  private async folder(): Promise<string | null> {
    const query = `appProperties has { key='docket' and value='folder' } and mimeType='${FOLDER_MIME}' and trashed=false`;
    const found = await this.call(`/files?${new URLSearchParams({ q: query, pageSize: "1", fields: "files(id)" })}`);
    const id = found.ok ? ((await found.json()) as { files?: { id: string }[] }).files?.[0]?.id : undefined;
    if (id) return id;
    const made = await this.call(`/files?fields=id`, { method: "POST", body: JSON.stringify({ name: "Docket", mimeType: FOLDER_MIME, appProperties: { docket: "folder" } }) });
    return made.ok ? ((await made.json()) as { id: string }).id : null;
  }

  /** A new, empty Doc in a "Docket" folder in the student's Drive. */
  async createForAssignment(assignmentId: string, name: string): Promise<AssignmentDoc> {
    const parent = await this.folder();
    const res = await this.call(`/files?fields=${FIELDS}`, {
      method: "POST",
      body: JSON.stringify({ name, mimeType: DOC_MIME, ...(parent ? { parents: [parent] } : {}), appProperties: { docketAssignment: assignmentId } }),
    });
    if (!res.ok) throw new GoogleDocsError("Google Docs couldn't create the Doc. Try again in a moment.", 502);
    return this.toDoc((await res.json()) as DriveFile);
  }

  async export(fileId: string, format: ExportFormat): Promise<Buffer> {
    const res = await this.call(`/files/${fileId}/export?mimeType=${encodeURIComponent(EXPORT_FORMATS[format].mime)}`);
    if (res.status === 403) throw new GoogleDocsError("This Doc is too big for Google to export. In Google Docs, choose File, then Download, and upload that file instead.");
    if (!res.ok) throw new GoogleDocsError("Google Docs couldn't make a copy to turn in. Try again in a moment.", 502);
    return Buffer.from(await res.arrayBuffer());
  }

  async wordCount(fileId: string): Promise<number> {
    const res = await this.call(`/files/${fileId}/export?mimeType=text%2Fplain`);
    if (!res.ok) return 0;
    return countWords(await res.text());
  }

  /** Lets the teacher open the link: anyone with it can view, or, when the
   * school's Google settings forbid that, anyone at the school. Returns who
   * can open it now. */
  async shareForGrading(fileId: string): Promise<"anyone" | "domain"> {
    const share = (body: Record<string, unknown>) =>
      this.call(`/files/${fileId}/permissions?sendNotificationEmail=false`, { method: "POST", body: JSON.stringify({ role: "reader", ...body }) });
    if ((await share({ type: "anyone", allowFileDiscovery: false })).ok) return "anyone";
    const domain = this.email.split("@")[1];
    if (domain && !/^(gmail|googlemail)\.com$/i.test(domain) && (await share({ type: "domain", domain, allowFileDiscovery: false })).ok) return "domain";
    throw new GoogleDocsError("Your Google account won't let Docket share this Doc. Turn it in as a file instead, or change sharing in Google Docs.");
  }
}

export function countWords(text: string): number {
  return text.replace(/﻿/g, "").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}
