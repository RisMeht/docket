/* Pure markdown parsing for assistant replies (rendered by chat-text.tsx,
   unit-tested in src/test/assistant.test.ts). */

export const INLINE_SOURCE = /\*\*(.+?)\*\*|\[((?:[^\[\]]|\[[^\]]*\])+)\]\(((?:https?:\/\/|\/|#a:)[^\s)]+)\)|(https?:\/\/[^\s<>"')\]]+)|`([^`]+)`|(?<![*\w])\*([^*\n]+)\*(?!\*)/g;

/** A list item that starts with an assignment link: rendered as a card.
 * Allows one level of [brackets] inside the name. */
export const ROW_START = /^\*{0,2}\[((?:[^\[\]]|\[[^\]]*\])+)\]\(#a:([^)\s]+)\)\*{0,2}[\s,:.;·-]*(.*)$/;

/** `n` is the number the reply gave an ordered item, so a list the model
 * splits around other lines keeps counting (3, 4) instead of restarting. */
export type Item = { text: string; sub: string[]; n?: number };
export type Block = { kind: "p" | "h" | "q"; text: string } | { kind: "ul" | "ol"; items: Item[] } | { kind: "table"; head: string[]; rows: string[][] };

const cells = (line: string) => line.replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());

export function parse(text: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
    para = [];
  };
  // A heading glued onto the end of a sentence ("Ready! ### Quiz") starts
  // its own line.
  const source = text.replace(/\r/g, "").replace(/([.!?:)])[ \t]+(#{1,6}[ \t])/g, "$1\n$2");
  for (const raw of source.split("\n")) {
    const line = raw.trim();
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flush();
      continue;
    }
    const indented = /^(\s{2,}|\t)/.test(raw);
    // Also "**### Title**": models sometimes bold the whole heading line.
    const h = /^(?:\*\*|__)?#{1,6}\s+(.*?)(?:\*\*|__)?\s*#*$/.exec(line);
    const q = /^>\s?(.*)$/.exec(line);
    const ul = /^(?:[-*•])\s+(.*)$/.exec(line);
    const ol = /^(\d+)[.)]\s+(.*)$/.exec(line);
    const prev = blocks[blocks.length - 1];
    // Markdown table: | a | b | rows; the |---| divider line is skipped.
    if (/^\|.*\|$/.test(line)) {
      flush();
      if (/^\|[\s:|-]+\|$/.test(line)) continue;
      if (prev && prev.kind === "table") prev.rows.push(cells(line));
      else blocks.push({ kind: "table", head: cells(line), rows: [] });
      continue;
    }
    if (h) {
      flush();
      blocks.push({ kind: "h", text: h[1].replace(/^\*\*(.*)\*\*$/, "$1").replace(/\*\*$/, "") });
    } else if (q) {
      flush();
      if (prev && prev.kind === "q") prev.text += " " + q[1];
      else blocks.push({ kind: "q", text: q[1] });
    } else if ((ul || ol) && indented && !para.length && prev && "items" in prev && prev.items.length) {
      // An indented bullet under a list item: a sub-point of that item.
      prev.items[prev.items.length - 1].sub.push(ul ? ul[1] : ol![2]);
    } else if (ul || ol) {
      flush();
      const kind = ul ? "ul" : "ol";
      const item: Item = ul ? { text: ul[1], sub: [] } : { text: ol![2], sub: [], n: Number(ol![1]) };
      if (prev && prev.kind === kind) prev.items.push(item);
      else blocks.push({ kind, items: [item] });
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}


/** For text that's still streaming in: hide markdown that hasn't finished
 * arriving, so "**Gatsby" or "[Open the" never flashes as raw symbols. The
 * finished reply is always rendered from the complete text. */
export function settleStreaming(text: string): string {
  let t = text;
  // A link still being written: hold it back until its ")" arrives. That
  // includes "[name]" at the very end, whose "(…)" may be next.
  const open = t.lastIndexOf("[");
  if (open !== -1) {
    const tail = t.slice(open);
    const complete = /^\[[^\]]*\]\([^)\s]*\)/.test(tail) || /^\[[^\]]*\][^(]/.test(tail);
    if (!complete) t = t.slice(0, open);
  }
  // A list bullet or heading mark with nothing after it yet.
  t = t.replace(/(^|\n)[ \t]*(?:[-*]|\d+\.|(?:\*\*)?#{1,6})[ \t]*$/, "$1");
  if ((t.match(/\*\*/g)?.length ?? 0) % 2 === 1) { const i = t.lastIndexOf("**"); t = t.slice(0, i) + t.slice(i + 2); }
  if ((t.match(/`/g)?.length ?? 0) % 2 === 1) { const i = t.lastIndexOf("`"); t = t.slice(0, i) + t.slice(i + 1); }
  return t;
}
