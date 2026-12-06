/*
 * Limits for reading an assignment's material (Canvas files, links,
 * uploads) for the AI features. One place, so the route, the assistant and
 * the tests agree. Server and client safe (no imports).
 */

/** Per source: time to fetch and read it. */
export const SOURCE_TIMEOUT_MS = 8_000;
/** All sources together for one request (they run side by side). */
export const GATHER_DEADLINE_MS = 12_000;
/** Biggest file Docket will download or accept. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** A web page is HTML, not a file: a smaller cap is plenty. */
export const MAX_PAGE_BYTES = 3 * 1024 * 1024;
/** Most text kept from one source. */
export const MAX_SOURCE_CHARS = 30_000;
/** Most sources read for one request (files and links together). */
export const MAX_SOURCES = 6;
/** Redirects followed per link. */
export const MAX_REDIRECTS = 3;
/** Unzipped size an Office file may claim (stops zip bombs). */
export const MAX_UNZIPPED_BYTES = 60 * 1024 * 1024;
/** PDF pages read before stopping (the character cap usually hits first). */
export const MAX_PDF_PAGES = 150;
/** Images passed to the AI in one request, and the most bytes each. */
export const MAX_IMAGES = 3;
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
/** Smaller Canvas images are icons and decorations, not material. */
export const MIN_IMAGE_BYTES = 12 * 1024;

/** Total characters of material handed to the AI, by feature. */
export const BUDGET = {
  notecards: 40_000,
  summary: 30_000,
  assistant: 24_000,
} as const;

/** Files a student can attach in Ask Docket. */
export const MAX_UPLOADS = 6;
/** Vercel refuses request bodies over 4.5 MB, so the browser slims files
 * (Office files lose their pictures, big PDFs are read in the browser)
 * before anything over this is sent. */
export const MAX_UPLOAD_BODY_BYTES = 4 * 1024 * 1024;
/** An image after the browser shrinks it, as a base64 data URL. */
export const MAX_IMAGE_DATA_URL_CHARS = 1_400_000;
