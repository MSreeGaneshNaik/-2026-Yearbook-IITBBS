// Page-curl geometry, the classic flipbook fold: a page pinned at the spine with one corner pulled to `q`.
// The fold is the perpendicular bisector of corner -> q; the part past it is mirrored over the page.
// Everything is a 2D affine matrix, so a turn changes transforms only: no layout, no repaint.
// Coordinates: the turning (right) page, spine at x = 0, top at y = 0. `cy` is the pulled corner's y (0 or ph).

/** CSS matrix(a, b, c, d, e, f): x' = a x + c y + e, y' = b x + d y + f. */
export type M = [number, number, number, number, number, number];
export interface Pt { x: number; y: number }

export const mul = (p: M, q: M): M => [
  p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3],
  p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5],
];
const inv = (m: M): M => {
  const d = m[0] * m[3] - m[1] * m[2];
  return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d];
};
export const css = (m: M) => `matrix(${m[0]},${m[1]},${m[2]},${m[3]},${m[4]},${m[5]})`;

export interface Fold {
  /** The corner after clamping. */ p: Pt;
  /** Side of the clip square (px); the clip covers the spine side of the fold. */ size: number;
  clip: M; front: M; back: M;
  /** Fold highlight inside the back page, and the shadow it casts on the page underneath (100x100 boxes). */ shade: M; cast: M;
  /** 0 flat, 1 fully turned. */ t: number;
}

export function fold(pw: number, ph: number, cy: number, q: Pt): Fold {
  // paper doesn't stretch: the corner stays within reach of both ends of the spine
  let { x, y } = q;
  const near = cy, far = ph - cy, diag = Math.hypot(pw, ph);
  let r = Math.hypot(x, y - near);
  if (r > pw) { x *= pw / r; y = near + ((y - near) * pw) / r; }
  r = Math.hypot(x, y - far);
  if (r > diag) { x *= diag / r; y = far + ((y - far) * diag) / r; }
  const len = Math.max(1e-3, Math.hypot(x - pw, y - cy));
  const ux = len > 1e-3 ? (x - pw) / len : -1, uy = len > 1e-3 ? (y - cy) / len : 0; // corner -> q
  const mx = (pw + x) / 2, my = (cy + y) / 2, L = 3 * (pw + ph);
  // clip square: right edge on the fold, its inside toward the spine
  const c = -ux, s = -uy;
  const clip: M = [c, s, -s, c, mx - c * L + (s * L) / 2, my - s * L - (c * L) / 2];
  const k = 2 * (mx * ux + my * uy);
  const mirror: M = [1 - 2 * ux * ux, -2 * ux * uy, -2 * ux * uy, 1 - 2 * uy * uy, k * ux, k * uy];
  const back = mul(mirror, [-1, 0, 0, 1, pw, 0]); // the back page lies face-down: flip it across the page, then over the fold
  const ci = inv(clip), sw = Math.min(len / 2, pw * 0.45) + 1, cw = pw * 0.3;
  return {
    p: { x, y }, size: L, clip, front: ci, back: mul(ci, back),
    shade: mul(inv(back), mul(clip, [sw / 100, 0, 0, L / 100, L - sw, 0])),
    cast: mul(clip, [cw / 100, 0, 0, L / 100, L, 0]),
    t: Math.min(1, Math.max(0, (pw - x) / (2 * pw))),
  };
}
