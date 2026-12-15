// The yearbook's own mark: an eight-spoke wheel (after the stone wheels of Odisha) cut into a squircle seal,
// with the orange hub as the single accent. Drawn as SVG nodes, so it is crisp at any size and needs no file.
const NS = "http://www.w3.org/2000/svg";
const el = (tag: string, a: Record<string, string | number>) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(a)) n.setAttribute(k, String(v));
  return n;
};

/** The wheel seal. `size` in CSS pixels; colours follow currentColor so it works in both themes. */
export function wheelMark(size = 28, spin = false): SVGSVGElement {
  const svg = el("svg", { viewBox: "0 0 48 48", width: size, height: size, "aria-hidden": "true", class: spin ? "wheel spin" : "wheel" }) as SVGSVGElement;
  svg.append(
    el("path", { d: "M24 2c14 0 22 8 22 22s-8 22-22 22S2 38 2 24 10 2 24 2z", fill: "currentColor" }),
    el("circle", { cx: 24, cy: 24, r: 15.5, fill: "none", stroke: "var(--mark-cut, #f4f3f0)", "stroke-width": 2.2 }),
    el("circle", { cx: 24, cy: 24, r: 10.5, fill: "none", stroke: "var(--mark-cut, #f4f3f0)", "stroke-width": 1 }),
  );
  const g = el("g", { stroke: "var(--mark-cut, #f4f3f0)", "stroke-width": 1.6, "stroke-linecap": "round" });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
    g.append(el("line", { x1: 24 + c * 5, y1: 24 + s * 5, x2: 24 + c * 15, y2: 24 + s * 15 }));
    const b = a + Math.PI / 8; // small beads between the spokes, like the carved rim
    g.append(el("circle", { cx: 24 + Math.cos(b) * 13, cy: 24 + Math.sin(b) * 13, r: 0.9, fill: "var(--mark-cut, #f4f3f0)", stroke: "none" }));
  }
  svg.append(g, el("circle", { cx: 24, cy: 24, r: 4, fill: "#e8562a" }));
  return svg;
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
