// Turns Canvas instructions (teacher-written HTML) into calm native text:
// paragraphs, headings and bullets, plus the links and files it points to.

export interface Block {
  kind: "p" | "h" | "li";
  text: string;
}

export interface DocLink {
  label: string;
  url: string;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", bull: "•" };

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export function parseInstructions(html: string | null | undefined): { blocks: Block[]; links: DocLink[] } {
  if (!html) return { blocks: [], links: [] };
  const links: DocLink[] = [];
  const seen = new Set<string>();
  html.replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, url: string, inner: string) => {
    const label = decode(inner.replace(/<[^>]+>/g, "")).trim();
    const clean = decode(url);
    if (/^https?:/i.test(clean) && !seen.has(clean)) {
      seen.add(clean);
      links.push({ label: label || clean, url: clean });
    }
    return "";
  });

  const marked = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<h[1-6][^>]*>/gi, "\u0001H")
    .replace(/<li[^>]*>/gi, "\u0001L")
    .replace(/<\/(p|div|h[1-6]|li|ul|ol|table|tr|blockquote)>/gi, "\u0001P")
    .replace(/<(p|div|ul|ol|table|tr|blockquote)\b[^>]*>/gi, "\u0001P")
    .replace(/<[^>]+>/g, "");

  const blocks: Block[] = [];
  for (const chunk of marked.split("\u0001")) {
    const kind = chunk[0] === "H" ? "h" : chunk[0] === "L" ? "li" : "p";
    const body = kind === "p" && chunk[0] === "P" ? chunk.slice(1) : kind === "p" ? chunk : chunk.slice(1);
    const text = decode(body).replace(/[ \t ]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
    if (text) blocks.push({ kind, text });
  }
  return { blocks, links };
}
