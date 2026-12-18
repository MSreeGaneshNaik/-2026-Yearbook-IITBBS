const BUILD = "1797592918249", HASHED = new Set(["assets/index-DE3-_qO4.js","assets/hero-Ij7rcycr.js","assets/anton-latin-400-normal-AUNGEG_V.woff","assets/anton-latin-400-normal-Byf51wtH.woff2","assets/caveat-brush-latin-400-normal-2w-6t9gW.woff2","assets/caveat-brush-latin-400-normal-B3pS0In6.woff","assets/inter-cyrillic-ext-wght-normal-msQlbvh4.woff2","assets/inter-cyrillic-wght-normal-2agz58b6.woff2","assets/inter-greek-ext-wght-normal-B3KD7d9_.woff2","assets/inter-greek-wght-normal-Cya7PFu9.woff2","assets/inter-latin-ext-wght-normal-D1UEuuI2.woff2","assets/inter-latin-wght-normal-B-_oQOMI.woff2","assets/inter-vietnamese-wght-normal-DhWuCktV.woff2","assets/oswald-latin-500-normal-B-eyT0Dw.woff2","assets/oswald-latin-500-normal-DM85Di4w.woff","assets/tex.worker-cRRzOOLX.js","assets/unbounded-latin-300-normal-BdeIjcOy.woff2","assets/unbounded-latin-300-normal-BtI4HK4V.woff","assets/unbounded-latin-400-normal-CiSqyYx3.woff","assets/unbounded-latin-400-normal-DxT99aXF.woff2"]), CACHE = "yb-" + BUILD;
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
