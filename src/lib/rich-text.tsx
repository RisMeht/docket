import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * The small formatting admin messages support, written like a text
 * message: **bold**, *italic*, [a link](https://...), lines starting with
 * "- " become bullets and "1. " a numbered list, and a blank line starts a
 * new paragraph. Rendered as React elements, never as HTML, so nothing a
 * message says can inject markup.
 */

type Block = { kind: "p"; lines: string[] } | { kind: "ul" | "ol"; items: string[] };

export function parseBlocks(text: string): Block[] {
  const out: Block[] = [];
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*(?:[-•*])\s+(.*)$/);
    const num = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const last = out[out.length - 1];
    if (bullet || num) {
      const kind = bullet ? "ul" : "ol";
      const item = (bullet ?? num)![1];
      if (last && last.kind === kind) last.items.push(item);
      else out.push({ kind, items: [item] });
    } else if (!line.trim()) {
      if (last && last.kind === "p" && last.lines.length) out.push({ kind: "p", lines: [] });
    } else if (last && last.kind === "p") last.lines.push(line);
    else out.push({ kind: "p", lines: [line] });
  }
  return out.filter((b) => (b.kind === "p" ? b.lines.length > 0 : b.items.length > 0));
}

const SAFE_URL = /^(https?:\/\/[^\s)]+|\/[^\s)]*)$/;

export function inline(text: string, keyBase = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let at = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const key = `${keyBase}-${n++}`;
    if (m[1]) out.push(<strong key={key} className="font-semibold text-foreground">{m[1]}</strong>);
    else if (m[2]) out.push(<em key={key}>{m[2]}</em>);
    else if (m[3] && SAFE_URL.test(m[4])) out.push(<a key={key} href={m[4]} target={m[4].startsWith("/") ? undefined : "_blank"} rel="noreferrer" className="font-medium text-accent underline decoration-[color-mix(in_srgb,var(--accent)_35%,transparent)] underline-offset-2">{m[3]}</a>);
    else out.push(m[0]);
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

/** Plain text for places that can't show formatting (pushes, the bell). */
export function plainText(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*\s][^*]*)\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s*(?:[-•*]|\d+[.)])\s+/gm, "• ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

export function RichText({ text, className, center }: { text: string; className?: string; center?: boolean }) {
  const blocks = parseBlocks(text);
  return (
    <div className={cn("flex flex-col gap-2.5 [overflow-wrap:anywhere]", className)}>
      {blocks.map((b, i) =>
        b.kind === "p" ? (
          <p key={i}>
            {b.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l, `${i}-${j}`)}
              </Fragment>
            ))}
          </p>
        ) : (
          <ul key={i} className={cn("flex flex-col gap-1.5", center && "mx-auto w-fit text-left")}>
            {b.items.map((it, j) => (
              <li key={j} className="flex gap-2.5">
                {b.kind === "ul" ? <span aria-hidden className="mt-[0.6em] size-[5px] shrink-0 rounded-full bg-current opacity-50" /> : <span aria-hidden className="t-num min-w-[1.1em] shrink-0 font-semibold opacity-60">{j + 1}.</span>}
                <span className="min-w-0">{inline(it, `${i}-${j}`)}</span>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
