// Photo zoom: the photo grows out of its own spot into the full-size view and shrinks back into it on close.
// FLIP with transforms only: the frame scales from the thumbnail's box to the final box, and the image inside it is
// counter-scaled every keyframe so it never stretches (it stays a "cover" crop of the thumbnail, then shows whole).

const EASE = bezier(0.2, 0.8, 0.2, 1);
const MS = 460, STEPS = 24;

export class Zoom {
  private fr: HTMLElement; private img: HTMLImageElement; private cap: HTMLElement;
  private src: HTMLElement | null = null;
  private anims: Animation[] = [];
  private closing = false;

  constructor(private lb: HTMLDialogElement, private reduce: boolean) {
    this.fr = lb.querySelector(".lbf")!;
    this.img = this.fr.querySelector("img")!;
    this.cap = lb.querySelector("p")!;
    lb.addEventListener("cancel", (e) => { e.preventDefault(); this.close(); }); // Esc animates too
  }

  get open() { return this.lb.open; }

  /** `z` is the photo or the Moments tile holding it. */
  show(z: HTMLElement) {
    const thumb = z instanceof HTMLImageElement ? z : z.querySelector("img")!;
    this.stop();
    this.closing = false;
    this.src = z;
    this.img.src = thumb.currentSrc || thumb.src; this.img.alt = thumb.alt;
    this.cap.textContent = z.querySelector("span")?.textContent ?? thumb.alt; // a Moments tile's own label
    this.lb.showModal();
    this.fit(thumb.naturalWidth || 4, thumb.naturalHeight || 5);
    if (this.reduce) return;
    const k = this.keys(z, thumb);
    const o = { duration: MS, fill: "both" as const };
    z.style.visibility = "hidden";
    this.anims = [
      this.fr.animate(k.frame, o),
      this.img.animate(k.img, o),
      this.lb.animate({ opacity: [0, 1] }, { duration: MS * 0.7, easing: "ease-out", pseudoElement: "::backdrop", fill: "both" }),
      this.cap.animate({ opacity: [0, 1] }, { duration: 240, delay: MS * 0.55, fill: "both" }),
    ];
    void this.anims[0].finished.then(() => { if (!this.closing) z.style.visibility = ""; }, () => {});
  }

  /** Shrinks back into the photo's spot; if that spot is gone or off screen, fades out where it is. */
  close() {
    if (!this.lb.open || this.closing) return;
    this.closing = true;
    const z = this.src, thumb = z && (z instanceof HTMLImageElement ? z : z.querySelector("img"));
    this.stop();
    if (this.reduce) { this.finish(); return; }
    const r = z?.getBoundingClientRect();
    const home = z && thumb && r && r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    const o = { duration: MS * 0.85, fill: "both" as const };
    if (home) {
      const k = this.keys(z!, thumb!);
      z!.style.visibility = "hidden";
      this.anims = [
        this.fr.animate(back(k.frame), o),
        this.img.animate(back(k.img), o),
        this.lb.animate({ opacity: [1, 0] }, { ...o, easing: "ease-in", pseudoElement: "::backdrop" }),
        this.cap.animate({ opacity: [1, 0] }, { duration: 120, fill: "both" }),
      ];
    } else {
      this.anims = [
        this.fr.animate({ opacity: [1, 0], transform: ["none", "scale(.96)"] }, { duration: 220, easing: "ease-in", fill: "both" }),
        this.lb.animate({ opacity: [1, 0] }, { duration: 220, pseudoElement: "::backdrop", fill: "both" }),
        this.cap.animate({ opacity: [1, 0] }, { duration: 120, fill: "both" }),
      ];
    }
    void this.anims[0].finished.then(() => this.finish(), () => {});
  }

  /** Closes at once (history back, page change). */
  shut() { this.stop(); this.finish(); }

  private finish() {
    this.stop();
    if (this.src) this.src.style.visibility = "";
    this.closing = false;
    if (this.lb.open) this.lb.close();
  }
  private stop() { for (const a of this.anims) a.cancel(); this.anims = []; }

  /** Sizes the frame to the photo's own shape, as large as fits above the caption. */
  private fit(w: number, h: number) {
    const cs = getComputedStyle(this.lb);
    const aw = this.lb.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const ah = this.lb.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - this.cap.offsetHeight - 14;
    const s = Math.min(aw / w, ah / h);
    this.fr.style.width = Math.round(w * s) + "px";
    this.fr.style.height = Math.round(h * s) + "px";
  }

  /** Keyframes from the thumbnail's box to the frame's own box. */
  private keys(z: HTMLElement, thumb: HTMLImageElement) {
    const a = z.getBoundingClientRect(), b = this.fr.getBoundingClientRect();
    const sx0 = a.width / b.width, sy0 = a.height / b.height, s0 = Math.max(sx0, sy0);
    const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
    // match the thumbnail's crop (object-position) so the first frame is the thumbnail exactly
    const [px, py] = getComputedStyle(thumb).objectPosition.split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : 0.5));
    const ox0 = (a.width - s0 * b.width) * ((px ?? 0.5) - 0.5), oy0 = (a.height - s0 * b.height) * ((py ?? 0.5) - 0.5);
    const frame: Keyframe[] = [], img: Keyframe[] = [];
    for (let i = 0; i <= STEPS; i++) {
      const e = EASE(i / STEPS), l = (x: number, y: number) => x + (y - x) * e;
      const sx = l(sx0, 1), sy = l(sy0, 1), s = l(s0, 1);
      frame.push({ offset: i / STEPS, transform: `translate(${l(dx, 0)}px,${l(dy, 0)}px) scale(${sx},${sy})` });
      img.push({ offset: i / STEPS, transform: `translate(${l(ox0, 0) / sx}px,${l(oy0, 0) / sy}px) scale(${s / sx},${s / sy})` });
    }
    return { frame, img };
  }
}

/** The same keyframes played from the end. */
const back = (k: Keyframe[]) => k.map((f) => ({ ...f, offset: 1 - (f.offset as number) })).reverse();

/** CSS cubic-bezier as a function of time (Newton steps, then bisection). */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const f = (t: number, a: number, b: number) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  const d = (t: number, a: number, b: number) => 3 * (1 - 3 * b + 3 * a) * t * t + 2 * (3 * b - 6 * a) * t + 3 * a;
  return (x: number) => {
    if (x <= 0 || x >= 1) return x;
    let t = x;
    for (let i = 0; i < 6; i++) { const g = f(t, x1, x2) - x, dg = d(t, x1, x2); if (Math.abs(g) < 1e-5) return f(t, y1, y2); if (Math.abs(dg) < 1e-6) break; t -= g / dg; }
    let lo = 0, hi = 1; t = x;
    for (let i = 0; i < 20; i++) { const g = f(t, x1, x2); if (Math.abs(g - x) < 1e-5) break; if (g < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return f(t, y1, y2);
  };
}
