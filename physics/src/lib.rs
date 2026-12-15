//! The yearbook's Rust core, compiled to WebAssembly. Two jobs, both too heavy or too hot for plain JS:
//!
//! 1. `surface`: bakes the leather book's colour, roughness/metal and normal maps (pebble grain,
//!    mottling, debossed foil) for the 3D cover, millions of pixels, in a worker at startup.
//! 2. `crowd_*`: the footer's walking crowd, stepped every frame and handed to JS depth-sorted.
//!
//! No dependencies and no wasm-bindgen: plain `extern "C"` exports, and JS reads results straight
//! out of linear memory. `src/wasm.ts` mirrors every export in TypeScript for when WASM can't load.

use core::ptr::addr_of_mut;

// ---------- memory for JS ----------

/// Reserves `n` bytes in linear memory for JS to fill or read. Pair every call with `dealloc`.
#[no_mangle]
pub extern "C" fn alloc(n: usize) -> *mut u8 {
    let mut v: Vec<u8> = Vec::with_capacity(n);
    let p = v.as_mut_ptr();
    core::mem::forget(v);
    p
}

/// Frees a block from `alloc`.
///
/// # Safety
/// `p` and `n` must come from one earlier `alloc(n)` call that was not freed yet.
#[no_mangle]
pub unsafe extern "C" fn dealloc(p: *mut u8, n: usize) {
    drop(Vec::from_raw_parts(p, 0, n));
}

// ---------- small deterministic PRNG (xorshift32) ----------

struct Rng(u32);
impl Rng {
    fn next(&mut self) -> f32 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.0 = x;
        (x >> 8) as f32 / 16_777_216.0
    }
}

// ---------- leather surface ----------

const TS: usize = 512; // grain tile size (power of two, tiles seamlessly)
const CELL: usize = 16; // Worley cell size in px
const NC: usize = TS / CELL;
const MG: usize = 24; // mottling grid

/// Pebble-grain height tile: Worley F2-F1 creases plus fine tooth. Seamless, built once per seed.
fn grain_tile(rng: &mut Rng) -> Vec<f32> {
    let mut pts = vec![0f32; NC * NC * 2];
    for p in pts.iter_mut() { *p = rng.next(); }
    let mut g = vec![0f32; TS * TS];
    for y in 0..TS {
        for x in 0..TS {
            let (cx, cy) = (x / CELL, y / CELL);
            let (mut f1, mut f2) = (9f32, 9f32);
            for j in -1i32..=1 {
                for i in -1i32..=1 {
                    let gx = (cx as i32 + i).rem_euclid(NC as i32) as usize;
                    let gy = (cy as i32 + j).rem_euclid(NC as i32) as usize;
                    let k = (gy * NC + gx) * 2;
                    let dx = ((cx as i32 + i) as f32 + pts[k]) * CELL as f32 - x as f32;
                    let dy = ((cy as i32 + j) as f32 + pts[k + 1]) * CELL as f32 - y as f32;
                    let d = (dx * dx + dy * dy).sqrt() / CELL as f32;
                    if d < f1 { f2 = f1; f1 = d; } else if d < f2 { f2 = d; }
                }
            }
            g[y * TS + x] = ((f2 - f1) * 2.6).min(1.0).powf(0.6) * 0.85 + rng.next() * 0.15;
        }
    }
    g
}

/// Separable box blur, radius `r`, edges clamped. Running sums: O(w*h) whatever the radius.
fn blur(src: &[f32], w: usize, h: usize, r: usize) -> Vec<f32> {
    let n = (2 * r + 1) as f32;
    let mut tmp = vec![0f32; w * h];
    let mut out = vec![0f32; w * h];
    let cl = |v: i64, hi: usize| v.clamp(0, hi as i64 - 1) as usize;
    for y in 0..h {
        let o = y * w;
        let mut s = 0f32;
        for x in -(r as i64)..=(r as i64) { s += src[o + cl(x, w)]; }
        for x in 0..w {
            tmp[o + x] = s / n;
            s += src[o + cl(x as i64 + r as i64 + 1, w)] - src[o + cl(x as i64 - r as i64, w)];
        }
    }
    for x in 0..w {
        let mut s = 0f32;
        for y in -(r as i64)..=(r as i64) { s += tmp[cl(y, h) * w + x]; }
        for y in 0..h {
            out[y * w + x] = s / n;
            s += tmp[cl(y as i64 + r as i64 + 1, h) * w + x] - tmp[cl(y as i64 - r as i64, h) * w + x];
        }
    }
    out
}

