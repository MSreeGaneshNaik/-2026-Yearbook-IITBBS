// Footer crowd: the whole class walking past, branch by branch, after Skiper UI's "Canvas crowd".
// Every figure is built from the original Open Peeps vector parts (Pablo Stanley, CC0) to match a classmate's
// yearbook photo (public/data/crowd.json: a deduped SVG part library + per-person parts). Each figure is baked
// from vector once, at its exact on-screen size; the frame loop only blits. Names float above heads in
// hand-drawn tags, and every figure opens that classmate's profile.

const LIVE = "https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/#";
const MAKER = "m-sree-ganesh", BIG = 1.25;        // the site's maker: suit, red tie, 1.25x, twice per round
const MIN_ON = 10, MAX_SLOTS = 22, ASPECT = 1126 / 1522, ROOM = 1.24, HEAD = 36, INK = "#000";
const FEET = 0.885; // where the figure's hem sits in its box (Open Peeps busts end there)
const GROUPS: [string, number[]][] = [["Computer Science", [0]], ["Electronics and Communication", [1]], ["Electrical", [2, 3]],
  ["Mechanical", [4]], ["Civil and Infrastructure", [5]], ["Metallurgy and Materials", [6]]];

interface Person { id: string; name: string; g: number; top: number; hx: number; parts: number[] }
interface Data { vb: string; lib: string[]; tie: string; people: Person[] }
interface Walker { x: number; w: number; h: number; dir: number; depth: number; v: number; phase: number; who: number }
interface Baked { fig: HTMLCanvasElement; tag: HTMLCanvasElement }

