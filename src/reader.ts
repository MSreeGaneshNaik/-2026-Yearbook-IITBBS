// The open book: a flipbook of HTML pages. Only the pages on screen (and the one turning) are in the DOM;
// neighbours are rendered ahead into a small cache so a turn never waits on HTML or image decoding.
// Spreads on wide screens, single pages on phones. Pages curl over a moving fold (see flip.ts): drag a page
// or its corner, swipe, tap the page edges or arrows, or use the keyboard.
import type { Student, BranchGroup, SearchIndex } from "./core";
import { bookFrom, branchOf, hitRows, render, title, type Book } from "./pages";
import { css, fold, type Pt } from "./flip";

/** Width / height of a printed page; the 3D book's text block has the same shape. */
export const PAGE_ASPECT = 2.83 / 3.88;
const TURN_MS = 650;
/** The open book fills this share of the screen (Boss: "90% of the page"). Controls float over the margin. */
const FILL = 0.9;

export interface Target { spread: boolean; pw: number; ph: number; cx: number; cy: number }
export type Where = "first" | "toc" | number | string;

interface Turn {
  to: number; fwd: boolean; cy: number; p: Pt; drag: boolean;
  anim?: { from: Pt; to: Pt; t0: number; ms: number; lift: number; complete: boolean };
}

const ARROW = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const div = (cls: string) => { const d = document.createElement("div"); d.className = cls; return d; };
/** Fast start, soft landing: the page answers the tap at once. */
const ease = (t: number) => 1 - (1 - t) ** 3;

export class Reader {
  private el: HTMLElement;
  private bookEl: HTMLElement;
  private sl: HTMLElement; private sr: HTMLElement;
  private turnEl = div("turn"); private clipEl = div("clip"); private frontEl = div("tp front"); private dropEl = div("drop"); private backEl = div("tp back");
  private shadeEl = div("shade"); private castEl = div("cast");
  private book: Book;
  private cache = new Map<number, HTMLElement>();
  private spread = true;
  private cur = 0; // spread index, or page index in single-page mode
  private t: Turn | null = null;
  private queued = 0;
  private raf = 0;
  private pw = 0; private ph = 0;
  private reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private returnFocus: HTMLElement | null = null;
  onClose: () => void = () => {};

  constructor(private students: Student[], groups: BranchGroup[], private search: SearchIndex) {
    this.book = bookFrom(groups);
    const el = (this.el = document.createElement("div"));
    el.className = "reader";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Yearbook 2026");
    el.innerHTML = `<div class="rbar"><button class="rb" type="button" data-act="close">${ARROW("M6 6l12 12M18 6L6 18")}<span class="lbl">Close</span></button>
<p class="rlabel" aria-live="polite"></p><button class="rb" type="button" data-act="toc">${ARROW("M4 7h16M4 12h16M4 17h10")}<span class="lbl">Contents</span></button></div>
<div class="desk"><div class="book"><div class="slot l"></div><div class="slot r"></div>
<button class="hot hl" type="button" tabindex="-1" aria-hidden="true" data-act="prev"></button><button class="hot hr" type="button" tabindex="-1" aria-hidden="true" data-act="next"></button></div></div>
<div class="rnav"><button class="rb rnd" type="button" data-act="prev" aria-label="Previous page">${ARROW("M15 5l-7 7 7 7")}</button><span class="rpos"></span><button class="rb rnd" type="button" data-act="next" aria-label="Next page">${ARROW("M9 5l7 7-7 7")}</button></div>`;
    document.body.append(el);
    this.bookEl = el.querySelector(".book")!;
    this.sl = el.querySelector(".slot.l")!;
    this.sr = el.querySelector(".slot.r")!;
    this.clipEl.append(this.frontEl, this.dropEl, this.backEl);
    this.turnEl.append(this.clipEl);
    this.bookEl.append(this.turnEl);
    this.bind();
  }

  get isOpen() { return this.el.classList.contains("on"); }

  /** Page size and centre the book will have on screen; the 3D camera frames its own pages to match. */
  target(): Target {
    const vw = innerWidth, vh = innerHeight;
    this.spread = vw >= 860 && vw / vh > 1.15;
    const aw = vw * FILL, ah = vh * FILL;
    let pw: number, ph: number;
    if (this.spread) { ph = Math.min(ah, aw / 2 / PAGE_ASPECT); pw = ph * PAGE_ASPECT; }
    else { pw = Math.min(aw, ah * 0.78); ph = Math.min(ah, pw / 0.6); }
    this.pw = Math.floor(pw); this.ph = Math.floor(ph);
    return { spread: this.spread, pw: this.pw, ph: this.ph, cx: vw / 2, cy: vh / 2 };
  }

