// The pile: Rust/WASM physics (physics/src/lib.rs) drawn on one canvas with prebaked sprites.
import { drawObject, type Kind } from "./objects";

// three.js studio renders, loaded after first paint; null when WebGL is unavailable.
let studioP: Promise<typeof import("./studio3d") | null> | null = null;
export const loadStudio = () => (studioP ??= import("./studio3d").then((m) => (m.init() ? m : null)).catch(() => null));
// Frame budget: one WASM step + N drawImage calls. Quality steps down by itself if frames run long.

interface Wasm {
  memory: WebAssembly.Memory;
  reset(w: number, h: number): void; resize(w: number, h: number): void; gravity(x: number, y: number): void;
  add(x: number, y: number, r: number, vx: number, vy: number, spin: number): number;
  count(): number; state(): number; pick(x: number, y: number): number;
  grab(id: number, x: number, y: number): void; drag(x: number, y: number): void; release(): void;
  blast(x: number, y: number, r: number, p: number): void; step(dt: number): void;
}

export interface PileItem { kind: "face"; src: string; id: string; label: string }

type Sprite = { img: CanvasImageSource; w: number; h: number; id?: string };

export class Pile {
  private wasm!: Wasm;
  private ctx: CanvasRenderingContext2D;
  private sprites: Sprite[] = [];
  private queue: { r: number; sprite: () => Promise<Sprite> }[] = [];
  private raf = 0; private last = 0; private running = false; private visible = true;
  private dpr = Math.min(devicePixelRatio || 1, 2);
  private ema = 16.7; private slow = 0; private level = 0;
  private w = 0; private h = 0; private spawnAt = 0;
  private down: { x: number; y: number; t: number; id: number } | null = null;
  private reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  onOpen: (id: string) => void = () => {};

  constructor(private canvas: HTMLCanvasElement, private items: PileItem[], private dark: boolean) {
    this.ctx = canvas.getContext("2d", { alpha: true, desynchronized: true })!;
  }

