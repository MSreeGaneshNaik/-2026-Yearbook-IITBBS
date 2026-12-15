// Critically damped by default; velocity carries through re-targets, so every motion can be interrupted.
export class Spring {
  v = 0;
  constructor(public x: number, public target = x, public stiffness = 170, public damping = 26) {}
  step(dt: number): boolean {
    const f = -this.stiffness * (this.x - this.target) - this.damping * this.v;
    this.v += f * dt; this.x += this.v * dt;
    if (Math.abs(this.v) < 0.01 && Math.abs(this.x - this.target) < 0.01) { this.x = this.target; this.v = 0; return false; }
    return true;
  }
}

/** One rAF loop for all springs on the page; sleeps when nothing moves. */
const tasks = new Set<(dt: number) => boolean>();
let raf = 0, last = 0;
function loop(now: number) {
  const dt = Math.min(0.032, (now - last) / 1000); last = now;
  for (const t of tasks) if (!t(dt)) tasks.delete(t);
  raf = tasks.size ? requestAnimationFrame(loop) : 0;
}
export function animate(task: (dt: number) => boolean) {
  tasks.add(task);
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
}