  open(where: Where = "first") {
    if (this.isOpen) { this.go(this.index(where), true); return; }
    this.returnFocus = document.activeElement as HTMLElement | null;
    this.layout();
    this.cur = this.toCur(this.index(where));
    this.paint();
    document.documentElement.classList.add("reading");
    this.el.classList.add("on");
    try { history.pushState({ yb: 1 }, ""); } catch {} // the back gesture closes the book; a sandboxed frame may refuse
    (this.el.querySelector('[data-act="close"]') as HTMLElement).focus({ preventScroll: true, focusVisible: false } as FocusOptions); // no ring unless the keyboard is in use
  }

  close(fromHistory = false) {
    if (!this.isOpen) return;
    this.queued = 0;
    if (this.t) this.settle(false);
    this.el.classList.remove("on");
    document.documentElement.classList.remove("reading");
    if (!fromHistory && history.state?.yb) history.back();
    this.returnFocus?.focus({ preventScroll: true });
    this.onClose();
  }

  /** Page index for a destination: "first", "toc", a page number, a student id or a branch key. */
  private index(where: Where): number {
    if (typeof where === "number") return where;
    if (where === "first") return 1;
    if (where === "toc") return 2;
    const s = this.book.at.get(where);
    if (s != null) return s;
    for (const [g, n] of this.book.start) if (branchOf(g.branch).key === where) return n;
    return 1;
  }
  private toCur(i: number) { return this.spread ? Math.floor(i / 2) : Math.max(1, i); }
  private get last() { const n = this.book.pages.length; return this.spread ? Math.ceil(n / 2) - 1 : n - 1; }
  private get first() { return this.spread ? 0 : 1; }

  private layout() {
    const was = this.spread;
    this.target();
    this.bookEl.style.setProperty("--pw", this.pw + "px");
    this.bookEl.style.setProperty("--ph", this.ph + "px");
    this.el.style.setProperty("--m", Math.max(0, (innerHeight - this.ph) / 2) + "px");
    this.bookEl.classList.toggle("one", !this.spread);
    if (was !== this.spread) this.cur = this.spread ? Math.floor(this.cur / 2) : Math.max(1, this.cur * 2 + (this.cur ? 0 : 1));
  }

  /** The page's element, from the cache or rendered now. Out of range: nothing. */
  private pg(i: number | null): HTMLElement[] {
    const p = i == null ? undefined : this.book.pages[i];
    if (!p || i == null) return [];
    let d = this.cache.get(i);
    if (!d) {
      d = div("pg " + p.t);
      d.innerHTML = render(this.book, i, this.students);
      this.cache.set(i, d);
    }
    return [d];
  }
  private sides(c = this.cur): [number | null, number] { return this.spread ? [2 * c, 2 * c + 1] : [null, c]; }

  private paint() {
    const [a, b] = this.sides();
    this.sl.replaceChildren(...this.pg(a));
    this.sr.replaceChildren(...this.pg(b));
    this.status();
  }

  private status() {
    const [a, b] = this.sides();
    const pg = this.book.pages;
    (this.el.querySelector(".rlabel") as HTMLElement).textContent = title(pg[b] ?? (a != null ? pg[a] : undefined));
    const nums = [a, b].filter((n): n is number => n != null && n > 1 && n < pg.length);
    (this.el.querySelector(".rpos") as HTMLElement).textContent = nums.length ? `Page ${nums.join("–")}` : "Cover";
    this.el.querySelectorAll<HTMLButtonElement>('[data-act="prev"]').forEach((x) => (x.disabled = this.cur <= this.first));
    this.el.querySelectorAll<HTMLButtonElement>('[data-act="next"]').forEach((x) => (x.disabled = this.cur >= this.last));
    // drop pages far away, then render the spreads on either side ahead of time and decode their photos
    const keep = new Set<number>();
    for (let c = this.cur - 2; c <= this.cur + 2; c++) for (const i of this.sides(c)) if (i != null) keep.add(i);
    for (const [i, d] of this.cache) if (!keep.has(i) && !d.isConnected) this.cache.delete(i);
    setTimeout(() => {
      for (const c of [this.cur + 1, this.cur - 1]) for (const i of this.sides(c)) for (const d of this.pg(i)) d.querySelectorAll("img").forEach((im) => im.decode().catch(() => {}));
    }, 80);
  }

