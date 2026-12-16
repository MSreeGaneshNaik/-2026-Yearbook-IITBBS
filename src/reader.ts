// The open book: a flipbook of HTML pages. Only the pages on screen (and the one turning) are in the DOM;
// neighbours are rendered ahead into a small cache so a turn never waits on HTML or image decoding.
// Spreads on wide screens: pages curl over a moving fold (see flip.ts): drag a page or its corner, swipe, tap the
// page edges or arrows, or use the keyboard. Phones get a deck instead: one card at a time slides sideways, the
// answer pages are skipped, and a portrait's "Read the page" button opens its answers in a full-screen sheet.
import type { Student, BranchGroup, SearchIndex } from "./core";
import { bookFrom, branchOf, hitRows, render, title, type Book } from "./pages";
import { css, fold, type Pt } from "./flip";
import { reveal } from "./reveal";

/** Width / height of a printed page; the 3D book's text block has the same shape. */
export const PAGE_ASPECT = 2.83 / 3.88;
/** Profile links always point at the live site, so one shared from a preview still opens.
 *  shortcut: hard-coded home, change it if the yearbook moves to its own domain. */
const LIVE = "https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/";
const TURN_MS = 650, SLIDE_MS = 420, GLIDE_MS = 380, SWING_MS = 950, GAP = 24;
/** Room above and below the open book for the reader's bars. The hero draws the closed book at this same size. */
const margin = (vh: number) => Math.max(56, vh * 0.075);

export interface Target { spread: boolean; pw: number; ph: number }
export type Where = "first" | "toc" | number | string;
/** A snapshot of the closed 3D book and its rect on screen, for opening without a swap (unfold()). */
export interface From { cover: HTMLCanvasElement; at: DOMRect }

interface Turn {
  to: number; fwd: boolean; cy: number; p: Pt; drag: boolean;
  anim?: { from: Pt; to: Pt; t0: number; ms: number; lift: number; complete: boolean };
}

