//! Tiny 2D physics for the yearbook "pile": discs with spin, friction, walls and a pointer grab.
//! No dependencies, no allocation. JS reads body state straight out of linear memory.

const MAX: usize = 96;
const STRIDE: usize = 4; // x, y, angle, radius

#[derive(Clone, Copy)]
struct Body { x: f32, y: f32, vx: f32, vy: f32, a: f32, w: f32, r: f32, inv_m: f32, inv_i: f32 }

const ZERO: Body = Body { x: 0.0, y: 0.0, vx: 0.0, vy: 0.0, a: 0.0, w: 0.0, r: 0.0, inv_m: 0.0, inv_i: 0.0 };

struct World {
    b: [Body; MAX], n: usize, out: [f32; MAX * STRIDE],
    w: f32, h: f32, gx: f32, gy: f32,
    grab: i32, gox: f32, goy: f32, tx: f32, ty: f32,
}

static mut WORLD: World = World {
    b: [ZERO; MAX], n: 0, out: [0.0; MAX * STRIDE], w: 800.0, h: 600.0, gx: 0.0, gy: 1800.0,
    grab: -1, gox: 0.0, goy: 0.0, tx: 0.0, ty: 0.0,
};

#[inline]
fn world() -> &'static mut World { unsafe { &mut *core::ptr::addr_of_mut!(WORLD) } }

const RESTITUTION: f32 = 0.28;
const FRICTION: f32 = 0.45;
const SUBSTEPS: u32 = 4;
/// Air drag per second: velocity falls to e^-DRAG of itself each second, the same at any frame rate.
/// High on purpose: Boss wants the pile to drift slowly, not fly.
const DRAG: f32 = 2.6;

#[no_mangle]
pub extern "C" fn reset(w: f32, h: f32) { let s = world(); s.n = 0; s.w = w; s.h = h; s.grab = -1; }

#[no_mangle]
pub extern "C" fn resize(w: f32, h: f32) { let s = world(); s.w = w; s.h = h; }

#[no_mangle]
pub extern "C" fn gravity(gx: f32, gy: f32) { let s = world(); s.gx = gx; s.gy = gy; }

/// Adds a disc; returns its id or -1 when full. Mass grows with area.
#[no_mangle]
pub extern "C" fn add(x: f32, y: f32, r: f32, vx: f32, vy: f32, spin: f32) -> i32 {
    let s = world();
    if s.n >= MAX || r <= 0.0 { return -1; }
    let m = r * r * 0.01;
    s.b[s.n] = Body { x, y, vx, vy, a: 0.0, w: spin, r, inv_m: 1.0 / m, inv_i: 2.0 / (m * r * r) };
    s.n += 1;
    (s.n - 1) as i32
}

#[no_mangle]
pub extern "C" fn count() -> u32 { world().n as u32 }

#[no_mangle]
pub extern "C" fn state() -> *const f32 { world().out.as_ptr() }

/// Topmost (last added wins) body under the point, or -1.
#[no_mangle]
pub extern "C" fn pick(x: f32, y: f32) -> i32 {
    let s = world();
    for i in (0..s.n).rev() {
        let b = &s.b[i];
        let (dx, dy) = (x - b.x, y - b.y);
        if dx * dx + dy * dy <= b.r * b.r { return i as i32; }
    }
    -1
}

/// Starts dragging body `id`, keeping the offset from where it was grabbed.
#[no_mangle]
pub extern "C" fn grab(id: i32, x: f32, y: f32) {
    let s = world();
    if id < 0 || id as usize >= s.n { return; }
    let b = &s.b[id as usize];
    s.grab = id; s.gox = b.x - x; s.goy = b.y - y; s.tx = x; s.ty = y;
}

#[no_mangle]
pub extern "C" fn drag(x: f32, y: f32) { let s = world(); s.tx = x; s.ty = y; }

/// Lets go; the body keeps the velocity it had while following the pointer.
#[no_mangle]
pub extern "C" fn release() { world().grab = -1; }

/// Pushes every body near (x, y) outward: a tap on empty space is a small blast.
#[no_mangle]
pub extern "C" fn blast(x: f32, y: f32, radius: f32, power: f32) {
    let s = world();
    for b in s.b[..s.n].iter_mut() {
        let (dx, dy) = (b.x - x, b.y - y);
        let d2 = dx * dx + dy * dy;
        if d2 < radius * radius && d2 > 1.0 {
            let d = d2.sqrt();
            let k = power * (1.0 - d / radius) / d;
            b.vx += dx * k; b.vy += dy * k - power * 0.25 * (1.0 - d / radius);
            b.w += (dx.signum()) * 4.0 * (1.0 - d / radius);
        }
    }
}

#[no_mangle]
pub extern "C" fn step(dt: f32) {
    let s = world();
    let dt = if dt > 1.0 / 30.0 { 1.0 / 30.0 } else { dt };
    let h = dt / SUBSTEPS as f32;
    for _ in 0..SUBSTEPS { substep(s, h); }
    for i in 0..s.n {
        let b = &s.b[i];
        let o = i * STRIDE;
        s.out[o] = b.x; s.out[o + 1] = b.y; s.out[o + 2] = b.a; s.out[o + 3] = b.r;
    }
}

