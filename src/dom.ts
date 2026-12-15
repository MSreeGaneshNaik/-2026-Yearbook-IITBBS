// Tiny element builder. Strings become text nodes, never HTML, so untrusted data cannot inject markup.
type Attrs = Record<string, string | boolean | undefined>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === "href" || k === "src") {
      const s = String(v);
      if (!/^(https:\/\/|#|\.?\/|[a-z0-9_-]+\/|data:image\/)/i.test(s) && !/^[\w./-]+$/.test(s)) continue; // no javascript: urls
    }
    el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids) if (k !== null && k !== undefined && k !== false) el.append(k);
  return el;
}
export const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector(s) as T;

const BASE = import.meta.env.BASE_URL;
/** Local files resolve against the site base; only https URLs from the sheet pass through. */
export const asset = (p: string | null | undefined) => (p ? (/^https:\/\//.test(p) ? p : BASE + p) : "");

/** Shared UI factories set by main.ts, so modules it imports can reuse them without a circular import. */
export const ui: { header: null | (() => HTMLElement) } = { header: null };