/** Shows a page's "More below" cue (answers, a long chapter roster) while part of its [data-more] scroller is under the fold. */
const cue = (scr: HTMLElement) => scr.closest(".pg")?.classList.toggle("more-on", scr.scrollTop + scr.clientHeight < scr.scrollHeight - 12);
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
  private sheet: HTMLElement;
  private reading = false;
  private stopUnfold: (() => void) | null = null;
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
  private lb!: HTMLDialogElement;
  onClose: () => void = () => {};

  constructor(private students: Student[], groups: BranchGroup[], private search: SearchIndex) {
    this.book = bookFrom(groups);
    const el = (this.el = document.createElement("div"));
    el.className = "reader";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Yearbook 2026");
    el.innerHTML = `<div class="rbar"><div class="rs"><button class="rb back" type="button" data-act="back" aria-label="Back">${ARROW("M15 5l-7 7 7 7")}<span class="lbl">Back</span></button><button class="rb" type="button" data-act="close" aria-label="Close">${ARROW("M6 6l12 12M18 6L6 18")}<span class="lbl">Close</span></button></div>
<p class="rlabel" aria-live="polite"></p><div class="rs rt"><button class="rb share" type="button" data-act="share" aria-label="Share" hidden>${ARROW("M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6")}<span class="lbl">Share</span></button><button class="rb" type="button" data-act="toc" aria-label="Contents">${ARROW("M4 7h16M4 12h16M4 17h10")}<span class="lbl">Contents</span></button></div></div>
<div class="desk"><div class="book"><div class="slot l"></div><div class="slot r"></div>
<button class="hot hl" type="button" tabindex="-1" aria-hidden="true" data-act="prev"></button><button class="hot hr" type="button" tabindex="-1" aria-hidden="true" data-act="next"></button></div></div>
<div class="sheet"></div>
<div class="rnav"><button class="rb rnd" type="button" data-act="prev" aria-label="Previous page">${ARROW("M15 5l-7 7 7 7")}</button><span class="rpos"></span><button class="rb rnd" type="button" data-act="next" aria-label="Next page">${ARROW("M9 5l7 7-7 7")}</button></div>
<dialog class="lb" aria-label="Photo"><img alt=""><p></p><button class="rb lbx" type="button" aria-label="Close photo">${ARROW("M6 6l12 12M18 6L6 18")}</button></dialog>`;
    document.body.append(el);
    this.bookEl = el.querySelector(".book")!;
    this.sl = el.querySelector(".slot.l")!;
    this.sr = el.querySelector(".slot.r")!;
    this.sheet = el.querySelector(".sheet")!;
    this.lb = el.querySelector(".lb")!;
    this.clipEl.append(this.frontEl, this.dropEl, this.backEl);
    this.turnEl.append(this.clipEl);
    this.bookEl.append(this.turnEl);
    this.bind();
  }

  /** Renders the opening pages and decodes their pictures ahead of time, so the cover never lifts onto a half-drawn page. */
  warm() { for (const i of [0, 1, 2, 3]) for (const d of this.pg(i)) d.querySelectorAll("img").forEach((im) => im.decode().catch(() => {})); }

  get isOpen() { return this.el.classList.contains("on"); }

  /** Page size the open book will have; the hero draws the closed 3D book at this same size. */
  target(): Target {
    const vw = innerWidth, vh = innerHeight;
    this.spread = vw >= 860 && vw / vh > 1.15;
    // one page shape everywhere (the printed page's), so the 3D book and the open book never change size
    const pw = Math.min((vh - 2 * margin(vh)) * PAGE_ASPECT, this.spread ? (vw * 0.92) / 2 : vw - 36);
    this.pw = Math.floor(pw); this.ph = Math.floor(this.pw / PAGE_ASPECT);
    return { spread: this.spread, pw: this.pw, ph: this.ph };
  }

  open(where: Where = "first", from?: From) {
    if (this.isOpen) { this.go(this.index(where), true); return; }
    this.returnFocus = document.activeElement as HTMLElement | null;
    this.layout();
    this.cur = this.toCur(this.index(where));
    this.paint();
    document.documentElement.classList.add("reading");
    // the backdrop always fades in over the page first; without a 3D snapshot the book then rises in on its own
    this.el.classList.add("from");
    this.el.classList.toggle("rise", !from);
    this.el.classList.add("on");
    if (from) this.unfold(from);
    try { history.pushState({ yb: 1 }, ""); } catch {} // the back gesture closes the book; a sandboxed frame may refuse
    (this.el.querySelector('[data-act="close"]') as HTMLElement).focus({ preventScroll: true, focusVisible: false } as FocusOptions); // no ring unless the keyboard is in use
  }

  close(fromHistory = false) {
    if (!this.isOpen) return;
    this.queued = 0;
    this.stopUnfold?.();
    if (this.t) this.settle(false);
    this.el.classList.remove("from", "rise");
    if (this.reading) { this.reading = false; this.el.classList.remove("rd"); this.sheet.replaceChildren(); }
    this.el.classList.remove("on");
    document.documentElement.classList.remove("reading");
    const n = history.state?.yb; // 1 for the open book, 2 while a profile is being read on a phone
    if (!fromHistory && n) history.go(-n);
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
  private isAns(i: number) { return this.book.pages[i]?.t === "ans"; }
  /** Spread or card `d` steps away. The deck skips answer pages: they open from the portrait's Read button. */
  private next(d: number) {
    let c = this.cur + d;
    if (!this.spread) while (this.isAns(c)) c += d;
    return c;
  }
  private toCur(i: number) { return this.spread ? Math.floor(i / 2) : Math.max(1, this.isAns(i) ? i - 1 : i); }
  private get last() { const n = this.book.pages.length; return this.spread ? Math.ceil(n / 2) - 1 : this.toCur(n - 1); }
  private get first() { return this.spread ? 0 : 1; }

  private layout() {
    const was = this.spread;
    this.target();
    if (this.spread) this.read(false);
    this.bookEl.style.setProperty("--pw", this.pw + "px");
    this.bookEl.style.setProperty("--ph", this.ph + "px");
    this.el.style.setProperty("--m", Math.max(0, (innerHeight - this.ph) / 2) + "px");
    this.bookEl.classList.toggle("one", !this.spread);
    if (was !== this.spread) this.cur = this.spread ? Math.floor(this.cur / 2) : this.toCur(this.cur * 2);
  }

  /** The page's element, from the cache or rendered now. Out of range: nothing. */
  private pg(i: number | null): HTMLElement[] {
    const p = i == null ? undefined : this.book.pages[i];
    if (!p || i == null) return [];
    let d = this.cache.get(i);
    if (!d) {
      d = div("pg " + p.t);
      d.innerHTML = render(this.book, i, this.students);
      reveal(d);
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
    requestAnimationFrame(() => { for (const s of this.el.querySelectorAll<HTMLElement>(".slot [data-more]")) cue(s); });
  }

  /** The student on screen, if the open spread or card is a profile. */
  private who(): Student | undefined {
    const p = this.sides().map((i) => (i == null ? undefined : this.book.pages[i])).find((p) => p && (p.t === "port" || p.t === "ans"));
    return p && "s" in p ? p.s : undefined;
  }

  /** Each profile has its own link (#id); opening it goes straight to that profile (main.ts). */
  private async share() {
    const s = this.who();
    if (!s) return;
    const url = LIVE + "#" + s.id, label = this.el.querySelector(".rlabel") as HTMLElement;
    const say = (t: string) => { label.textContent = t; setTimeout(() => this.status(), 2200); };
    if (navigator.share) {
      try { await navigator.share({ title: `${s.name} · Yearbook 2026`, url }); return; }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); say("Link copied"); } catch { say(url); }
  }

  private status() {
    const [a, b] = this.sides();
    const pg = this.book.pages;
    (this.el.querySelector(".share") as HTMLElement).hidden = !this.who();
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
      // on phones also the current portrait's answers, so the first "Read the page" opens without building it
      const ans = !this.spread && this.isAns(this.cur + 1) ? [this.cur + 1] : [];
      for (const i of [...[this.next(1), this.next(-1)].flatMap((c) => this.sides(c)), ...ans]) if (i != null) for (const d of this.pg(i)) d.querySelectorAll("img").forEach((im) => im.decode().catch(() => {}));
    }, 80);
  }

  /** Turns to page index `i`: one curling page, whatever the distance. */
  go(i: number, instant = false) {
    const to = Math.min(this.last, Math.max(this.first, this.toCur(i)));
    if (this.t || this.stopUnfold || to === this.cur) return;
    if (instant || this.reduce) { this.cur = to; this.paint(); return; }
    if (this.spread) { this.begin(to, this.ph); this.animate(true, TURN_MS, this.ph * 0.14); }
    else { this.begin(to, 0); this.animate(true, SLIDE_MS); }
  }
  private step(d: number) {
    if (this.stopUnfold) return;
    if (this.t) { if (!this.t.drag) this.queued = Math.max(-4, Math.min(4, this.queued + d)); return; } // fast taps: turns speed up and chain
    const [a, b] = this.sides(this.next(d));
    this.go(d > 0 ? b : (a ?? b));
  }

  /** Lays out a turn from the current spread to `to`: what stays under, what curls, what is on its back.
   *  In the deck the current card stays in the right slot and the incoming one waits beside it in the left. */
  private begin(to: number, cy: number) {
    const fwd = to > this.cur, lo = fwd ? this.cur : to, hi = fwd ? to : this.cur;
    if (this.spread) {
      this.sl.replaceChildren(...this.pg(2 * lo));
      this.sr.replaceChildren(...this.pg(2 * hi + 1), this.castEl);
      this.frontEl.replaceChildren(...this.pg(2 * lo + 1));
      this.backEl.replaceChildren(...this.pg(2 * hi), this.shadeEl);
      this.turnEl.classList.add("on");
    } else {
      this.sl.replaceChildren(...this.pg(to));
      this.bookEl.classList.add("slide");
    }
    this.t = { to, fwd, cy, p: this.spread ? { x: fwd ? this.pw : -this.pw, y: cy } : { x: 0, y: 0 }, drag: false };
    this.draw();
  }

  /** Where the moving point comes to rest: the curling corner's x, or the deck card's offset. */
  private endX(complete: boolean) {
    const t = this.t!, w = this.pw + GAP;
    return this.spread ? (t.fwd === complete ? -this.pw : this.pw) : complete ? (t.fwd ? -w : w) : 0;
  }

  private draw() {
    const t = this.t!;
    if (!this.spread) {
      this.sr.style.transform = `translate3d(${t.p.x}px,0,0)`;
      this.sl.style.transform = `translate3d(${t.p.x + (t.fwd ? 1 : -1) * (this.pw + GAP)}px,0,0)`;
      return;
    }
    const f = fold(this.pw, this.ph, t.cy, t.p);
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
    const t = this.t!;
    const a = { from: { ...t.p }, to: { x: this.endX(complete), y: t.cy }, t0: performance.now(), ms, lift, complete };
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
    this.bookEl.classList.remove("slide");
    this.sl.style.transform = this.sr.style.transform = "";
    this.castEl.remove();
    this.paint();
    const q = Math.sign(this.queued);
    this.queued -= q;
    if (q && this.isOpen) this.step(q);
  }

  /** Opening from the 3D book. The open book is already at its final size: it starts as the snapshot of the closed
   *  cover, exactly where the 3D one was, then the cover swings open on its spine while the book pans into place. */
  private unfold({ cover, at }: From) {
    const b = this.bookEl.getBoundingClientRect(), spine = this.spread ? this.pw : 0;
    const dx = at.left + at.width / 2 - (b.left + spine + this.pw / 2), dy = at.top + at.height / 2 - (b.top + this.ph / 2);
    // the flap is exactly one page, hinged at the spine; the cover photo overhangs it like real boards do,
    // and its inside lands pixel-for-pixel on the endpaper page, so nothing changes size when it settles
    const flap = div("flap"), back = div("pg end");
    back.innerHTML = render(this.book, 0, this.students);
    Object.assign(cover.style, { left: (this.pw - at.width) / 2 + "px", top: (this.ph - at.height) / 2 + "px", width: at.width + "px", height: at.height + "px" });
    flap.append(cover, back);
    Object.assign(flap.style, { left: spine + "px", top: "0", width: this.pw + "px", height: this.ph + "px" });
    this.bookEl.append(flap);
    this.bookEl.classList.add("unfold");
    this.sl.style.opacity = "0"; // the endpaper page appears only once the cover's inside lies on it
    // first the closed book settles where page 1 sits (desktop: right of the spine), then the cover swings open in place
    const t0 = performance.now(), glide = Math.hypot(dx, dy) > 2 ? GLIDE_MS : 0;
    const tick = (now: number) => {
      const t = now - t0, g = glide ? ease(Math.min(1, t / glide)) : 1, s = Math.min(1, Math.max(0, (t - glide) / SWING_MS));
      const deg = 180 * (s < 0.5 ? 4 * s * s * s : 1 - (-2 * s + 2) ** 3 / 2);
      this.bookEl.style.transform = `translate3d(${dx * (1 - g)}px,${dy * (1 - g)}px,0)`;
      flap.style.transform = `rotateY(${-deg}deg)`;
      if (!this.spread) back.style.opacity = String(Math.min(1, Math.max(0, (130 - deg) / 30))); // phones: no left page to land on
      if (s < 1) this.raf = requestAnimationFrame(tick);
      else this.stopUnfold?.();
    };
    this.stopUnfold = () => {
      cancelAnimationFrame(this.raf);
      this.stopUnfold = null;
      flap.remove();
      this.bookEl.classList.remove("unfold");
      this.bookEl.style.transform = this.sl.style.opacity = "";
    };
    tick(t0); // the first frame on screen is already the snapshot in place
  }

  /** Phones: opens the portrait's answers in a full-screen sheet, the card morphing into its header. */
  private read(on: boolean) {
    if (on === this.reading || (on && (this.spread || this.t || this.book.pages[this.cur]?.t !== "port"))) return;
    this.reading = on;
    const swap = () => {
      this.sheet.replaceChildren(...(on ? this.pg(this.cur + 1) : []));
      this.el.classList.toggle("rd", on);
      this.el.querySelector<HTMLElement>(on ? '[data-act="back"]' : '.slot.r [data-act="read"]')?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    };
    if (this.reduce || !document.startViewTransition) swap();
    else document.startViewTransition(swap);
    if (on) try { history.pushState({ yb: 2 }, ""); } catch {} // the back gesture returns to the card
  }
  /** Opens a photo full size; `z` is the photo or the Moments tile holding it. */
  private zoom(z: HTMLElement) {
    const img = z instanceof HTMLImageElement ? z : z.querySelector("img")!;
    const big = this.lb.querySelector("img")!;
    big.src = img.currentSrc || img.src; big.alt = img.alt;
    this.lb.querySelector("p")!.textContent = z.querySelector("span")?.textContent ?? img.alt; // a Moments tile's own label
    this.lb.showModal();
  }
  private back() { if (history.state?.yb === 2) history.back(); else this.read(false); }

  private bind() {
    const el = this.el;
    let swallow = false; // the click that ends a drag must not also press a button on the page
    el.addEventListener("click", (e) => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);
    el.addEventListener("click", (e) => {
      const z = (e.target as HTMLElement).closest<HTMLElement>("[data-zoom]");
      if (z) { this.zoom(z); return; }
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-act],[data-go]");
      if (!t) return;
      if (t.dataset.go) { this.go(Number(t.dataset.go)); return; }
      const act = t.dataset.act;
      if (act === "close") this.close();
      else if (act === "read") this.read(true);
      else if (act === "back") this.back();
      else if (act === "share") void this.share();
      else if (act === "toc") this.go(2);
      else if (act === "next") this.step(1);
      else if (act === "prev") this.step(-1);
      else if (act === "more") { const s = t.parentElement?.querySelector<HTMLElement>("[data-more]"); s?.scrollBy({ top: s.clientHeight * 0.7, behavior: this.reduce ? "auto" : "smooth" }); }
    });
    // scroll does not bubble: catch it on the way down to keep each page's cue in step
    el.addEventListener("scroll", (e) => { const s = e.target as HTMLElement; if (s.hasAttribute?.("data-more")) cue(s); }, { capture: true, passive: true });
    el.addEventListener("input", (e) => {
      const inp = e.target as HTMLInputElement;
      if (!inp.matches(".srch input")) return;
      const hits = inp.closest(".pg")?.querySelector(".hits");
      if (hits) hits.innerHTML = hitRows(inp.value.trim() ? this.search.find(inp.value).map((h) => h.student) : this.students, this.book.at);
    });
    this.lb.addEventListener("click", () => this.lb.close()); // a tap anywhere closes it; Esc closes it natively
    addEventListener("keydown", (e) => {
      if (!this.isOpen || this.lb.open || (e.target as HTMLElement).matches?.("input")) return;
      if ((e.key === "Enter" || e.key === " ") && (e.target as HTMLElement).matches?.("[data-zoom]")) { e.preventDefault(); this.zoom(e.target as HTMLElement); return; }
      if (this.reading) { if (e.key === "Escape") this.back(); return; }
      if (e.key === "ArrowRight") this.step(1);
      else if (e.key === "ArrowLeft") this.step(-1);
      else if (e.key === "Escape") this.close();
    });
    addEventListener("popstate", () => {
      this.lb.close();
      if (!this.isOpen) return;
      if (this.reading) this.read(false);
      else if (!history.state?.yb) this.close(true);
    });

    // drag a page or flick it; the grabbed point leads the corner, so the page reaches the spine with the finger
    const desk = el.querySelector(".desk") as HTMLElement;
    let d: { id: number; x: number; y: number; gx: number; dir: number; k: number; vx: number; lx: number; lt: number; on: boolean } | null = null;
    desk.addEventListener("pointerdown", (e) => {
      if (this.t || this.stopUnfold || e.button > 0 || (e.target as HTMLElement).closest("input")) return;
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
        const dir = d.dir || (dx < 0 ? 1 : -1), to = this.next(dir);
        if (Math.abs(dy) > Math.abs(dx) || dir * dx > 0 || to < this.first || to > this.last || this.t) { d = null; return; }
        const reach = dir > 0 ? d.gx : this.spread ? -d.gx : this.pw / 2; // how far the grabbed point is from the spine
        d.dir = dir; d.on = true; d.k = Math.min(3, this.pw / Math.max(this.pw / 3, reach));
        desk.setPointerCapture(e.pointerId);
        this.begin(to, !this.spread || d.y - this.bookEl.getBoundingClientRect().top < this.ph / 2 ? 0 : this.ph);
        this.t!.drag = true;
      }
      d.vx = (e.clientX - d.lx) / Math.max(1, e.timeStamp - d.lt); d.lx = e.clientX; d.lt = e.timeStamp;
      const t = this.t!;
      t.p = this.spread ? { x: (d.dir > 0 ? this.pw : -this.pw) + dx * d.k, y: t.cy + dy } : { x: t.fwd ? Math.min(0, dx) : Math.max(0, dx), y: 0 }; // the card follows the finger
      this.draw();
    });
    const up = (e: PointerEvent) => {
      if (!d || e.pointerId !== d.id) return;
      const was = d; d = null;
      const t = this.t;
      if (!was.on || !t) return;
      swallow = true; setTimeout(() => (swallow = false), 0);
      const flick = was.vx * (t.fwd ? -1 : 1); // px/ms toward finishing the turn
      const past = this.spread ? (t.fwd ? t.p.x < 0 : t.p.x > 0) : Math.abs(t.p.x) > this.pw * 0.3;
      const complete = e.type === "pointerup" && (flick > 0.35 || (flick > -0.35 && past));
      t.drag = false;
      const rest = Math.abs(this.endX(complete) - t.p.x) / (this.spread ? 2 * this.pw : this.pw + GAP);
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
