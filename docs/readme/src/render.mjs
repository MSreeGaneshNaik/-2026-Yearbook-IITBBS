// Renders every README image at 2x from the real site, on this machine's GPU.
//   npm run build && node docs/readme/src/render.mjs
// Needs Playwright (npx playwright install chromium). Writes docs/readme/*.webp.
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { panels } from "./panels.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const dist = join(root, "dist");
const shots = join(here, "shots");
const out = join(here, "..");
const { chromium } = await import("playwright").catch(() => import("playwright-core"));

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".jpg": "image/jpeg" };
const serve = (dir) => new Promise((ok) => {
  const s = createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    try { const b = await readFile(join(dir, p.endsWith("/") ? p + "index.html" : p)); res.writeHead(200, { "content-type": types[extname(p) || ".html"] ?? "application/octet-stream" }); res.end(b); }
    catch { res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1", () => ok(s));
});

// GPU on: headless Chrome uses the real GPU with these flags (falls back to software where there is none).
const browser = await chromium.launch({ args: ["--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--enable-zero-copy", "--use-angle=default"] });
const gpu = await (await browser.newPage()).evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl");
  const i = gl?.getExtension("WEBGL_debug_renderer_info");
  return i ? gl.getParameter(i.UNMASKED_RENDERER_WEBGL) : "unknown";
});
console.log("GPU:", gpu);

await mkdir(shots, { recursive: true });
const site = await serve(dist);
const base = `http://127.0.0.1:${site.address().port}/`;

async function shot(name, { theme = "light", w = 1440, h = 900, hash = "", act, wait = 3500 }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: theme });
  await ctx.addInitScript((t) => { try { localStorage.setItem("yb-theme", t); } catch {} }, theme);
  const p = await ctx.newPage();
  await p.goto(base + hash, { waitUntil: "networkidle" });
  await p.waitForTimeout(wait);
  if (act) { await act(p); await p.waitForTimeout(1400); }
  await p.screenshot({ path: join(shots, name + ".png") });
  await ctx.close();
  console.log("shot", name);
}

const open2 = async (p) => { await p.click(".book-hit"); await p.waitForTimeout(900); await p.click(".book-hit"); };
const find = async (p) => { await p.keyboard.type("batman", { delay: 40 }); };
const me = "#s-m-sree-ganesh";
for (const t of ["light", "dark"]) {
  const k = t[0];
  await shot(`land-${k}`, { theme: t });
  await shot(`book-${k}`, { theme: t, act: open2 });
  await shot(`desk-${k}`, { theme: t, hash: me, wait: 2500 });
  await shot(`search-${k}`, { theme: t, hash: "#search", wait: 1500, act: find });
}
await shot("ph-h", { w: 390, h: 844, hash: me, wait: 2500 });
await shot("ph-j", { w: 390, h: 844, hash: me, wait: 2500, act: (p) => p.click(".p-read") });
await shot("ph-home", { w: 390, h: 844, wait: 3500 });
site.close();

// Panels: HTML from panels.mjs, screenshotted at 2x, then encoded to WebP by Chrome itself.
const art = await serve(here);
const artBase = `http://127.0.0.1:${art.address().port}/`;
for (const [name, { w, h, html }] of Object.entries(panels)) {
  for (const t of ["light", "dark"]) {
    await writeFile(join(here, `_${name}-${t}.html`), html(t));
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.goto(`${artBase}_${name}-${t}.html`, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    const png = await p.screenshot({ omitBackground: false });
    const webp = await p.evaluate(async (b64) => {
      const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
      const c = new OffscreenCanvas(img.width, img.height); c.getContext("2d").drawImage(img, 0, 0);
      const blob = await c.convertToBlob({ type: "image/webp", quality: 0.9 });
      return await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.readAsDataURL(blob); });
    }, png.toString("base64")).catch(() => null);
    const file = join(out, `${name}-${t}.webp`);
    await writeFile(file, webp ? Buffer.from(webp, "base64") : png);
    await ctx.close();
    console.log("panel", name, t);
  }
}
art.close();
await browser.close();
console.log(`Done on ${gpu}. Commit docs/readme/*.webp.`);
