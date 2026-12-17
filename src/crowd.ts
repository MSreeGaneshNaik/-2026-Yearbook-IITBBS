// Footer crowd: Open Peeps (CC0, Pablo Stanley) walking past, after Skiper UI's "Canvas crowd".
// The walk itself is stepped by the Rust core (crowd_step); this file only draws sprites.
import { loadCore } from "./wasm";

const COLS = 15, ROWS = 7;

export async function mountCrowd(canvas: HTMLCanvasElement, wasmUrl: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // the footer is far below the fold: fetch its sprite sheet only once it is near
  const near = new Promise<void>((ok) => { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); ok(); } }, { rootMargin: "200px" }); io.observe(canvas); });
  const sheet = new Image();
  const [core] = await Promise.all([loadCore(wasmUrl), near.then(() => { sheet.src = "assets/peeps.webp"; return sheet.decode(); })]);
  const cw = sheet.naturalWidth / COLS, ch = sheet.naturalHeight / ROWS;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w = 0, h = 0, raf = 0, last = 0, on = false;

  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = "high";
    core.crowdReset(w, h, h * 0.94, cw / ch, COLS * ROWS, 2022);
  };
  const draw = (dt: number) => {
    const rows = core.crowdStep(dt);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < rows.length; i += 6) {
      const [x, y, pw, ph, s, dir] = rows.subarray(i, i + 6);
      const sx = (s % COLS) * cw, sy = Math.floor(s / COLS) * ch;
      if (dir > 0) ctx.drawImage(sheet, sx, sy, cw, ch, x, y, pw, ph);
      else { ctx.save(); ctx.translate(x + pw, y); ctx.scale(-1, 1); ctx.drawImage(sheet, sx, sy, cw, ch, 0, 0, pw, ph); ctx.restore(); }
    }
  };
  const tick = (t: number) => {
    if (!on) return;
    draw(last ? (t - last) / 1000 : 0); last = t;
    raf = requestAnimationFrame(tick);
  };
  size();
  draw(0);
  new ResizeObserver(() => { size(); draw(0); }).observe(canvas);
  if (reduce) return;
  new IntersectionObserver(([e]) => {
    on = e.isIntersecting; last = 0; cancelAnimationFrame(raf);
    if (on) raf = requestAnimationFrame(tick);
  }).observe(canvas);
}
