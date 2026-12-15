// Branch symbols floating behind the 3D book: slow drift, never spin, parallax with scroll.
import { ICON } from "./icons";

// [branch, x%, y%, size px, parallax depth, blur px, opacity, 1 = wide screens / 2 = phones]
const LAYOUT: [string, number, number, number, number, number, number, 1 | 2][] = [
  ["cse", 6, 21, 120, 0.55, 0, 0.95, 1], ["me", 94, 19, 130, 0.55, 0, 0.95, 1],
  ["ee", 15, 52, 96, 0.4, 0, 0.9, 1], ["ece", 88, 50, 104, 0.4, 0, 0.9, 1],
  ["ce", 7, 82, 132, 0.7, 0, 0.95, 1], ["mme", 93, 80, 118, 0.7, 0, 0.95, 1],
  ["mme", 28, 12, 54, 0.2, 1.6, 0.45, 1], ["ee", 71, 12, 50, 0.2, 1.6, 0.45, 1],
  ["ece", 23, 70, 80, 0.3, 0.8, 0.7, 1], ["cse", 77, 68, 84, 0.3, 0.8, 0.7, 1],
  ["ce", 50, 12, 46, 0.15, 2, 0.35, 1], ["me", 3, 38, 58, 0.25, 1.4, 0.45, 1], ["ce", 97, 38, 58, 0.25, 1.4, 0.45, 1],
  // phones: all six branches in the open band above the title
  ["cse", 16, 15, 64, 0.5, 0, 0.95, 2], ["ece", 50, 13, 58, 0.35, 0, 0.9, 2], ["me", 84, 16, 66, 0.5, 0, 0.95, 2],
  ["ee", 26, 29, 54, 0.4, 0, 0.9, 2], ["ce", 52, 28, 62, 0.3, 0.6, 0.75, 2], ["mme", 76, 30, 56, 0.4, 0, 0.9, 2],
];

export function mountSymbols(host: HTMLElement) {
  let seed = 2022;
  const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const [k, x, y, w, d, b, o, where] of LAYOUT) {
    const el = document.createElement("div");
    el.className = "s " + (where === 1 ? "dk" : "mb");
    Object.entries({ x, y, w, d, b, o }).forEach(([n, v]) => el.style.setProperty("--" + n, String(v)));
    // styles go through CSSOM, never markup, so the strict CSP (style-src 'self') allows them
    el.innerHTML = `<svg viewBox="0 0 64 64">${ICON[k]}</svg>`;
    const svg = el.firstElementChild as SVGElement;
    svg.style.setProperty("--t", (9 + r() * 7).toFixed(1) + "s");
    svg.style.setProperty("--dl", "-" + (r() * 8).toFixed(1) + "s");
    svg.style.setProperty("--fx", ((r() - 0.5) * 26).toFixed(1));
    svg.style.setProperty("--fy", (-10 - r() * 16).toFixed(1));
    host.append(el);
  }
}
