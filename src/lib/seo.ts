import type { Metadata } from "next";

export const SITE = "https://docketplanner.me";
export const CHROME_EXTENSION_URL = "https://chromewebstore.google.com/detail/docket-for-canvas/gnedehiafaiehaocmnhbmhpkmocdejeb";

/**
 * Metadata for one public page. Without its own openGraph block a page
 * inherits the root layout's, so every share card said "Docket: a free
 * planner for Canvas" and pointed og:url at the homepage. A page that sets
 * openGraph also stops inheriting app/opengraph-image.tsx, so the image is
 * named here.
 */
const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Docket, a free planner for Canvas" };

export function pageMeta({ title, description, path, type = "website", published, modified }: { title: string; description: string; path: string; type?: "website" | "article"; published?: string; modified?: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      url: `${SITE}${path}`,
      siteName: "Docket",
      title: `${title} · Docket`,
      description,
      locale: "en_US",
      images: [OG_IMAGE],
      ...(type === "article" ? { publishedTime: published, modifiedTime: modified ?? published } : {}),
    },
    twitter: { card: "summary_large_image", title: `${title} · Docket`, description, images: [OG_IMAGE.url] },
  };
}
