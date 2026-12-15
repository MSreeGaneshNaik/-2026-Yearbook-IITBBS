// The IIT Bhubaneswar emblem, as a vector file (public/iitbbs.svg) traced from the institute's logo.
import { h, asset } from "./dom";
const NS = "http://www.w3.org/2000/svg";
const el = (tag: string, a: Record<string, string | number>) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(a)) n.setAttribute(k, String(v));
  return n;
};

/** The IIT BBS emblem, `size` CSS pixels tall. Decorative: the text next to it names the institute. */
export function logoMark(size = 28): HTMLImageElement {
  return h("img", { class: "logo", src: asset("iitbbs.svg"), alt: "", width: String(Math.round(size * 860 / 795)), height: String(size), decoding: "async" }) as HTMLImageElement;
}

/** Small line icons for the tab bar, 24px grid, drawn with currentColor. */
export function icon(name: "home" | "people" | "search" | "add" | "pages"): SVGSVGElement {
  const svg = el("svg", { viewBox: "0 0 24 24", width: 24, height: 24, "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": 1.7, "stroke-linecap": "round", "stroke-linejoin": "round" }) as SVGSVGElement;
  const d: Record<string, string[]> = {
    home: ["M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"],
    people: ["M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5", "M16 4.3a3.5 3.5 0 0 1 0 6.4", "M18 14.8c2 .7 3.2 2.4 3.5 5.2"],
    search: ["M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15z", "M16 16l5 5"],
    add: ["M12 5v14", "M5 12h14"],
    pages: ["M5 4h9l5 5v11H5z", "M14 4v5h5"],
  };
  for (const p of d[name]) svg.append(el("path", { d: p }));
  return svg;
}
