// Textures for the 3D book. Foil masks and printed pages are drawn on a 2D canvas here (fast, needs fonts);
// the heavy leather surfaces are baked by the Rust core in workers, off the main thread.
import * as THREE from "three";
import { loadCore } from "./wasm";
import type { Job } from "./tex.worker";

const WASM = new URL("physics.wasm", document.baseURI).href;
const LEATHER = 0x1b1b1e;
let jobs = 0;

export interface Surface { map: THREE.DataTexture; orm: THREE.DataTexture; normal: THREE.DataTexture }

/** Leather colour/ORM/normal maps from a foil mask (white = foil). Runs in a worker; falls back to this thread. */
export async function bake(w: number, h: number, foil: Uint8Array | null, groove = -1, seed = 2026): Promise<Surface> {
  const job: Job = { id: ++jobs, wasm: WASM, w, h, foil, groove, leather: LEATHER, strength: 2.2, seed };
  let out: Uint8Array;
  try {
    const wk = new Worker(new URL("./tex.worker.ts", import.meta.url), { type: "module" });
    out = await new Promise<Uint8Array>((ok, fail) => {
      wk.onmessage = (e) => ok(e.data.out); wk.onerror = fail;
      wk.postMessage(job); // copy, not transfer: the fallback below still needs the foil if the worker dies
    }).finally(() => wk.terminate());
  } catch {
    out = (await loadCore(WASM)).surface(w, h, foil, groove, LEATHER, 2.2, seed);
  }
  const n = w * h * 4;
  const tex = (o: number, srgb: boolean) => {
    const t = new THREE.DataTexture(out.subarray(o, o + n), w, h, THREE.RGBAFormat);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  };
  return { map: tex(0, true), orm: tex(n, false), normal: tex(2 * n, false) };
}

const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")!] as const; };
const red = (x: CanvasRenderingContext2D, w: number, h: number) => { const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4]; return m; };
const img = (src: string) => { const i = new Image(); i.src = src; return i.decode().then(() => i); };

function spaced(x: CanvasRenderingContext2D, text: string, cx: number, y: number, sp: number) {
  const ws = [...text].map((ch) => x.measureText(ch).width);
  let px = cx - (ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1)) / 2;
  [...text].forEach((ch, k) => { x.fillText(ch, px, y); px += ws[k] + sp; });
}

/** Front cover foil: frame, emblem, "Class of 2022", "Yearbook 2026". */
export async function coverMask(emblemSvg: string) {
  const W = 1536, H = 2048, [, x] = canvas(W, H);
  x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
  x.strokeStyle = x.fillStyle = "#fff";
  const frame = (ins: number, lw: number, r: number) => { x.lineWidth = lw; x.beginPath(); x.roundRect(ins + 40, ins, W - 2 * ins - 40, H - 2 * ins, r); x.stroke(); };
  frame(104, 6, 70); frame(128, 2, 52);
  const mono = emblemSvg.replace(/#1F2A3A|#1292D6/gi, "#WHITE").replace(/#FFFFFF/gi, "#000000").replace(/#WHITE/g, "#FFFFFF");
  const em = await img("data:image/svg+xml;charset=utf-8," + encodeURIComponent(mono));
  const es = W * 0.4, cx = W / 2 + 20;
  x.drawImage(em, cx - es / 2, H * 0.13, es, (es * 2385) / 2580);
  const fit = (font: string, size: number, text: string, y: number, sp: number) => {
    let z = size; x.font = font.replace("#", z + "px");
    const wid = () => [...text].reduce((a, ch) => a + x.measureText(ch).width, 0) + sp * (text.length - 1);
    while (wid() > W - 420 && z > 10) { z -= 2; x.font = font.replace("#", z + "px"); }
    spaced(x, text, cx, y, sp);
  };
  fit('600 # "Inter Variable"', 76, "CLASS OF", H * 0.565, 30);
  fit("400 # Unbounded", 380, "2022", H * 0.735, -10);
  x.fillRect(cx - 90, H * 0.768, 180, 5);
  fit('600 # "Inter Variable"', 66, "YEARBOOK 2026", H * 0.822, 22);
  fit('600 # "Inter Variable"', 40, "INDIAN INSTITUTE OF TECHNOLOGY BHUBANESWAR", H * 0.9, 7);
  return { w: W, h: H, mask: red(x, W, H) };
}

/** Spine foil: rules, "2026" and "YEARBOOK" running up the spine. */
export function spineMask() {
  const W = 256, H = 2048, [, x] = canvas(W, H);
  x.fillStyle = "#000"; x.fillRect(0, 0, W, H); x.fillStyle = "#fff";
  x.fillRect(40, 150, W - 80, 4); x.fillRect(40, 166, W - 80, 2); x.fillRect(40, H - 170, W - 80, 2); x.fillRect(40, H - 154, W - 80, 4);
  x.translate(W / 2, H / 2); x.rotate(Math.PI / 2); x.textBaseline = "middle";
  x.font = "300 104px Unbounded"; spaced(x, "2026", -380, 4, -4);
  x.font = '500 40px "Inter Variable"'; spaced(x, "YEARBOOK", 300, 2, 16);
  return { w: W, h: H, mask: red(x, W, H) };
}

const canvasTex = (c: HTMLCanvasElement, rep?: [number, number]) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
};

/** Gilt page edges: fine sheet lines. */
export function pageLines(vertical: boolean) {
  const N = 1024, [c, x] = canvas(vertical ? N : 4, vertical ? 4 : N), im = x.createImageData(c.width, c.height);
  let v = 1, s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < N; k++) {
    if (k % 3 === 0) v = 0.82 + r() * 0.18;
    const t = (k % 3 === 2 ? 0.7 : 1) * v;
    for (let j = 0; j < 4; j++) { const p = (vertical ? j * N + k : k * 4 + j) * 4; im.data[p] = im.data[p + 1] = im.data[p + 2] = 255 * t; im.data[p + 3] = 255; }
  }
  x.putImageData(im, 0, 0);
  return canvasTex(c);
}

export function stripes() {
  const [c, x] = canvas(64, 4);
  for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? "#1b1b1d" : "#c8a96f"; x.fillRect(i * 4, 0, 4, 4); }
  return canvasTex(c, [6, 1]);
}

