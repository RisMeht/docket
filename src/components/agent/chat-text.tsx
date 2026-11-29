"use client";

import { openAssignment as openAssignmentWindow } from "@/lib/open-item";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, FileText } from "@/components/icons";
import { useAssignments } from "@/lib/hooks";
import type { ReactNode } from "react";
import { DateTime } from "luxon";
import { INLINE_SOURCE, ROW_START, parse } from "@/components/agent/chat-parse";

/*
 * A small, safe markdown renderer for assistant replies: paragraphs,
 * headings, bullet/numbered lists, **bold**, *italic*, `code`, and links —
 * including links inside bold (the model often writes **[title](url)**).
 * External links render as tappable chips (title + site); links to Docket
 * pages ("/inbox", "/courses/…") navigate in-app; [name](#a:<id>) is an
 * assignment chip that opens it (only if that id really exists). Also
 * nested bullets (indented "- ") and "> " quotes.
 */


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
  return (id: string) => openAssignmentWindow(id);
}

function AssignmentChip({ id, label }: { id: string; label: string }) {
  const { assignments } = useAssignments();
  const open = useOpenAssignment();
  const a = assignments.find((x) => x.id === id);
  if (!a) return <strong className="font-semibold text-foreground">{label}</strong>;
  // An inline pill: the class colour, the name, tap to open.
  return (
    <button type="button" onClick={() => open(id)} className="ask-inline-chip" style={{ "--chip": a.course.color } as React.CSSProperties}>
      <span aria-hidden className="ask-inline-dot" />{label}
    </button>
  );
}

/** A list item that starts with an assignment becomes a small row card:
 * class color bar, name, then the rest of the line as detail. */

function dueText(iso: string | null) {
  if (!iso) return null;
  const d = DateTime.fromISO(iso);
  const days = Math.round(d.startOf("day").diff(DateTime.now().startOf("day"), "days").days);
  const day = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday" : days > 1 && days < 7 ? d.toFormat("cccc") : d.toFormat("LLL d");
  return `${day} · ${d.toFormat("h:mm a")}`;
}

function AssignmentRow({ id, label, rest, sub, k }: { id: string; label: string; rest: string; sub: string[]; k: string }) {
  const { assignments } = useAssignments();
  const open = useOpenAssignment();
  const a = assignments.find((x) => x.id === id);
  if (!a) return null;
  const due = dueText(a.dueAt);
  const late = a.status === "missing" || a.status === "overdue";
  // A card: class colour, name, why it matters, then when it's due and an
  // Open button that appears on hover.
  return (
    <button type="button" onClick={() => open(id)} className="ask-card group" style={{ "--chip": a.course.color } as React.CSSProperties}>
      <span aria-hidden className="ask-card-bar" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-[14.5px] font-semibold text-foreground">{label}</span>
          <span className="shrink-0 text-[12px] font-medium text-foreground-subtle">{a.course.courseCode ?? a.course.name}</span>
        </span>
        {(rest || sub.length > 0) && (
          <span className="mt-0.5 block text-[13px] leading-snug text-foreground-muted">
            {rest && inline(rest.replace(/^\s*[·-]\s*/, ""), k)}
            {sub.map((x, i) => (
              <span key={i} className="block">{inline(x, `${k}-s${i}`)}</span>
            ))}
          </span>
        )}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {due && <span className={late ? "ask-due is-late" : "ask-due"}>{late ? "Missing" : due}</span>}
        <span className="ask-open">Open <ArrowUpRight className="size-3" /></span>
      </span>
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
      className="glass-control my-0.5 inline-flex max-w-full items-center gap-2 rounded-[12px] px-2.5 py-1.5 align-middle text-[13px] font-medium text-foreground no-underline transition-[transform,scale,filter] duration-200 hover:brightness-[1.06] active:scale-[0.98]"
    >
      <FileText className="size-3.5 shrink-0 text-accent" />
      <span className="min-w-0 truncate">{bare ? site || href : label}</span>
      {!bare && site && <span className="hidden shrink-0 text-[12px] text-foreground-subtle sm:inline">{site}</span>}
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
    else if (code !== undefined) out.push(<code key={k} className="rounded-md bg-overlay-hover px-1.5 py-0.5 font-mono text-[13px]">{code}</code>);
    else if (em !== undefined) out.push(<em key={k}>{inline(em, k)}</em>);
    else out.push(full);
    last = m.index + full.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function ChatMessageText({ text }: { text: string }) {
  const blocks = parse(text);
  const { assignments } = useAssignments();
  const known = new Set(assignments.map((a) => a.id));
  return (
    <div className="flex flex-col gap-2.5 break-words">
      {blocks.map((b, i) => {
        const k = String(i);
        if (b.kind === "h") return <p key={k} className="pt-0.5 text-[14px] font-semibold tracking-tight text-foreground">{inline(b.text, k)}</p>;
        if (b.kind === "p") return <p key={k}>{inline(b.text, k)}</p>;
        if (b.kind === "q")
          return (
            <blockquote key={k} className="border-l-2 border-accent/50 pl-3 text-foreground-muted">
              {inline(b.text, k)}
            </blockquote>
          );
        if (b.kind === "table")
          return (
            <div key={k} className="-mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-[280px] border-separate border-spacing-0 text-left text-[13px]">
                <thead><tr>{b.head.map((c, j) => <th key={j} className="border-b border-border px-2 py-1.5 font-semibold text-foreground">{inline(c, `${k}-h${j}`)}</th>)}</tr></thead>
                <tbody>{b.rows.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j} className="border-b border-border/60 px-2 py-1.5 align-top text-foreground-muted">{inline(c, `${k}-${ri}-${j}`)}</td>)}</tr>)}</tbody>
              </table>
            </div>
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
                    <span className="-mt-[0.35em] min-w-4 text-[12px] font-semibold tabular-nums text-accent">{item.n ?? j + 1}.</span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  {inline(item.text, `${k}-${j}`)}
                  {item.sub.length > 0 && (
                    <span className="mt-1 flex flex-col gap-1 text-[14px] text-foreground-muted">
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
