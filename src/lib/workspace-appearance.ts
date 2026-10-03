/**
 * A workspace's look: accent colour, optional uploaded logo and the scene it
 * opens with. Stored as JSON in User.workspaceEmoji (the column predates
 * this; older rows hold a bare emoji, which reads as "no settings").
 */
export interface WorkspaceAppearance {
  color?: string;
  logo?: string;
  scene?: string;
  shortName?: string;
}

/** Hand-picked swatches, each a two-stop gradient (light to deep). */
export const WORKSPACE_COLORS: { id: string; name: string; from: string; to: string }[] = [
  { id: "#3b6fe0", name: "Blue", from: "#7aa7ff", to: "#3b6fe0" },
  { id: "#5b5bd6", name: "Indigo", from: "#a3a6ff", to: "#5b5bd6" },
  { id: "#7b55e0", name: "Violet", from: "#c3a6ff", to: "#7b55e0" },
  { id: "#e04f78", name: "Pink", from: "#ff9fb8", to: "#e04f78" },
  { id: "#e5484d", name: "Red", from: "#ff9a8f", to: "#d93a3f" },
  { id: "#e8693a", name: "Orange", from: "#ffb38a", to: "#e8693a" },
  { id: "#d1951f", name: "Gold", from: "#f2cf7a", to: "#d1951f" },
  { id: "#2f9e78", name: "Green", from: "#8fd3b6", to: "#2f9e78" },
  { id: "#2f8fbf", name: "Teal", from: "#9fd8f0", to: "#2f8fbf" },
  { id: "#3d4350", name: "Graphite", from: "#8b93a3", to: "#3d4350" },
];

export const LOGO_MAX_CHARS = 120_000;

export function parseAppearance(raw: string | null | undefined): WorkspaceAppearance {
  if (!raw || raw[0] !== "{") return {};
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const out: WorkspaceAppearance = {};
    if (typeof v.color === "string" && /^#[0-9a-f]{6}$/i.test(v.color)) out.color = v.color;
    if (typeof v.logo === "string" && v.logo.startsWith("data:image/")) out.logo = v.logo;
    if (typeof v.scene === "string" && /^[a-z-]{1,24}$/.test(v.scene)) out.scene = v.scene;
    if (typeof v.shortName === "string" && v.shortName.length <= 12) out.shortName = v.shortName;
    return out;
  } catch {
    return {};
  }
}

/** Manual class-code overrides live beside workspace appearance in the
 * legacy JSON column, avoiding a schema migration while surviving Canvas sync. */
export function courseCodeOverrides(raw: string | null | undefined): Record<string, string> {
  try {
    const value = JSON.parse(raw ?? "null") as { courseCodeOverrides?: unknown };
    if (!value || typeof value.courseCodeOverrides !== "object" || !value.courseCodeOverrides) return {};
    return Object.fromEntries(Object.entries(value.courseCodeOverrides).filter(([k, v]) => typeof k === "string" && typeof v === "string"));
  } catch {
    return {};
  }
}

/** Per-user labels that appear only inside each class's square badge. */
export function classBadgeLabels(raw: string | null | undefined): Record<string, string> {
  try {
    const value = JSON.parse(raw ?? "null") as { classBadgeLabels?: unknown };
    if (!value || typeof value.classBadgeLabels !== "object" || !value.classBadgeLabels || Array.isArray(value.classBadgeLabels)) return {};
    return Object.fromEntries(
      Object.entries(value.classBadgeLabels).filter(([, label]) => typeof label === "string" && label.length <= 20)
    ) as Record<string, string>;
  } catch {
    return {};
  }
}

export function serializeAppearance(a: WorkspaceAppearance): string | null {
  const clean = Object.fromEntries(Object.entries(a).filter(([, v]) => v));
  return Object.keys(clean).length ? JSON.stringify(clean) : null;
}

/** Gradient stops for a colour: a known swatch, or a derived lighter stop. */
export function gradientFor(color: string): [string, string] {
  const sw = WORKSPACE_COLORS.find((c) => c.id.toLowerCase() === color.toLowerCase());
  if (sw) return [sw.from, sw.to];
  return [`color-mix(in srgb, ${color} 55%, white)`, color];
}
