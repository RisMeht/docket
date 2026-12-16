"use client";

/**
 * A picture of the page as it is now, for "Report a glitch" (3.22.0). No
 * library: the page and its own stylesheets are copied into an SVG
 * foreignObject and drawn onto a canvas. Pictures from other sites and some
 * fonts may be missing; the layout and words are there. Returns a JPEG data
 * URL under ~600 KB, or null if the browser won't allow it.
 */
const MAX_BYTES = 600_000;

function css(): string {
  let out = "";
  for (const sheet of [...document.styleSheets]) {
    try {
      for (const rule of [...sheet.cssRules]) out += rule.cssText + "\n";
    } catch {
      /* another site's stylesheet: skipped */
    }
  }
  return out;
}

/** Scrolled boxes in the copy start at the top; move their content up by
 * the same amount, so the picture shows what was on screen. */
function keepScroll(src: Element, copy: Element) {
  const a = [src, ...src.querySelectorAll("*")];
  const b = [copy, ...copy.querySelectorAll("*")];
  for (let i = 0; i < a.length && i < b.length; i++) {
    const el = a[i] as HTMLElement;
    if (el.scrollTop > 0 || el.scrollLeft > 0) {
      const c = b[i] as HTMLElement;
      c.style.overflow = "hidden";
      const first = c.firstElementChild as HTMLElement | null;
      if (first) first.style.transform = `translate(${-el.scrollLeft}px, ${-el.scrollTop}px)`;
    }
  }
}

export async function pageShot(): Promise<string | null> {
  try {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const root = document.documentElement;
    // Inside an SVG picture there's no <html>: a div stands in for it, with
    // the page's attributes and every CSS variable worked out on :root.
    const wrap = document.createElement("div");
    for (const at of [...root.attributes]) if (at.name !== "style" && at.name !== "xmlns") wrap.setAttribute(at.name, at.value);
    wrap.classList.add("shot-root");
    const cs = getComputedStyle(root);
    let vars = "";
    for (let i = 0; i < cs.length; i++) {
      const name = cs[i];
      if (name.startsWith("--")) vars += `${name}:${cs.getPropertyValue(name)};`;
    }
    wrap.setAttribute("style", `${vars}${root.getAttribute("style") ?? ""};width:${w}px;height:${h}px;overflow:hidden;position:relative;font-family:${cs.fontFamily};color:${cs.color};background:${getComputedStyle(document.body).backgroundColor}`);
    const body = document.createElement("div");
    for (const at of [...document.body.attributes]) body.setAttribute(at.name, at.value);
    body.style.minHeight = `${h}px`;
    for (const child of [...document.body.children]) body.appendChild(child.cloneNode(true));
    wrap.appendChild(body);
    keepScroll(document.body, body);
    wrap.querySelectorAll("script, noscript, iframe, video, canvas, [data-no-shot]").forEach((n) => n.remove());
    wrap.querySelectorAll("input[type=password]").forEach((n) => n.setAttribute("value", ""));
    const style = document.createElement("style");
    // :root / html / body rules apply to the stand-ins.
    style.textContent = css()
      .replace(/:root/g, ".shot-root")
      .replace(/(^|[\s,{}>+~(])html(?=[\s.\[:,{>+~)])/g, "$1.shot-root")
      .replace(/(^|[\s,{}>+~(])body(?=[\s.\[:,{>+~)])/g, "$1.shot-root > div")
      // A picture is frozen at its first frame: anything that fades in would be invisible.
      + "\n*,*::before,*::after{animation:none!important;transition:none!important;content-visibility:visible!important}.app-frame::after{content:none!important}";
    wrap.insertBefore(style, wrap.firstChild);
    wrap.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
    const copy = wrap;
    const xhtml = new XMLSerializer().serializeToString(copy);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject x="0" y="0" width="100%" height="100%">${xhtml}</foreignObject></svg>`;
    const img = new Image();
    img.decoding = "async";
    const loaded = new Promise<void>((ok, fail) => { img.onload = () => ok(); img.onerror = () => fail(new Error("shot")); });
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await loaded;
    for (const scale of [Math.min(1, 900 / w), 0.5, 0.33]) {
      const c = document.createElement("canvas");
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);
      const g = c.getContext("2d");
      if (!g) return null;
      g.fillStyle = getComputedStyle(document.body).backgroundColor || "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const url = c.toDataURL("image/jpeg", 0.6);
      c.width = c.height = 1;
      if (url.length < MAX_BYTES) return url;
    }
    return null;
  } catch {
    // Safari may refuse to read back an SVG with a foreignObject: no picture then.
    return null;
  }
}
