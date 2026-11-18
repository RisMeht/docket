/**
 * A class name a person would say, from the long ones Canvas often has:
 * "HIST101A - History 9 - World to 1500 A - 6 - Block 5" → "History 9",
 * "CS280 - Computer Vision - Fall" → "Computer Vision",
 * "English 9 | Blocks 6, 7, 8" → "English 9". Names without those
 * separators ("AP Biology", "CHEM101 Fall 2026") are left as they are.
 */
export function friendlyCourseName(code: string | null | undefined, name: string): string {
  const source = (code ?? name).trim();
  const parts = source.split(/\s+[-|–—]\s+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 1) return source;
  const looksLikeCode = (p: string) => /^[A-Z]{2,}[A-Z0-9-]*\d[A-Z0-9-]*$/.test(p);
  const pick = parts.find((p) => p.length >= 3 && /[a-z]/.test(p) && !looksLikeCode(p));
  return pick ?? parts[0];
}
