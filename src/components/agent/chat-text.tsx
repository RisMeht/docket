"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, FileText } from "@/components/icons";
import { useAssignments } from "@/lib/hooks";
import type { ReactNode } from "react";

/*
 * A small, safe markdown renderer for assistant replies: paragraphs,
 * headings, bullet/numbered lists, **bold**, *italic*, `code`, and links —
 * including links inside bold (the model often writes **[title](url)**).
 * External links render as tappable chips (title + site); links to Docket
 * pages ("/inbox", "/courses/…") navigate in-app; [name](#a:<id>) is an
 * assignment chip that opens it (only if that id really exists). Also
 * nested bullets (indented "- ") and "> " quotes.
 */

const INLINE_SOURCE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(((?:https?:\/\/|\/|#a:)[^\s)]+)\)|(https?:\/\/[^\s<>"')\]]+)|`([^`]+)`|(?<![*\w])\*([^*\n]+)\*(?!\*)/g;

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** An assignment the assistant mentioned: course-colored dot and name, tap
 * to open. An id that isn't one of the student's assignments renders as
 * plain bold text, so a made-up id can never become a dead link. */
function useOpenAssignment() {
  const router = useRouter();
  const pathname = usePathname();
  return (id: string) => router.push(`${pathname}?assignment=${id}`, { scroll: false });
}

function AssignmentChip({ id, label }: { id: string; label: string }) {
  const { assignments } = useAssignments();
  const open = useOpenAssignment();
  const a = assignments.find((x) => x.id === id);
  if (!a) return <strong className="font-semibold text-foreground">{label}</strong>;
  return (
    <button
      type="button"
      onClick={() => open(id)}
      className="inline font-semibold text-foreground underline decoration-2 underline-offset-[3px] transition-colors hover:text-accent"
      style={{ textDecorationColor: `color-mix(in srgb, ${a.course.color} 55%, transparent)` }}
    >
      {label}
    </button>
  );
}

/** A list item that starts with an assignment becomes a small row card:
 * class color bar, name, then the rest of the line as detail. */
const ROW_START = /^\*{0,2}\[([^\]]+)\]\(#a:([^)\s]+)\)\*{0,2}[\s,:.;-]*(.*)$/;

function AssignmentRow({ id, label, rest, sub, k }: { id: string; label: string; rest: string; sub: string[]; k: string }) {
  const { assignments } = useAssignments();
  const open = useOpenAssignment();
  const a = assignments.find((x) => x.id === id);
  if (!a) return null;
  return (
    <button
      type="button"
      onClick={() => open(id)}
      className="glass-control group flex w-full items-stretch gap-3 rounded-[14px] px-3 py-2 text-left transition-[filter,transform] duration-200 hover:brightness-[1.04] active:scale-[0.985]"
    >
      <span className="w-[3px] shrink-0 rounded-full" style={{ background: a.course.color }} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold text-foreground">{label}</span>
        {(rest || sub.length > 0) && (
          <span className="block text-[12.5px] leading-snug text-foreground-muted">
            {rest && inline(rest, k)}
            {sub.map((x, i) => (
              <span key={i} className="block">{inline(x, `${k}-s${i}`)}</span>
            ))}
          </span>
        )}
      </span>
      <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-foreground-subtle transition-colors group-hover:text-accent" />
    </button>
  );
}

function LinkChip({ href, label }: { href: string; label: string }) {
  if (href.startsWith("#a:")) return <AssignmentChip id={href.slice(3)} label={label} />;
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

type Item = { text: string; sub: string[] };
type Block = { kind: "p" | "h" | "q"; text: string } | { kind: "ul" | "ol"; items: Item[] };

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
    para = [];
  };
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flush();
      continue;
    }
    const indented = /^(\s{2,}|\t)/.test(raw);
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    const q = /^>\s?(.*)$/.exec(line);
    const ul = /^(?:[-*•])\s+(.*)$/.exec(line);
    const ol = /^\d+[.)]\s+(.*)$/.exec(line);
    const prev = blocks[blocks.length - 1];
    if (h) {
      flush();
      blocks.push({ kind: "h", text: h[1].replace(/^\*\*(.*)\*\*$/, "$1") });
    } else if (q) {
      flush();
      if (prev && prev.kind === "q") prev.text += " " + q[1];
      else blocks.push({ kind: "q", text: q[1] });
    } else if ((ul || ol) && indented && !para.length && prev && "items" in prev && prev.items.length) {
      // An indented bullet under a list item: a sub-point of that item.
      prev.items[prev.items.length - 1].sub.push((ul ?? ol)![1]);
    } else if (ul || ol) {
      flush();
      const kind = ul ? "ul" : "ol";
      const item = { text: (ul ?? ol)![1], sub: [] };
      if (prev && prev.kind === kind) prev.items.push(item);
      else blocks.push({ kind, items: [item] });
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}

export function ChatMessageText({ text }: { text: string }) {
  const blocks = parse(text);
  const { assignments } = useAssignments();
  const known = new Set(assignments.map((a) => a.id));
  return (
    <div className="flex flex-col gap-2.5 break-words">
      {blocks.map((b, i) => {
        const k = String(i);
        if (b.kind === "h") return <p key={k} className="pt-0.5 text-[13.5px] font-bold tracking-tight text-foreground">{inline(b.text, k)}</p>;
        if (b.kind === "p") return <p key={k}>{inline(b.text, k)}</p>;
        if (b.kind === "q")
          return (
            <blockquote key={k} className="border-l-2 border-accent/50 pl-3 text-foreground-muted">
              {inline(b.text, k)}
            </blockquote>
          );
        if (!("items" in b)) return null;
        const List = b.kind === "ul" ? "ul" : "ol";
        const items = b.items;
        return (
          <List key={k} className="flex flex-col gap-1.5">
            {items.map((item, j) => {
              const row = ROW_START.exec(item.text);
              if (row && known.has(row[2]))
                return (
                  <li key={j}>
                    <AssignmentRow id={row[2]} label={row[1]} rest={row[3]} sub={item.sub} k={`${k}-${j}`} />
                  </li>
                );
              return (
              <li key={j} className="flex gap-2.5">
                <span className="mt-[0.55em] flex shrink-0 items-center justify-center">
                  {b.kind === "ul" ? (
                    <span className="size-1.5 rounded-full bg-accent" />
                  ) : (
                    <span className="-mt-[0.35em] min-w-4 text-[12px] font-semibold tabular-nums text-accent">{j + 1}.</span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  {inline(item.text, `${k}-${j}`)}
                  {item.sub.length > 0 && (
                    <span className="mt-1 flex flex-col gap-1 text-[13.5px] text-foreground-muted">
                      {item.sub.map((sub, si) => (
                        <span key={si} className="flex gap-2">
                          <span className="mt-[0.6em] h-px w-2 shrink-0 bg-foreground-subtle" />
                          <span className="min-w-0 flex-1">{inline(sub, `${k}-${j}-${si}`)}</span>
                        </span>
                      ))}
                    </span>
                  )}
                </span>
              </li>
              );
            })}
          </List>
        );
      })}
    </div>
  );
}
