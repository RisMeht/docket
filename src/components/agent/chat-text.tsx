import { Fragment } from "react";

const INLINE_PATTERN = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(\*\*([^*]+)\*\*)|(https?:\/\/[^\s<>"')]+)/g;

function renderInline(text: string, keyPrefix: string) {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let i = 0;

  INLINE_PATTERN.lastIndex = 0;
  while ((match = INLINE_PATTERN.exec(text))) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));

    const [full, linkLabel, linkUrl, , boldText, bareUrl] = match;
    const key = `${keyPrefix}-${i++}`;

    if (linkLabel && linkUrl) {
      nodes.push(
        <a key={key} href={linkUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2 hover:text-accent-hover">
          {linkLabel}
        </a>
      );
    } else if (boldText) {
      nodes.push(<strong key={key}>{boldText}</strong>);
    } else if (bareUrl) {
      nodes.push(
        <a key={key} href={bareUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2 hover:text-accent-hover break-all">
          {bareUrl}
        </a>
      );
    } else {
      nodes.push(full);
    }

    lastIndex = match.index + full.length;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

/** Renders assistant chat text with markdown links, bare URLs, and **bold**
 * turned into real inline elements, plus "- "/"* " lines as a bullet list —
 * without pulling in a full markdown renderer for what's otherwise plain text. */
export function ChatMessageText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="break-words">
      {lines.map((line, i) => {
        const bullet = /^[-*]\s+/.exec(line);
        const content = bullet ? line.slice(bullet[0].length) : line;
        return (
          <Fragment key={i}>
            {i > 0 && <br />}
            {bullet && "• "}
            {renderInline(content, String(i))}
          </Fragment>
        );
      })}
    </div>
  );
}