/// Bakes one leather surface into `out`: three RGBA8 images back to back (colour, ORM, normal),
/// each `w*h*4` bytes, rows bottom-up so they upload to WebGL as-is.
///
/// * `foil`: `w*h` bytes, 255 where champagne foil is stamped, or null for plain leather.
/// * `groove`: x of the hinge groove near the spine, or negative for none.
/// * `leather`: base colour as 0xRRGGBB. `strength`: normal-map depth.
///
/// # Safety
/// `out` must point to `w*h*12` writable bytes and `foil` (if not null) to `w*h` readable bytes.
#[no_mangle]
pub unsafe extern "C" fn surface(w: usize, h: usize, foil: *const u8, groove: f32, leather: u32, strength: f32, seed: u32, out: *mut u8) {
    let mut rng = Rng(seed.max(1));
    let grain = grain_tile(&mut rng);
    let mot: Vec<f32> = (0..MG * MG).map(|_| rng.next()).collect();
    let mottle = |u: f32, v: f32| {
        let (x, y) = (u * (MG - 1) as f32, v * (MG - 1) as f32);
        let (xi, yi) = (x as usize, y as usize);
        let (fx, fy) = (x - xi as f32, y - yi as f32);
        let (x1, y1) = ((xi + 1).min(MG - 1), (yi + 1).min(MG - 1));
        let (a, b, c, d) = (mot[yi * MG + xi], mot[yi * MG + x1], mot[y1 * MG + xi], mot[y1 * MG + x1]);
        a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
    };
    let n = w * h;
    let m: Vec<f32> = if foil.is_null() { vec![0.0; n] } else {
        core::slice::from_raw_parts(foil, n).iter().map(|&v| v as f32 / 255.0).collect()
    };
    let mb = if foil.is_null() { vec![0.0; n] } else { blur(&m, w, h, 3) };
    let out = core::slice::from_raw_parts_mut(out, n * 12);
    let (col, rest) = out.split_at_mut(n * 4);
    let (orm, nor) = rest.split_at_mut(n * 4);
    let lc = [((leather >> 16) & 255) as f32, ((leather >> 8) & 255) as f32, (leather & 255) as f32];
    const FOIL: [f32; 3] = [238.0, 214.0, 168.0];
    let mut hgt = vec![0f32; n];
    for y in 0..h {
        let fy = (h - 1 - y) * w; // flipped row for WebGL upload
        for x in 0..w {
            let i = y * w + x;
            let g = grain[(y & (TS - 1)) * TS + (x & (TS - 1))];
            let (mi, mo) = (m[i], mottle(x as f32 / w as f32, y as f32 / h as f32));
            let gr = if groove >= 0.0 { -0.9 * (-((x as f32 - groove).powi(2)) / 90.0).exp() } else { 0.0 };
            hgt[i] = g * 0.55 * (1.0 - mi) - mb[i] * 1.1 + gr;
            let shade = 0.78 + 0.32 * g + 0.16 * (mo - 0.5);
            let fs = 0.9 + 0.1 * mo + 0.06 * (rng.next() - 0.5);
            let p = (fy + x) * 4;
            for c in 0..3 { col[p + c] = (lc[c] * shade * (1.0 - mi) + FOIL[c] * fs * mi).clamp(0.0, 255.0) as u8; }
            col[p + 3] = 255;
            orm[p] = 255;
            orm[p + 1] = (255.0 * ((0.5 + 0.22 * (1.0 - g) + 0.08 * mo) * (1.0 - mi) + (0.2 + 0.06 * mo) * mi)) as u8;
            orm[p + 2] = (255.0 * mi) as u8;
            orm[p + 3] = 255;
        }
    }
    for y in 0..h {
        let fy = (h - 1 - y) * w;
        for x in 0..w {
            let i = y * w + x;
            let (xl, xr) = (if x > 0 { i - 1 } else { i }, if x + 1 < w { i + 1 } else { i });
            let (yu, yd) = (if y > 0 { i - w } else { i }, if y + 1 < h { i + w } else { i });
            let nx = -(hgt[xr] - hgt[xl]) * strength;
            let ny = -(hgt[yu] - hgt[yd]) * strength;
            let l = (nx * nx + ny * ny + 1.0).sqrt();
            let p = (fy + x) * 4;
            nor[p] = ((nx / l * 0.5 + 0.5) * 255.0) as u8;
            nor[p + 1] = ((ny / l * 0.5 + 0.5) * 255.0) as u8;
            nor[p + 2] = ((1.0 / l * 0.5 + 0.5) * 255.0) as u8;
            nor[p + 3] = 255;
        }
    }
}

// ---------- footer crowd ----------

const MAXW: usize = 64;
const STRIDE: usize = 6; // x, top y, width, height, sprite, facing (1 or -1)

#[derive(Clone, Copy)]
struct Walker { x: f32, base: f32, w: f32, h: f32, v: f32, phase: f32, depth: f32, sprite: u32, dir: f32 }

const IDLE: Walker = Walker { x: 0.0, base: 0.0, w: 0.0, h: 0.0, v: 0.0, phase: 0.0, depth: 0.0, sprite: 0, dir: 1.0 };

struct Crowd { w: [Walker; MAXW], n: usize, width: f32, height: f32, peep: f32, aspect: f32, sprites: u32, rng: Rng, out: [f32; MAXW * STRIDE], order: [u8; MAXW] }

