import { defineConfig, type Plugin } from "vite";

/**
 * Repeat visits: GitHub Pages serves every file with a fixed 10-minute cache header that we can't change,
 * so a service worker (public sw.js shape, emitted here with this build's file list) keeps hashed files forever.
 * First load: the 3D chunk and the data start downloading with the HTML instead of after main.js runs.
 */
function speed(): Plugin {
  let hashed: string[] = [];
  return {
    name: "yearbook-speed",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_html, ctx) {
        const hero = Object.values(ctx.bundle ?? {}).find((c) => c.type === "chunk" && c.name === "hero");
        return [
          ...(hero ? [{ tag: "link", attrs: { rel: "modulepreload", crossorigin: "", href: "./" + hero.fileName }, injectTo: "head" as const }] : []),
          { tag: "link", attrs: { rel: "preload", href: "data/students.json", as: "fetch", type: "application/json", crossorigin: "" }, injectTo: "head" as const },
        ];
      },
    },
    generateBundle(_o, bundle) {
      hashed = Object.keys(bundle).filter((f) => f.startsWith("assets/"));
      const sw = SW.replace("__BUILD__", JSON.stringify(String(Date.now()))).replace("__HASHED__", JSON.stringify(hashed));
      this.emitFile({ type: "asset", fileName: "sw.js", source: sw });
    },
  };
}

// Hashed build files: cache-first, kept until a new build replaces them.
// Everything else (page, data, photos, wasm): network first, cache as the offline/slow-network fallback, so edits show at once.
// data/ revalidates with the server even when the browser holds a fresh-looking copy (the page's preload can't ask for that).
const SW = `const BUILD = __BUILD__, HASHED = new Set(__HASHED__), CACHE = "yb-" + BUILD;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  const rel = u.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (HASHED.has(rel)) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; }))));
    return;
  }
  // the book's data always asks the server (a cheap 304 when unchanged): the browser's 10-minute copy hid new profiles
  const go = rel.startsWith("data/") && r.mode !== "navigate" ? new Request(r, { cache: "no-cache" }) : r;
  e.respondWith(fetch(go).then((res) => { if (res.ok && res.type === "basic") { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); } return res; }).catch(() => caches.match(r).then((hit) => hit || Response.error())));
});
`;

// BASE: "/<repo-name>/" for a project site on GitHub Pages, "/" for a user site or custom domain.
export default defineConfig({
  base: process.env.BASE ?? "./",
  build: { target: "es2022", assetsInlineLimit: 0, cssCodeSplit: false, modulePreload: { polyfill: false } },
  plugins: [speed()],
});
