//! The yearbook's Rust core, compiled to WebAssembly. One job, too heavy for plain JS:
//! `surface` bakes the leather book's colour, roughness/metal and normal maps (pebble grain,
//! mottling, debossed foil) for the 3D cover, millions of pixels, in a worker at startup.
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
}
