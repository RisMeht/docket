import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/components/public/public.css", () => ({}));
vi.mock("@/components/landing/v2/landing-v2.css", () => ({}));

const { AccentTitle, GlassSections, slugOf, textOf } = await import("@/components/public/public-page");

describe("public page template", () => {
  it("keeps the heading word for word and sets the last word in italic", () => {
    const html = renderToStaticMarkup(<AccentTitle text="Every Canvas class, in one planner." />);
    expect(html).toBe("Every Canvas class, in one <em>planner</em>.");
    expect(renderToStaticMarkup(<AccentTitle text="Connect Canvas in one click." accent="one click" />)).toBe("Connect Canvas in <em>one click</em>.");
  });

  it("splits copy into one card per h2 and gives each heading an anchor", () => {
    const html = renderToStaticMarkup(
      <GlassSections>
        <p>Lead paragraph</p>
        <h2>How to set it up</h2>
        <ol><li>Sign up</li></ol>
        <>
          <h2>Is it safe?</h2>
          <p>Yes.</p>
        </>
      </GlassSections>,
    );
    expect(html.match(/pub-card glass/g)?.length).toBe(3);
    expect(html).toContain('id="how-to-set-it-up"');
    expect(html).toContain('id="is-it-safe"');
    expect(html).toContain("Lead paragraph");
  });

  it("reads text out of nested elements for anchors", () => {
    expect(textOf(<h2>1. Who <b>can</b> use Docket</h2>)).toBe("1. Who can use Docket");
    expect(slugOf("1. Who can use Docket")).toBe("1-who-can-use-docket");
  });
});
