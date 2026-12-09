import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { PublicHero, PublicShell, slugOf, textOf } from "@/components/public/public-page";

/** Privacy policy and terms: the public template's nav and sky, then plain,
 * readable type with a sticky table of contents. No scroll animation. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  const toc: { id: string; label: string }[] = [];
  const body = Children.map(children, (c) => {
    if (isValidElement(c) && c.type === "h2") {
      const label = textOf(c);
      const id = slugOf(label);
      toc.push({ id, label });
      return cloneElement(c as ReactElement<{ id?: string }>, { id });
    }
    return c;
  });
  return (
    <PublicShell analytics={false} className="is-legal">
      <PublicHero compact actions={false} title={title}>
        <p className="pub-meta">Last updated {updated}</p>
      </PublicHero>
      <div className="v2-wrap pub-legal">
        {toc.length > 0 && (
          <nav className="pub-toc" aria-label="On this page">
            <details open className="glass">
              <summary>On this page</summary>
              <ol>{toc.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.label}</a></li>)}</ol>
            </details>
          </nav>
        )}
        <div className="pub-legal-body"><div className="legal-body">{body}</div></div>
      </div>
    </PublicShell>
  );
}