fn substep(s: &mut World, h: f32) {
    let n = s.n;
    // Integrate velocities. The grabbed body follows the pointer with a stiff critically damped spring.
    for i in 0..n {
        let b = &mut s.b[i];
        if s.grab == i as i32 {
            let (tx, ty) = (s.tx + s.gox, s.ty + s.goy);
            let k = 0.35 / h; // close 35% of the gap per substep
            b.vx = (tx - b.x) * k; b.vy = (ty - b.y) * k;
            b.w *= 0.9;
        } else {
            b.vx += s.gx * h; b.vy += s.gy * h;
            let k = (-DRAG * h).exp();
            b.vx *= k; b.vy *= k; b.w *= 0.998;
        }
    }
    // Contacts: a few sequential-impulse iterations, discs against discs and the four walls.
    for _ in 0..3 {
        for i in 0..n {
            for j in (i + 1)..n { pair(s, i, j); }
            wall(s, i);
        }
    }
    for b in s.b[..n].iter_mut() { b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; }
    // Positional correction keeps stacks from sinking.
    for i in 0..n {
        for j in (i + 1)..n {
            let (a, c) = (s.b[i], s.b[j]);
            let (dx, dy) = (c.x - a.x, c.y - a.y);
            let rr = a.r + c.r;
            let d2 = dx * dx + dy * dy;
            if d2 >= rr * rr || d2 < 1e-6 { continue; }
            let d = d2.sqrt();
            let pen = (rr - d - 0.5).max(0.0) * 0.4 / (a.inv_m + c.inv_m);
            let (nx, ny) = (dx / d, dy / d);
            s.b[i].x -= nx * pen * a.inv_m; s.b[i].y -= ny * pen * a.inv_m;
            s.b[j].x += nx * pen * c.inv_m; s.b[j].y += ny * pen * c.inv_m;
        }
        let (w, hh) = (s.w, s.h);
        let b = &mut s.b[i];
        b.x = b.x.clamp(b.r, (w - b.r).max(b.r));
        b.y = b.y.clamp(b.r, (hh - b.r).max(b.r));
    }
}

fn pair(s: &mut World, i: usize, j: usize) {
    let (a, c) = (s.b[i], s.b[j]);
    let (dx, dy) = (c.x - a.x, c.y - a.y);
    let rr = a.r + c.r;
    let d2 = dx * dx + dy * dy;
    if d2 >= rr * rr || d2 < 1e-6 { return; }
    let d = d2.sqrt();
    let (nx, ny) = (dx / d, dy / d);
    let (tx, ty) = (-ny, nx);
    // Relative velocity at the contact point, spin included.
    let rvx = c.vx - a.vx;
    let rvy = c.vy - a.vy;
    let vn = rvx * nx + rvy * ny;
    if vn > 0.0 { return; }
    let sum = a.inv_m + c.inv_m;
    let jn = -(1.0 + RESTITUTION) * vn / sum;
    let vt = rvx * tx + rvy * ty - (a.w * a.r + c.w * c.r);
    let kt = sum + a.r * a.r * a.inv_i + c.r * c.r * c.inv_i;
    let jt = (-vt / kt).clamp(-FRICTION * jn, FRICTION * jn);
    let (px, py) = (nx * jn + tx * jt, ny * jn + ty * jt);
    let (ba, bc) = (&mut s.b[i] as *mut Body, &mut s.b[j] as *mut Body);
    unsafe {
        (*ba).vx -= px * a.inv_m; (*ba).vy -= py * a.inv_m; (*ba).w += jt * a.r * a.inv_i;
        (*bc).vx += px * c.inv_m; (*bc).vy += py * c.inv_m; (*bc).w += jt * c.r * c.inv_i;
    }
}

fn wall(s: &mut World, i: usize) {
    let (w, h) = (s.w, s.h);
    let b = &mut s.b[i];
    // (normal x, normal y, penetration) for floor, ceiling, left, right
    let walls = [(0.0, -1.0, b.y + b.r - h), (0.0, 1.0, b.r - b.y), (1.0, 0.0, b.r - b.x), (-1.0, 0.0, b.x + b.r - w)];
    for (nx, ny, pen) in walls {
        if pen < 0.0 { continue; }
        let vn = b.vx * nx + b.vy * ny;
        if vn >= 0.0 { continue; }
        let jn = -(1.0 + RESTITUTION) * vn / b.inv_m;
        let (tx, ty) = (-ny, nx);
        // Contact point sits at -n * r; its velocity includes the spin.
        let vt = b.vx * tx + b.vy * ty + b.w * b.r;
        let kt = b.inv_m + b.r * b.r * b.inv_i;
        let jt = (-vt / kt).clamp(-FRICTION * jn, FRICTION * jn);
        b.vx += (nx * jn + tx * jt) * b.inv_m;
        b.vy += (ny * jn + ty * jt) * b.inv_m;
        b.w += jt * b.r * b.inv_i;
    }
}
