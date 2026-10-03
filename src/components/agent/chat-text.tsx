"use client";

import Link from "next/link";
import { ArrowUpRight, FileText } from "@/components/icons";
import type { ReactNode } from "react";

/*
 * A small, safe markdown renderer for assistant replies: paragraphs,
 * headings, bullet/numbered lists, **bold**, *italic*, `code`, and links —
 * including links inside bold (the model often writes **[title](url)**).
 * External links render as tappable chips (title + site); links to Docket
 * pages ("/inbox", "/courses/…") navigate in-app.
 */

const INLINE_SOURCE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)|(https?:\/\/[^\s<>"')\]]+)|`([^`]+)`|(?<![*\w])\*([^*\n]+)\*(?!\*)/g;

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function LinkChip({ href, label }: { href: string; label: string }) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} className="font-semibold text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent">
        {label}
      </Link>
    );
  }
  const site = host(href);
  const bare = label === href;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="glass-control my-0.5 inline-flex max-w-full items-center gap-2 rounded-[12px] px-2.5 py-1.5 align-middle text-[13px] font-medium text-foreground no-underline transition-[transform,filter] duration-200 hover:brightness-[1.06] active:scale-[0.98]"
    >
      <FileText className="size-3.5 shrink-0 text-accent" />
      <span className="min-w-0 truncate">{bare ? site || href : label}</span>
      {!bare && site && <span className="hidden shrink-0 text-[11.5px] text-foreground-subtle sm:inline">{site}</span>}
      <ArrowUpRight className="size-3.5 shrink-0 text-foreground-subtle" />
    </a>
  );
}

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  // A fresh matcher per call: bold/italic recurse into this function, and a
  // shared global regex would have its position reset mid-loop.
  const re = new RegExp(INLINE_SOURCE.source, "g");
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    const [full, bold, label, href, bare, code, em] = m;
    if (bold !== undefined) out.push(<strong key={k} className="font-semibold text-foreground">{inline(bold, k)}</strong>);
    else if (label !== undefined && href) out.push(<LinkChip key={k} href={href} label={label} />);
    else if (bare) out.push(<LinkChip key={k} href={bare} label={bare} />);
    else if (code !== undefined) out.push(<code key={k} className="rounded-md bg-overlay-hover px-1.5 py-0.5 font-mono text-[12.5px]">{code}</code>);
    else if (em !== undefined) out.push(<em key={k}>{inline(em, k)}</em>);
    else out.push(full);
    last = m.index + full.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

type Block = { kind: "p" | "h"; text: string } | { kind: "ul" | "ol"; items: string[] };

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
    para = [];
  };
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    const ul = /^(?:[-*•])\s+(.*)$/.exec(line);
    const ol = /^\d+[.)]\s+(.*)$/.exec(line);
    if (h) {
      flush();
      blocks.push({ kind: "h", text: h[1] });
    } else if (ul || ol) {
      flush();
      const kind = ul ? "ul" : "ol";
      const prev = blocks[blocks.length - 1];
      if (prev && prev.kind === kind) prev.items.push((ul ?? ol)![1]);
      else blocks.push({ kind, items: [(ul ?? ol)![1]] });
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}

export function ChatMessageText({ text }: { text: string }) {
  const blocks = parse(text);
  return (
    <div className="flex flex-col gap-2.5 break-words">
      {blocks.map((b, i) => {
        const k = String(i);
        if (b.kind === "h") return <p key={k} className="pt-0.5 text-[13.5px] font-bold tracking-tight text-foreground">{inline(b.text, k)}</p>;
        if (b.kind === "p") return <p key={k}>{inline(b.text, k)}</p>;
        if (!("items" in b)) return null;
        const List = b.kind === "ul" ? "ul" : "ol";
        const items = b.items;
        return (
          <List key={k} className="flex flex-col gap-1.5">
            {items.map((item, j) => (
              <li key={j} className="flex gap-2.5">
                <span className="mt-[0.55em] flex shrink-0 items-center justify-center">
                  {b.kind === "ul" ? (
                    <span className="size-1.5 rounded-full bg-accent" />
                  ) : (
                    <span className="-mt-[0.35em] min-w-4 text-[12px] font-semibold tabular-nums text-accent">{j + 1}.</span>
                  )}
                </span>
                <span className="min-w-0 flex-1">{inline(item, `${k}-${j}`)}</span>
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
