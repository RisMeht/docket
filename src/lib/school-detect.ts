/*
 * Guessing a student's school from their email, so onboarding can show it
 * pre-filled ("Is this your school?") instead of asking them to type.
 * The guess is a search term for /api/canvas/schools, which checks
 * <term>.instructure.com and Canvas's own school search. Pure.
 */

/** Email services that say nothing about the school. */
const PERSONAL = new Set([
  "gmail", "googlemail", "outlook", "hotmail", "live", "msn", "yahoo", "ymail", "icloud", "me", "mac", "aol",
  "proton", "protonmail", "pm", "gmx", "zoho", "fastmail", "hey", "duck", "docket",
]);
/** Parts of a school domain that aren't its name. */
const GENERIC = new Set(["edu", "org", "com", "net", "k12", "us", "school", "schools", "test", "local", "ac", "sch", "uk", "ca", "au", "nz", "in", "co"]);
/** Subdomains schools put in front of their name for student mail. */
const PREFIXES = new Set(["students", "student", "stu", "s", "g", "go", "mail", "my", "alumni", "learners", "learner", "email", "st", "apps"]);
/** US state codes, which sit between the district and k12 ("pusd.k12.ca.us"). */
const STATES = /^(a[klrz]|c[aot]|d[ce]|fl|ga|hi|i[adln]|k[sy]|la|m[adeinost]|n[cdehjmvy]|o[hkr]|pa|ri|s[cd]|t[nx]|ut|v[at]|w[aivy])$/;

/**
 * Email domains whose name points at the wrong Canvas. Seen in real signups
 * (docs/CONNECT_FUNNEL.md): providenceschools.instructure.com is a different
 * district's Canvas, and seq.instructure.com is a state agency in Mexico.
 */
export const KNOWN_CANVAS: Record<string, string> = {
  "providenceschools.org": "providencepsd.instructure.com",
  "seq.org": "sequoia.instructure.com",
};

/** The email's domain, lower case, without a students./stu. prefix. */
export function emailDomain(email?: string | null): string | null {
  const d = email?.split("@")[1]?.trim().toLowerCase();
  if (!d || !d.includes(".")) return null;
  const parts = d.split(".");
  return PREFIXES.has(parts[0]) && parts.length > 2 ? parts.slice(1).join(".") : d;
}

/** A personal mailbox (gmail and friends) says nothing about the school. */
export function personalDomain(domain: string): boolean {
  const parts = domain.split(".");
  return parts.some((p) => PERSONAL.has(p)) && parts.length <= 3;
}

/** "maya@students.nuevaschool.org" → "nuevaschool"; null for gmail and friends. */
export function schoolFromEmail(email?: string | null): string | null {
  const domain = email?.split("@")[1]?.trim().toLowerCase() ?? "";
  if (!domain || !domain.includes(".")) return null;
  const parts = domain.split(".").filter(Boolean);
  if (parts.some((p) => PERSONAL.has(p)) && parts.length <= 3) return null;
  const k12 = parts.includes("k12");
  const named = parts.filter((p, i) => !GENERIC.has(p) && !PREFIXES.has(p) && !(k12 && STATES.test(p) && i > 0));
  const label = named.at(-1) ?? "";
  if (label.length < 3 || PERSONAL.has(label) || !/^[a-z0-9-]+$/.test(label)) return null;
  return label;
}

/** The search to run on the School step: a school picked on the landing
 * page wins, then the Canvas classmates with the same email domain use
 * (`learned`), then a known fix, then the email guess. */
export function schoolSearchFor(picked: string | null | undefined, email: string | null | undefined, learned?: string | null): string | null {
  const p = picked?.trim();
  if (p) return p;
  if (learned) return learned;
  const d = emailDomain(email);
  if (d && KNOWN_CANVAS[d]) return KNOWN_CANVAS[d];
  return schoolFromEmail(email);
}