  async start(wasmUrl: string) {
    const res = await fetch(wasmUrl);
    // Some hosts serve .wasm without the application/wasm type; compile from bytes then.
    const { instance } = await WebAssembly.instantiateStreaming(res.clone(), {}).catch(async () => WebAssembly.instantiate(await res.arrayBuffer(), {}));
    this.wasm = instance.exports as unknown as Wasm;
    this.measure();
    this.wasm.reset(this.w, this.h);
    this.applyGravity();
    this.plan();
    new ResizeObserver(() => { this.measure(); this.wasm.resize(this.w, this.h); }).observe(this.canvas);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.kick(); }).observe(this.canvas);
    document.addEventListener("visibilitychange", () => this.kick());
    this.bindPointer();
    this.kick();
  }

  setDark(dark: boolean) {
    this.dark = dark;
    this.applyGravity();
    // Night is low gravity: everything lifts off at once, without spinning.
    if (this.wasm) this.wasm.blast(this.w / 2, dark ? this.h + 40 : -40, this.w, dark ? 700 : 300);
    this.kick();
  }

  private applyGravity() { this.wasm?.gravity(0, this.dark ? -420 : 1700); }

  private measure() {
    const r = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * this.dpr); this.canvas.height = Math.round(this.h * this.dpr);
  }

  /** Which bodies exist: real student photos, an object for every stream, the four digits of 2026 and some caps. */
  private plan() {
    const small = this.w < 700;
    const unit = small ? 30 : 44;
    for (const f of this.items.slice(0, small ? 9 : 18)) this.queue.push({ r: unit, sprite: () => this.faceSprite(f, unit) });
    const objs: [Kind, string][] = [["gear", ""], ["gear", ""], ["chip", "IITBBS"], ["chip", "ECE"], ["key", "{ }"], ["key", "⌘"], ["coil", ""], ["beam", ""], ["beam", ""], ["ingot", "MME"], ["flask", ""], ["gear", ""], ["key", "Esc"], ["coil", ""]];
    for (const [k, l] of objs.slice(0, small ? 7 : objs.length)) { const r = unit * (k === "beam" ? 1.05 : 0.92); this.queue.push({ r, sprite: () => this.objSprite(k, r, l) }); }
    for (const d of "2026") this.queue.push({ r: unit * 1.1, sprite: () => this.objSprite("digit", unit * 1.1, d) });
    for (let i = 0; i < (small ? 2 : 4); i++) this.queue.push({ r: unit * 0.8, sprite: () => this.objSprite("cap", unit * 0.8) });
    for (let i = this.queue.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]]; }
  }

  private async objSprite(kind: Kind, r: number, label = ""): Promise<Sprite> {
    const s = r * 2.3;
    const { c, x } = this.canvasFor(s, s);
    const studio = await loadStudio();
    const real = studio?.render(kind, r * 2.05, label);
    if (real) { const d = r * 2.05; x.drawImage(real, (s - d) / 2, (s - d) / 2, d, d); }
    else { x.translate(s / 2, s / 2); drawObject(x, kind, r, label); }
    return { img: c, w: s, h: s };
  }

  private canvasFor(w: number, h: number) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w * this.dpr); c.height = Math.ceil(h * this.dpr);
    const x = c.getContext("2d")!; x.scale(this.dpr, this.dpr);
    return { c, x };
  }

  private async faceSprite(f: PileItem, r: number): Promise<Sprite> {
    const w = r * 1.7, h = r * 2.05, pad = r * 0.09;
    const { c, x } = this.canvasFor(w, h);
    x.fillStyle = "#fbfaf7"; x.fillRect(0, 0, w, h);
    try {
      const img = new Image(); img.decoding = "async"; img.src = f.src; await img.decode();
      const iw = w - pad * 2, ih = h - pad * 2 - r * 0.32;
      const s = Math.max(iw / img.naturalWidth, ih / img.naturalHeight);
      const sw = iw / s, sh = ih / s;
      x.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * 0.3, sw, sh, pad, pad, iw, ih);
    } catch { x.fillStyle = "#ccc"; x.fillRect(pad, pad, w - pad * 2, h - pad * 2 - r * 0.32); }
    x.fillStyle = "#111"; x.font = `600 ${Math.round(r * 0.2)}px "Manrope Variable", sans-serif`;
    x.textBaseline = "middle"; x.fillText(f.label.slice(0, 16), pad, h - r * 0.2);
    return { img: c, w, h, id: f.id };
  }

  private async spawnNext() {
    const q = this.queue.shift(); if (!q) return;
    const sprite = await q.sprite();
    const x = q.r + Math.random() * Math.max(1, this.w - q.r * 2);
    const y = this.dark ? this.h - q.r : q.r;
    const id = this.wasm.add(x, y, q.r, (Math.random() - 0.5) * 300, this.dark ? -200 : 200, 0);
    if (id >= 0) this.sprites[id] = sprite;
  }

  private kick() {
    const should = this.visible && !document.hidden;
    if (should && !this.running) { this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }
    if (!should && this.running) { this.running = false; cancelAnimationFrame(this.raf); }
  }

  private frame = (now: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (this.queue.length && now > this.spawnAt) { this.spawnAt = now + (this.reduced ? 0 : 90); void this.spawnNext(); }
    this.wasm.step(this.reduced ? 1 / 60 : dt);
    this.draw();
    this.adapt(dt * 1000);
    this.raf = requestAnimationFrame(this.frame);
  };

  /** Keep the floor: if frames average slower than ~52fps for a second, drop resolution, then bodies. */
  private adapt(ms: number) {
    this.ema += (ms - this.ema) * 0.08;
    if (this.ema > 19.2) this.slow++; else this.slow = Math.max(0, this.slow - 2);
    if (this.slow > 60 && this.level < 2) {
      this.level++; this.slow = 0;
      if (this.level === 1) { this.dpr = 1; this.measure(); }
      else this.queue.length = 0; // stop adding bodies
    }
  }

  private draw() {
    const { ctx, wasm } = this;
    const n = wasm.count();
    const st = new Float32Array(wasm.memory.buffer, wasm.state(), n * 4);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const d = this.dpr;
    for (let i = 0; i < n; i++) {
      const s = this.sprites[i]; if (!s) continue;
      // Boss: no spinning, only floating. Each object keeps a fixed, gentle tilt.
      const x = st[i * 4], y = st[i * 4 + 1], a = ((i * 37) % 17 - 8) * 0.012;
      const c = Math.cos(a) * d, sn = Math.sin(a) * d;
      ctx.setTransform(c, sn, -sn, c, x * d, y * d);
      ctx.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
    }
  }

  private local(e: PointerEvent) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  private bindPointer() {
    const c = this.canvas;
    c.addEventListener("pointerdown", (e) => {
      const p = this.local(e);
      const id = this.wasm.pick(p.x, p.y);
      this.down = { ...p, t: performance.now(), id };
      if (id >= 0) { c.setPointerCapture(e.pointerId); this.wasm.grab(id, p.x, p.y); c.classList.add("grabbing"); }
      else this.wasm.blast(p.x, p.y, 220, 900);
      this.kick();
    });
    c.addEventListener("pointermove", (e) => {
      const p = this.local(e);
      if (this.down && this.down.id >= 0) this.wasm.drag(p.x, p.y);
      else c.classList.toggle("can-grab", this.wasm.pick(p.x, p.y) >= 0);
    });
    const up = (e: PointerEvent) => {
      if (!this.down) return;
      const p = this.local(e), d = this.down; this.down = null;
      this.wasm.release(); c.classList.remove("grabbing");
      const tap = Math.hypot(p.x - d.x, p.y - d.y) < 6 && performance.now() - d.t < 280;
      const sid = d.id >= 0 ? this.sprites[d.id]?.id : undefined;
      if (tap && sid) this.onOpen(sid);
    };
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
  }
}
