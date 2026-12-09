import { DateTime } from "luxon";
import { button, esc, itemList, p, shell, small } from "@/lib/email-templates";
import type { CanvasEmailItem, CanvasEmailKind, Outgoing } from "@/lib/canvas-email/rules";

/* Calm, Docket-style: one card, a short list, one button, deep links into
   the exact assignment. */

const COLOR: Record<CanvasEmailKind, string> = {
  graded: "#2f7a55",
  announcement: "#1b76d0",
  due: "#b7791f",
  newWork: "#5b5bd6",
  updated: "#6b7280",
  comment: "#0e7490",
  missing: "#c2410c",
};
const WHEN: Record<CanvasEmailKind, string> = {
  graded: "Graded",
  announcement: "Announcement",
  due: "Due date moved",
  newWork: "New",
  updated: "Updated",
  comment: "Comment",
  missing: "Missing",
};

const SECTIONS: { heading: string; kinds: CanvasEmailKind[] }[] = [
  { heading: "Grades", kinds: ["graded"] },
  { heading: "From your teachers", kinds: ["announcement", "comment"] },
  { heading: "Due dates", kinds: ["due", "missing"] },
  { heading: "New and changed work", kinds: ["newWork", "updated"] },
];

function rows(items: CanvasEmailItem[], appUrl: string) {
  return items.map((i) => ({ name: i.body || i.title, course: i.course, color: COLOR[i.kind], when: WHEN[i.kind], url: `${appUrl}${i.path}` }));
}

export function canvasEmailHtml(o: Outgoing, { appUrl, unsubscribe, tz }: { appUrl: string; unsubscribe: string; tz: string }): string {
  const one = o.type === "instant" && o.items.length === 1 ? o.items[0] : null;
  const date = DateTime.now().setZone(tz || "UTC").toFormat("cccc, LLL d");
  let body = "";
  if (one) {
    body = p(esc(one.body)) + button(one.kind === "announcement" ? "Read it in Docket" : "Open in Docket", `${appUrl}${one.path}`);
  } else {
    for (const s of SECTIONS) {
      const list = o.items.filter((i) => s.kinds.includes(i.kind));
      if (list.length) body += itemList(s.heading, rows(list.slice(0, 8), appUrl), undefined, list.length);
    }
    body += button("Open Docket", `${appUrl}/today`);
  }
  body += small("You get these because Canvas emails are on in Docket. Pick what comes instantly, what waits for the daily digest, and your quiet hours in Settings.");
  return shell({
    preheader: one ? one.body : `${o.items.length} changes in your classes`,
    eyebrow: o.type === "digest" ? `Daily digest · ${date}` : one ? one.course : date,
    title: one ? one.title : o.type === "digest" ? "Today in your classes" : `${o.items.length} updates from Canvas`,
    subtitle: one ? undefined : esc(`${o.items.length} ${o.items.length === 1 ? "change" : "changes"} since you last heard from us.`),
    body,
    appUrl,
    why: "Canvas updates from Docket",
    unsubscribe,
  });
}
