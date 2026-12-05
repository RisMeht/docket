import { Fragment, type ReactNode } from "react";
import { Linking, Pressable, StyleSheet, Text, View, type TextStyle } from "react-native";
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { Icon } from "./icon";
import { radius, type, useTheme, type Theme } from "../lib/theme";

/*
 * Teacher-written HTML (Canvas instructions, announcements, pages) as real
 * native rich text: paragraphs, headings, bold and italics, lists, quotes,
 * code, tables and images, with links styled and tappable right where the
 * teacher put them. Files a teacher attached are also collected so the
 * screen can show them as attachments, without pulling their links out of
 * the text.
 */

type Node = string | { tag: string; attrs: Record<string, string>; children: Node[] };

const VOID = new Set(["br", "img", "hr", "input", "meta", "link", "source", "wbr", "col"]);
const BLOCK = new Set(["p", "div", "section", "article", "header", "footer", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "pre", "hr", "table", "thead", "tbody", "tr", "figure", "figcaption", "img", "iframe", "video", "dl", "dt", "dd", "center", "details", "summary"]);
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", bull: "•", copy: "©", reg: "®", trade: "™", times: "×", divide: "÷", deg: "°" };

export function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}

function parse(html: string): Node[] {
  const root: { tag: string; attrs: Record<string, string>; children: Node[] } = { tag: "root", attrs: {}, children: [] };
  const stack = [root];
  const clean = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, "");
  const re = /<\/?([a-zA-Z0-9]+)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    if (m.index > last) stack[stack.length - 1].children.push(decode(clean.slice(last, m.index)));
    last = re.lastIndex;
    const tag = m[1].toLowerCase();
    if (m[0][1] === "/") {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const attrs: Record<string, string> = {};
    m[2].replace(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g, (_x, k: string, a?: string, b?: string, c?: string) => {
      attrs[k.toLowerCase()] = decode(a ?? b ?? c ?? "");
      return "";
    });
    const node = { tag, attrs, children: [] as Node[] };
    // An <li> or <p> closes an open sibling of the same kind.
    if ((tag === "li" || tag === "p") && stack[stack.length - 1].tag === tag) stack.pop();
    stack[stack.length - 1].children.push(node);
    if (!VOID.has(tag) && !m[0].endsWith("/>")) stack.push(node);
  }
  if (last < clean.length) stack[stack.length - 1].children.push(decode(clean.slice(last)));
  return root.children;
}

export interface Attachment {
  name: string;
  url: string;
}

const isFile = (href: string, attrs: Record<string, string>) =>
  /instructure_file_link/.test(attrs.class ?? "") || /\/files\/\d+/.test(href) || /\.(pdf|docx?|pptx?|xlsx?|zip|png|jpe?g|gif|mp4|mov|mp3)(\?|$)/i.test(href);

/** The files a teacher attached in the HTML, in order, without duplicates. */
export function attachmentsIn(html: string | null | undefined, base?: string | null): Attachment[] {
  if (!html) return [];
  const out: Attachment[] = [];
  const seen = new Set<string>();
  const walk = (nodes: Node[]) => {
    for (const n of nodes) {
      if (typeof n === "string") continue;
      if (n.tag === "a" && n.attrs.href && isFile(n.attrs.href, n.attrs)) {
        const url = absolute(n.attrs.href, base);
        const key = url.replace(/\/(download|preview).*$/, "").replace(/\?.*$/, "");
        if (url && !seen.has(key)) {
          seen.add(key);
          out.push({ name: n.attrs.title || textOf(n.children).trim() || "Attachment", url });
        }
      }
      walk(n.children);
    }
  };
  walk(parse(html));
  return out;
}