export async function mountCrowd(canvas: HTMLCanvasElement, caption: HTMLElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // the footer is far below the fold: fetch its data and lettering only once it is near
  await new Promise<void>((ok) => { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); ok(); } }, { rootMargin: "300px" }); io.observe(canvas); });
  const [data] = await Promise.all([fetch("data/crowd.json").then((r) => r.json() as Promise<Data>), document.fonts.load('20px "Caveat Brush"')]);
  const P = data.people, maker = P.findIndex((p) => p.id === MAKER);
  const groups = GROUPS.map(([name, gs]) => ({ name, members: P.flatMap((p, i) => (gs.includes(p.g) ? [i] : [])) }));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- who walks: one branch at a time, one walker at a time at random gaps, never fewer than MIN_ON on stage ----
  let seed = (Math.random() * 4294967295) >>> 0 || 1;
  const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return (seed >>> 8) / 16777216; };
  let width = 0, height = 0, peep = 0, gi = (rnd() * groups.length) | 0, clock = 0, hover = -1;
  const decks = groups.map((): number[] => []), used = new Set<number>();
  let slots: { k: Walker | null; wait: number }[] = [];
  const hold = (g: number) => Math.max(16, groups[g].members.length * 0.9); // seconds a branch holds the stage
  const take = (g: number) => {
    const d = decks[g];
    if (!d.some((i) => !used.has(i))) {
      d.length = 0; d.push(...groups[g].members);
      for (let i = d.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; }
      const m = d.indexOf(maker); if (m >= 0) { d.splice(m, 1); d.splice(d.length >> 1, 0, maker); d.unshift(maker); }
    }
    const k = d.findIndex((i) => !used.has(i));
    return k < 0 ? -1 : d.splice(k, 1)[0];
  };
  // the branch on stage first; if it has nobody left to send, the next one starts arriving early
  const pick = () => { for (let o = 0; o < groups.length; o++) { const i = take((gi + o) % groups.length); if (i >= 0) return i; } return -1; };
  const walker = (at?: number): Walker | null => {
    const who = pick(); if (who < 0) return null;
    used.add(who); queue(who);
    const depth = who === maker ? 1 : rnd(), h = peep * (0.8 + 0.2 * depth) * (who === maker ? BIG : 1), w = h * ASPECT;
    const dir = rnd() < 0.5 ? 1 : -1, cross = 11 + rnd() * 7;
    const x = at !== undefined ? at - w / 2 : dir > 0 ? -w + 1 : width - 1;
    return { x, w, h, dir, depth, v: ((width + w) / cross) * dir, phase: rnd() * Math.PI * 2, who };
  };
  const free = (s: { k: Walker | null }) => { if (s.k) used.delete(s.k.who); s.k = null; };
  const setGroup = (g: number) => { gi = g; clock = 0; caption.textContent = groups[g].name; };
  const reset = () => {
    slots.forEach(free); used.clear();
    const n = Math.max(MIN_ON + 2, Math.min(MAX_SLOTS, Math.floor(width / (peep * ASPECT * 0.55))));
    // first frame: MIN_ON classmates already on stage, spread out; the rest trickle in
    slots = Array.from({ length: n }, (_, i) => (i < MIN_ON ? { k: walker(((i + 0.5 + (rnd() - 0.5) * 0.6) * width) / MIN_ON), wait: 0 } : { k: null, wait: 0.6 + rnd() * 7 }));
  };
  const step = (dt: number) => {
    dt = Math.min(Math.max(dt, 0), 0.1);
    if (dt > 0) {
      if ((clock += dt) > hold(gi)) setGroup((gi + 1) % groups.length);
      const staying = (k: Walker) => (k.dir > 0 ? k.x + k.w <= width : k.x >= 0);
      let live = 0; for (const s of slots) if (s.k && staying(s.k)) live++;
      for (const s of slots) {
        const k = s.k;
        if (k) {
          if (k.who === hover) continue; // the classmate under the pointer waits to be clicked
          k.x += k.v * dt; k.phase += dt * 9;
          if (k.dir > 0 ? k.x > width : k.x < -k.w) { free(s); s.wait = live < MIN_ON ? 0 : 0.4 + rnd() * 2.6; }
        } else if ((s.wait -= dt) <= 0 || live < MIN_ON) { s.k = walker(); if (s.k) live++; }
      }
    }
    return slots.flatMap((s) => (s.k ? [s.k] : [])).sort((a, b) => a.depth - b.depth);
  };

  // ---- drawing: vector -> exact-size bitmap, at most two bakes a frame ----
  let dpr = 1, gen = 0;
  const imgs = new Map<number, Promise<HTMLImageElement>>(), baked = new Map<number, Baked>(), pending = new Set<number>(), q: number[] = [];
  const svg = (i: number) => {
    const p = P[i].parts.map((k) => data.lib[k]);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${data.vb}"><g>${p[0]}${i === maker ? data.tie : ""}<g transform="translate(225 0)">${p.slice(1).join("")}</g></g></svg>`;
  };
  // data: URLs, not blob:, so the figures pass the page CSP (img-src 'self' data:)
  const image = (i: number) => {
    let im = imgs.get(i);
    if (!im) { const el = new Image(); el.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg(i)); im = el.decode().then(() => el); imgs.set(i, im); }
    return im;
  };
  function queue(i: number) { if (!baked.has(i) && !pending.has(i) && !q.includes(i)) q.push(i); }
  const bake = (i: number) => {
    const my = gen; pending.add(i);
    image(i).then((im) => {
      if (my !== gen) return;
      pending.delete(i);
      const H = Math.ceil(peep * dpr * (i === maker ? BIG : 1)), fig = document.createElement("canvas");
      fig.height = H; fig.width = Math.ceil(H * ASPECT);
      fig.getContext("2d")!.drawImage(im, 0, 0, fig.width, fig.height);
      baked.set(i, { fig, tag: tagFor(i) });
      if (!running) draw(0);
    });
  };
  // a hand-drawn name tag: wobbly pill, little tail, the name in a brush hand
  const tagFor = (i: number) => {
    const fs = Math.round(Math.max(14, Math.min(18, peep * 0.085)) * dpr), t = document.createElement("canvas"), g = t.getContext("2d")!;
    const font = `${fs}px "Caveat Brush"`; g.font = font;
    const px = Math.round(fs * 0.55), ph = Math.round(fs * 1.45), lw = 1.7 * dpr, tail = Math.round(7 * dpr);
    t.width = Math.ceil(g.measureText(P[i].name).width) + px * 2 + 8 * dpr; t.height = ph + tail + 6 * dpr;
    const x = 4 * dpr, y = 3 * dpr, bw = t.width - 8 * dpr, r = ph / 2;
    let s = i * 977 + 13; const j = () => { s = (s * 16807) % 2147483647; return (s / 2147483647 - 0.5) * 1.6; };
    g.lineJoin = g.lineCap = "round"; g.lineWidth = lw; g.strokeStyle = INK; g.fillStyle = "#fff";
    g.beginPath(); g.moveTo(x + r, y + j());
    g.bezierCurveTo(x + bw * 0.35, y - 1 + j(), x + bw * 0.65, y + 1 + j(), x + bw - r, y + j());
    g.bezierCurveTo(x + bw + r * 0.35 + j(), y, x + bw + r * 0.35 + j(), y + ph, x + bw - r, y + ph + j());
    g.bezierCurveTo(x + bw * 0.65, y + ph + 1 + j(), x + bw * 0.35, y + ph - 1 + j(), x + r, y + ph + j());
    g.bezierCurveTo(x - r * 0.35 + j(), y + ph, x - r * 0.35 + j(), y, x + r, y + j());
    g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(t.width / 2 - 0.5, y + ph + lw / 2); g.quadraticCurveTo(t.width / 2 + 2 * dpr, y + ph + tail * 0.55, t.width / 2 - 1, y + ph + tail - 1); g.stroke();
    g.fillStyle = INK; g.textBaseline = "middle"; g.textAlign = "center"; g.font = font; g.fillText(P[i].name, t.width / 2, y + ph / 2 + fs * 0.06);
    return t;
  };

  const alpha = new Map<number, number>(), lift = new Map<number, number>(), hits: number[][] = [];
  const draw = (dt: number) => {
    const rows = step(dt);
    for (let n = 0; n < 2 && q.length; n++) bake(q.shift()!);
    ctx.clearRect(0, 0, width, height); hits.length = 0;
    const tags: [HTMLCanvasElement, Walker, number, number][] = [];
    for (const k of rows) {
      const b = baked.get(k.who); if (!b) { queue(k.who); continue; }
      const bob = Math.abs(Math.sin(k.phase)) * k.h * 0.035, y = height - k.h * FEET - bob; // everyone on the base line
      const s = k.h / peep / (k.who === maker ? BIG : 1), dw = (b.fig.width / dpr) * s, dh = (b.fig.height / dpr) * s;
      hits.push([k.who, k.x + dw * 0.16, y + dh * P[k.who].top, k.x + dw * 0.84, y + dh * 0.93]);
      if (k.dir > 0) ctx.drawImage(b.fig, k.x, y, dw, dh);
      else { ctx.save(); ctx.translate(k.x + dw, y); ctx.scale(-1, 1); ctx.drawImage(b.fig, 0, 0, dw, dh); ctx.restore(); }
      tags.push([b.tag, k, y, dh]);
    }
    // names float above every head: front classmates first; a clashing tag hops up a row if there is room, else waits, faded
    const placed: number[][] = [], ease = Math.min(1, dt * 10);
    const fits = (x: number, y: number, w: number, h: number) => !placed.some((p) => x < p[0] + p[2] + 4 && x + w + 4 > p[0] && y < p[1] + p[3] && y + h > p[1]);
    const out: [HTMLCanvasElement, number, number, number, number, number, number][] = [];
    for (let i = tags.length - 1; i >= 0; i--) {
      const [T, k, fy, dh] = tags[i], p = P[k.who], fx = k.dir > 0 ? p.hx : 1 - p.hx, w = T.width / dpr, h = T.height / dpr;
      const x = Math.round(k.x + fx * k.w - w / 2), y0 = Math.round(fy + p.top * dh - h + 2), y1 = y0 - h + 6;
      let up = 0, ok = fits(x, y0, w, h);
      if (!ok && y1 >= 0 && fits(x, y1, w, h)) { ok = true; up = 1; }
      const l0 = lift.get(k.who) ?? up, l = dt === 0 ? up : l0 + (up - l0) * ease, a0 = alpha.get(k.who);
      const a = dt === 0 || a0 === undefined ? +ok : a0 + (+ok - a0) * ease;
      lift.set(k.who, l); alpha.set(k.who, a);
      if (ok) placed.push([x, up ? y1 : y0, w, h]);
      out.push([T, x, Math.round(y0 + (y1 - y0) * l), w, h, a, k.who]);
    }
    for (const [T, x, y, w, h, a, who] of out.reverse()) {
      if (a < 0.02) continue;
      ctx.globalAlpha = a; ctx.drawImage(T, x, y, w, h);
      if (a > 0.5) hits.push([who, x, y, x + w, y + h]);
    }
    ctx.globalAlpha = 1;
  };

  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2); width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingQuality = "high";
    peep = ((height - HEAD) / ROOM) * 0.94; // headroom so the 1.25x maker and his tag are never cut
    gen++; pending.clear(); q.length = 0; baked.clear(); alpha.clear(); lift.clear();
    reset();
  };

  // ---- every classmate opens their own profile; the one under the pointer stops walking ----
  const link = document.createElement("a"); link.target = "_blank"; link.rel = "noopener";
  const under = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (x >= h[1] && x <= h[3] && y >= h[2] && y <= h[4]) return h[0]; }
    return -1;
  };
  canvas.addEventListener("pointermove", (e) => {
    const s = under(e); if (s === hover) return;
    hover = s; canvas.style.cursor = s < 0 ? "" : "pointer"; canvas.title = s < 0 ? "" : `${P[s].name}: open profile`;
  });
  canvas.addEventListener("pointerleave", () => { hover = -1; canvas.style.cursor = ""; });
  canvas.addEventListener("click", (e) => { const s = under(e); if (s >= 0) { link.href = LIVE + encodeURIComponent(P[s].id); link.click(); } });

  let raf = 0, last = 0, running = false, lastW = -1;
  const tick = (t: number) => { draw(last ? (t - last) / 1000 : 0); last = t; raf = requestAnimationFrame(tick); };
  setGroup(gi);
  new ResizeObserver(() => { if (canvas.clientWidth === lastW) return; lastW = canvas.clientWidth; size(); draw(0); }).observe(canvas);
  if (reduce) { // still frame: a spaced-out line-up of one branch, changing branch every 12 s
    setInterval(() => { setGroup((gi + 1) % groups.length); reset(); draw(0); }, 12000);
    return;
  }
  new IntersectionObserver(([e]) => {
    running = e.isIntersecting; last = 0; cancelAnimationFrame(raf);
    if (running) raf = requestAnimationFrame(tick);
  }).observe(canvas);
}