  /** Turns to page index `i`: one curling page, whatever the distance. */
  go(i: number, instant = false) {
    const to = Math.min(this.last, Math.max(this.first, this.toCur(i)));
    if (this.t || to === this.cur) return;
    if (instant || this.reduce) { this.cur = to; this.paint(); return; }
    this.begin(to, this.ph);
    this.animate(true, TURN_MS, this.ph * 0.14);
  }
  private step(d: number) {
    if (this.t) { if (!this.t.drag) this.queued = Math.max(-4, Math.min(4, this.queued + d)); return; } // fast taps: turns speed up and chain
    const [a, b] = this.sides(this.cur + d);
    this.go(d > 0 ? b : (a ?? b));
  }

  /** Lays out a turn from the current spread to `to`: what stays under, what curls, what is on its back. */
  private begin(to: number, cy: number) {
    const fwd = to > this.cur, lo = fwd ? this.cur : to, hi = fwd ? to : this.cur;
    if (this.spread) {
      this.sl.replaceChildren(...this.pg(2 * lo));
      this.sr.replaceChildren(...this.pg(2 * hi + 1), this.castEl);
      this.frontEl.replaceChildren(...this.pg(2 * lo + 1));
      this.backEl.replaceChildren(...this.pg(2 * hi), this.shadeEl);
    } else {
      this.sr.replaceChildren(...this.pg(hi), this.castEl);
      this.frontEl.replaceChildren(...this.pg(lo));
      this.backEl.replaceChildren(this.shadeEl);
    }
    this.backEl.classList.toggle("blank", !this.spread);
    this.t = { to, fwd, cy, p: { x: fwd ? this.pw : -this.pw, y: cy }, drag: false };
    this.turnEl.classList.add("on");
    this.draw();
  }

  private draw() {
    const t = this.t!, f = fold(this.pw, this.ph, t.cy, t.p);
    t.p = f.p;
    this.clipEl.style.width = this.clipEl.style.height = f.size + "px";
    this.clipEl.style.transform = css(f.clip);
    this.frontEl.style.transform = css(f.front);
    this.backEl.style.transform = this.dropEl.style.transform = css(f.back);
    this.shadeEl.style.transform = css(f.shade);
    this.castEl.style.transform = css(f.cast);
    this.shadeEl.style.opacity = this.castEl.style.opacity = this.dropEl.style.opacity = String(Math.sin(Math.PI * f.t));
  }