/** Plain text, for previews. */
export function plainText(html: string | null | undefined): string {
  if (!html) return "";
  return textOf(parse(html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d)>/gi, "\n")))
    .replace(/[ \t ]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

function textOf(nodes: Node[]): string {
  return nodes.map((n) => (typeof n === "string" ? n : n.tag === "br" ? "\n" : textOf(n.children))).join("");
}

function absolute(href: string, base?: string | null): string {
  if (/^https?:\/\//i.test(href) || /^mailto:|^tel:/i.test(href)) return href;
  if (href.startsWith("//")) return `https:${href}`;
  if (base && href.startsWith("/")) return `${base.replace(/\/$/, "")}${href}`;
  return href;
}

export async function openLink(url: string) {
  if (/^mailto:|^tel:/i.test(url)) return Linking.openURL(url).catch(() => {});
  if (!/^https?:/i.test(url)) return;
  await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(() => Linking.openURL(url));
}

type Ctx = { t: Theme; base?: string | null; size: number; onLink: (url: string) => void };

function inline(nodes: Node[], ctx: Ctx, style: TextStyle = {}, pre = false): ReactNode[] {
  const out: ReactNode[] = [];
  nodes.forEach((n, i) => {
    if (typeof n === "string") {
      const s = pre ? n : n.replace(/[\s ]+/g, (w) => (w.includes(" ") ? " " : " "));
      if (s) out.push(s);
      return;
    }
    const kids = (st: TextStyle) => inline(n.children, ctx, { ...style, ...st }, pre);
    switch (n.tag) {
      case "br":
        out.push("\n");
        break;
      case "strong":
      case "b":
        out.push(<Text key={i} style={{ fontWeight: "700" }}>{kids({ fontWeight: "700" })}</Text>);
        break;
      case "em":
      case "i":
        out.push(<Text key={i} style={{ fontStyle: "italic" }}>{kids({ fontStyle: "italic" })}</Text>);
        break;
      case "u":
      case "ins":
        out.push(<Text key={i} style={{ textDecorationLine: "underline" }}>{kids({})}</Text>);
        break;
      case "s":
      case "del":
      case "strike":
        out.push(<Text key={i} style={{ textDecorationLine: "line-through" }}>{kids({})}</Text>);
        break;
      case "code":
      case "kbd":
        out.push(<Text key={i} style={{ fontFamily: "Menlo", fontSize: ctx.size - 2, backgroundColor: ctx.t.fill }}>{inline(n.children, ctx, style, true)}</Text>);
        break;
      case "sup":
      case "sub":
        out.push(<Text key={i} style={{ fontSize: ctx.size * 0.7 }}>{kids({})}</Text>);
        break;
      case "mark":
        out.push(<Text key={i} style={{ backgroundColor: ctx.t.goldSoft }}>{kids({})}</Text>);
        break;
      case "a": {
        const href = absolute(n.attrs.href ?? "", ctx.base);
        const file = href && isFile(href, n.attrs);
        out.push(
          <Text
            key={i}
            accessibilityRole="link"
            onPress={href ? () => ctx.onLink(href) : undefined}
            suppressHighlighting={false}
            style={{ color: ctx.t.accent, fontWeight: "600", textDecorationLine: "underline", textDecorationColor: ctx.t.accentSoft }}
          >
            {file ? "📎 " : ""}
            {kids({})}
          </Text>,
        );
        break;
      }
      case "img":
        if (n.attrs.alt) out.push(`[${n.attrs.alt}]`);
        break;
      default:
        out.push(<Fragment key={i}>{kids({})}</Fragment>);
    }
  });
  return out;
}

function hasBlock(nodes: Node[]): boolean {
  return nodes.some((n) => typeof n !== "string" && (BLOCK.has(n.tag) || hasBlock(n.children)));
}

function blocks(nodes: Node[], ctx: Ctx, depth = 0): ReactNode[] {
  const out: ReactNode[] = [];
  let run: Node[] = [];
  const body: TextStyle = { ...type.body, fontSize: ctx.size, lineHeight: ctx.size * 1.45, color: ctx.t.label };
  const flush = () => {
    const kids = inline(run, ctx);
    const txt = run.map((r) => (typeof r === "string" ? r : textOf([r]))).join("").trim();
    if (txt || run.some((r) => typeof r !== "string" && r.tag === "a")) out.push(<Text key={`r${out.length}`} style={body} selectable>{kids}</Text>);
    run = [];
  };
  nodes.forEach((n) => {
    if (typeof n === "string" || !BLOCK.has(n.tag)) {
      if (typeof n !== "string" && hasBlock(n.children)) {
        flush();
        out.push(...blocks(n.children, ctx, depth));
      } else run.push(n);
      return;
    }
    flush();
    const k = `b${out.length}`;
    switch (n.tag) {
      case "h1":
      case "h2":
      case "h3":
      case "h4":
      case "h5":
      case "h6": {
        const st = n.tag === "h1" ? type.title2 : n.tag === "h2" ? type.title3 : type.headline;
        out.push(<Text key={k} style={[st, { color: ctx.t.label, marginTop: 6 }]} accessibilityRole="header" selectable>{inline(n.children, ctx)}</Text>);
        break;
      }
      case "ul":
      case "ol": {
        let i = 0;
        const start = Number(n.attrs.start) || 1;
        out.push(
          <View key={k} style={{ gap: 6, paddingLeft: depth ? 14 : 2 }}>
            {n.children
              .filter((c): c is Exclude<Node, string> => typeof c !== "string" && c.tag === "li")
              .map((li, j) => {
                const marker = n.tag === "ol" ? `${start + i++}.` : depth ? "◦" : "•";
                return (
                  <View key={j} style={{ flexDirection: "row", gap: 8 }}>
                    <Text style={[body, { color: ctx.t.secondary, minWidth: n.tag === "ol" ? 22 : 12, fontVariant: ["tabular-nums"] }]}>{marker}</Text>
                    <View style={{ flex: 1, gap: 6 }}>{blocks(li.children, ctx, depth + 1)}</View>
                  </View>
                );
              })}
          </View>,
        );
        break;
      }
      case "li":
        out.push(<View key={k} style={{ flexDirection: "row", gap: 8 }}><Text style={[body, { color: ctx.t.secondary }]}>•</Text><View style={{ flex: 1 }}>{blocks(n.children, ctx, depth + 1)}</View></View>);
        break;
      case "blockquote":
        out.push(<View key={k} style={[styles.quote, { borderColor: ctx.t.accent }]}>{blocks(n.children, ctx, depth)}</View>);
        break;
      case "pre":
        out.push(
          <View key={k} style={[styles.pre, { backgroundColor: ctx.t.platter }]}>
            <Text style={{ fontFamily: "Menlo", fontSize: ctx.size - 3, color: ctx.t.label }} selectable>{inline(n.children, ctx, {}, true)}</Text>
          </View>,
        );
        break;
      case "hr":
        out.push(<View key={k} style={{ height: StyleSheet.hairlineWidth, backgroundColor: ctx.t.separator, marginVertical: 6 }} />);
        break;
      case "img": {
        const src = absolute(n.attrs.src ?? "", ctx.base);
        if (!/^https?:/.test(src)) break;
        const w = Number(n.attrs.width) || 0;
        const h = Number(n.attrs.height) || 0;
        out.push(
          <Pressable key={k} onPress={() => ctx.onLink(src)} accessibilityRole="imagebutton" accessibilityLabel={n.attrs.alt || "Image"}>
            <Image source={{ uri: src }} contentFit="contain" style={{ width: "100%", aspectRatio: w && h ? w / h : 16 / 10, borderRadius: radius.md, backgroundColor: ctx.t.platter }} />
          </Pressable>,
        );
        break;
      }
      case "iframe":
      case "video": {
        const src = absolute(n.attrs.src ?? n.attrs["data-src"] ?? "", ctx.base);
        if (!/^https?:/.test(src)) break;
        const label = /youtube|youtu\.be/.test(src) ? "Watch on YouTube" : /vimeo/.test(src) ? "Watch on Vimeo" : /docs\.google/.test(src) ? "Open in Google Docs" : "Open embedded content";
        out.push(
          <Pressable key={k} onPress={() => ctx.onLink(src.replace("/embed/", "/watch?v="))} style={[styles.embed, { backgroundColor: ctx.t.platter }]} accessibilityRole="link">
            <Icon name="play.fill" size={16} tintColor={ctx.t.accent} />
            <Text style={[type.subhead, { color: ctx.t.accent, fontWeight: "600", flex: 1 }]}>{n.attrs.title || label}</Text>
            <Icon name="arrow.up.right" size={12} tintColor={ctx.t.tertiary} />
          </Pressable>,
        );
        break;
      }
      case "table":
        out.push(<View key={k} style={[styles.table, { borderColor: ctx.t.separator }]}>{tableRows(n, ctx)}</View>);
        break;
      default:
        out.push(...blocks(n.children, ctx, depth));
    }
  });
  flush();
  return out;
}

function tableRows(table: Exclude<Node, string>, ctx: Ctx): ReactNode[] {
  const rows: Exclude<Node, string>[] = [];
  const find = (ns: Node[]) => ns.forEach((c) => typeof c !== "string" && (c.tag === "tr" ? rows.push(c) : find(c.children)));
  find(table.children);
  return rows.map((r, i) => (
    <View key={i} style={{ flexDirection: "row", borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: ctx.t.separator }}>
      {r.children
        .filter((c): c is Exclude<Node, string> => typeof c !== "string" && (c.tag === "td" || c.tag === "th"))
        .map((cell, j) => (
          <View key={j} style={{ flex: 1, padding: 8 }}>
            <Text style={[type.footnote, { color: ctx.t.label, fontWeight: cell.tag === "th" ? "700" : "400" }]} selectable>{inline(cell.children, ctx)}</Text>
          </View>
        ))}
    </View>
  ));
}

export function RichText({ html, base, size = 16, onLink, color, linkColor }: { html: string; base?: string | null; size?: number; onLink?: (url: string) => void; color?: string; linkColor?: string }) {
  const theme = useTheme();
  // A coloured surface (a sent chat bubble) recolours text and links.
  const t = color || linkColor ? { ...theme, label: color ?? theme.label, secondary: color ?? theme.secondary, accent: linkColor ?? theme.accent } : theme;
  const ctx: Ctx = { t, base, size, onLink: onLink ?? openLink };
  return <View style={{ gap: 12 }}>{blocks(parse(html), ctx)}</View>;
}

const styles = StyleSheet.create({
  quote: { borderLeftWidth: 3, paddingLeft: 12, gap: 8 },
  pre: { padding: 12, borderRadius: radius.sm },
  embed: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: radius.md },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm, overflow: "hidden" },
});