static mut CROWD: Crowd = Crowd {
    w: [IDLE; MAXW], n: 0, width: 800.0, height: 200.0, peep: 160.0, aspect: 0.74, sprites: 1, rng: Rng(2022),
    out: [0.0; MAXW * STRIDE], order: [0; MAXW],
};

#[inline]
fn crowd() -> &'static mut Crowd { unsafe { &mut *addr_of_mut!(CROWD) } }

impl Crowd {
    fn spawn(&mut self, i: usize, anywhere: bool) {
        let r = &mut self.rng;
        let depth = r.next();
        let h = self.peep * (0.8 + 0.2 * depth);
        let w = h * self.aspect;
        let dir = if r.next() < 0.5 { 1.0 } else { -1.0 };
        let cross = 11.0 + r.next() * 7.0; // seconds to cross the stage
        let x = if anywhere { r.next() * (self.width + w) - w } else if dir > 0.0 { -w - r.next() * w } else { self.width + r.next() * w };
        self.w[i] = Walker {
            x, w, h, dir, depth,
            base: self.height + depth * self.peep * 0.08,
            v: (self.width + w) / cross * dir,
            phase: r.next() * core::f32::consts::TAU,
            sprite: (r.next() * self.sprites as f32) as u32 % self.sprites.max(1),
        };
    }
}

/// Starts a crowd on a `width` x `height` stage with peeps `peep` px tall. `aspect` is sprite width/height.
/// Returns how many walkers it made.
#[no_mangle]
pub extern "C" fn crowd_reset(width: f32, height: f32, peep: f32, aspect: f32, sprites: u32, seed: u32) -> u32 {
    let c = crowd();
    c.width = width; c.height = height; c.peep = peep; c.aspect = aspect; c.sprites = sprites.max(1); c.rng = Rng(seed.max(1));
    c.n = ((width / (peep * aspect * 0.55)) as usize).clamp(4, MAXW);
    for i in 0..c.n { c.spawn(i, true); }
    c.n as u32
}

/// Advances the crowd by `dt` seconds and writes it, back to front, to the buffer at `crowd_out`.
#[no_mangle]
pub extern "C" fn crowd_step(dt: f32) -> u32 {
    let c = crowd();
    let dt = dt.clamp(0.0, 0.1);
    for i in 0..c.n {
        let k = &mut c.w[i];
        k.x += k.v * dt;
        k.phase += dt * 9.0;
        let gone = if k.dir > 0.0 { k.x > c.width } else { k.x < -k.w };
        if gone { c.spawn(i, false); }
    }
    for i in 0..c.n { c.order[i] = i as u8; }
    let ws = c.w;
    c.order[..c.n].sort_unstable_by(|a, b| ws[*a as usize].depth.total_cmp(&ws[*b as usize].depth));
    for (slot, &i) in c.order[..c.n].iter().enumerate() {
        let k = &ws[i as usize];
        let bob = k.phase.sin().abs() * k.h * 0.035;
        let o = slot * STRIDE;
        c.out[o..o + STRIDE].copy_from_slice(&[k.x, k.base - k.h - bob + k.h * 0.035, k.w, k.h, k.sprite as f32, k.dir]);
    }
    c.n as u32
}

/// Pointer to the crowd's draw list: `crowd_step()` rows of `STRIDE` f32s.
#[no_mangle]
pub extern "C" fn crowd_out() -> *const f32 { crowd().out.as_ptr() }

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn surface_is_opaque_and_foil_is_metal() {
        let (w, h) = (64usize, 32usize);
        let mut foil = vec![0u8; w * h];
        for v in foil.iter_mut().take(w * 4) { *v = 255; } // top four rows stamped
        let mut out = vec![0u8; w * h * 12];
        unsafe { surface(w, h, foil.as_ptr(), -1.0, 0x1b1b1e, 2.2, 7, out.as_mut_ptr()) };
        let n = w * h * 4;
        assert!(out[..n].chunks(4).all(|p| p[3] == 255));
        // row 0 (stamped) is written last, bottom-up: its ORM metal channel is full
        let last = (h - 1) * w * 4;
        assert_eq!(out[n + last + 2], 255);
        assert_eq!(out[n + 2], 0);
    }

    #[test]
    fn crowd_walks_and_sorts_back_to_front() {
        let n = crowd_reset(1200.0, 200.0, 150.0, 0.74, 105, 9) as usize;
        assert!(n >= 4);
        for _ in 0..600 { crowd_step(1.0 / 60.0); }
        let c = crowd();
        let depth: Vec<f32> = c.order[..n].iter().map(|&i| c.w[i as usize].depth).collect();
        assert!(depth.windows(2).all(|p| p[0] <= p[1]));
        assert!(c.out[..n * STRIDE].chunks(STRIDE).all(|r| r[4] < 105.0 && (r[5] == 1.0 || r[5] == -1.0)));
    }
}