  /** Moves the corner to the turned (complete) or flat position; auto turns lift it off the paper on the way. */
  private animate(complete: boolean, ms: number, lift = 0) {
    const t = this.t!, end = t.fwd === complete ? -this.pw : this.pw;
    const a = { from: { ...t.p }, to: { x: end, y: t.cy }, t0: performance.now(), ms, lift, complete };
    t.anim = a;
    cancelAnimationFrame(this.raf);
    const tick = (now: number) => {
      if (this.t !== t) return;
      const k = Math.min(1, ((now - a.t0) * (this.queued ? 2 : 1)) / a.ms), e = ease(k);
      const up = (t.cy ? -1 : 1) * lift * Math.sin(Math.PI * e); // the fold tilts like real paper
      t.p = { x: a.from.x + (a.to.x - a.from.x) * e, y: a.from.y + (a.to.y - a.from.y) * e + up };
      this.draw();
      if (k < 1) this.raf = requestAnimationFrame(tick);
      else this.settle(complete);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** Ends a turn: every page goes back into a plain slot (they are the same cached elements). */
  private settle(complete: boolean) {
    cancelAnimationFrame(this.raf);
    if (complete && this.t) this.cur = this.t.to;
    this.t = null;
    this.turnEl.classList.remove("on");
    this.castEl.remove();
    this.paint();
    const q = Math.sign(this.queued);
    this.queued -= q;
    if (q && this.isOpen) this.step(q);
  }

  private bind() {
    const el = this.el;
    let swallow = false; // the click that ends a drag must not also press a button on the page
    el.addEventListener("click", (e) => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);
    el.addEventListener("click", (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-act],[data-go]");
      if (!t) return;
      if (t.dataset.go) { this.go(Number(t.dataset.go)); return; }
      const act = t.dataset.act;
      if (act === "close") this.close();
      else if (act === "toc") this.go(2);
      else if (act === "next") this.step(1);
      else if (act === "prev") this.step(-1);
    });
    el.addEventListener("input", (e) => {
      const inp = e.target as HTMLInputElement;
      if (!inp.matches(".srch input")) return;
      const hits = inp.closest(".pg")?.querySelector(".hits");
      if (hits) hits.innerHTML = hitRows(inp.value.trim() ? this.search.find(inp.value).map((h) => h.student) : this.students, this.book.at);
    });
    addEventListener("keydown", (e) => {
      if (!this.isOpen || (e.target as HTMLElement).matches?.("input")) return;
      if (e.key === "ArrowRight") this.step(1);
      else if (e.key === "ArrowLeft") this.step(-1);
      else if (e.key === "Escape") this.close();
    });
    addEventListener("popstate", () => { if (this.isOpen) this.close(true); });

    // drag a page or flick it; the grabbed point leads the corner, so the page reaches the spine with the finger
    const desk = el.querySelector(".desk") as HTMLElement;
    let d: { id: number; x: number; y: number; gx: number; dir: number; k: number; vx: number; lx: number; lt: number; on: boolean } | null = null;
    desk.addEventListener("pointerdown", (e) => {
      if (this.t || e.button > 0 || (e.target as HTMLElement).closest("input")) return;
      const r = this.bookEl.getBoundingClientRect(), spine = this.spread ? r.left + this.pw : r.left;
      if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left - 24 || e.clientX > r.right + 24) return;
      const gx = e.clientX - spine; // grabbed point, measured from the spine
      d = { id: e.pointerId, x: e.clientX, y: e.clientY, gx, dir: this.spread ? (gx < 0 ? -1 : 1) : 0, k: 1, vx: 0, lx: e.clientX, lt: e.timeStamp, on: false };
    });
    desk.addEventListener("pointermove", (e) => {
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.on) {
        if (Math.abs(dx) < 10) { if (Math.abs(dy) > 12) d = null; return; }
        const dir = d.dir || (dx < 0 ? 1 : -1), to = this.cur + dir;
        if (Math.abs(dy) > Math.abs(dx) || dir * dx > 0 || to < this.first || to > this.last || this.t) { d = null; return; }
        const reach = dir > 0 ? d.gx : this.spread ? -d.gx : this.pw / 2; // how far the grabbed point is from the spine
        d.dir = dir; d.on = true; d.k = Math.min(3, this.pw / Math.max(this.pw / 3, reach));
        desk.setPointerCapture(e.pointerId);
        this.begin(to, d.y - this.bookEl.getBoundingClientRect().top < this.ph / 2 ? 0 : this.ph);
        this.t!.drag = true;
      }
      d.vx = (e.clientX - d.lx) / Math.max(1, e.timeStamp - d.lt); d.lx = e.clientX; d.lt = e.timeStamp;
      const t = this.t!;
      t.p = { x: (d.dir > 0 ? this.pw : -this.pw) + dx * d.k, y: t.cy + dy };
      this.draw();
    });
    const up = (e: PointerEvent) => {
      if (!d || e.pointerId !== d.id) return;
      const was = d; d = null;
      const t = this.t;
      if (!was.on || !t) return;
      swallow = true; setTimeout(() => (swallow = false), 0);
      const flick = was.vx * (t.fwd ? -1 : 1); // px/ms toward finishing the turn
      const complete = e.type === "pointerup" && (flick > 0.35 || (flick > -0.35 && (t.fwd ? t.p.x < 0 : t.p.x > 0)));
      t.drag = false;
      const rest = Math.abs((complete === t.fwd ? -this.pw : this.pw) - t.p.x) / (2 * this.pw);
      this.animate(complete, 160 + 380 * rest);
    };
    desk.addEventListener("pointerup", up);
    desk.addEventListener("pointercancel", up);

    let rz = 0;
    addEventListener("resize", () => {
      cancelAnimationFrame(rz);
      rz = requestAnimationFrame(() => { if (!this.isOpen) return; if (this.t) this.settle(false); this.layout(); this.paint(); });
    });
  }
}
