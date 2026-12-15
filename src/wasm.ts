// Loads the Rust core (physics/src/lib.rs, built to physics.wasm). If WebAssembly can't start (a very old
// browser or a strict sandbox), `plain` stands in: foil on flat leather and no crowd, so the page still works.

export interface Core {
  /** Colour, ORM and normal maps for a leather surface: w*h*12 bytes, three RGBA images, rows bottom-up. */
  surface(w: number, h: number, foil: Uint8Array | null, groove: number, leather: number, strength: number, seed: number): Uint8Array;
  crowdReset(width: number, height: number, peep: number, aspect: number, sprites: number, seed: number): number;
  /** Steps the crowd; returns rows of [x, top, w, h, sprite, facing], back to front. */
  crowdStep(dt: number): Float32Array;
}

interface Exports {
  memory: WebAssembly.Memory;
  alloc(n: number): number; dealloc(p: number, n: number): void;
  surface(w: number, h: number, foil: number, groove: number, leather: number, strength: number, seed: number, out: number): void;
  crowd_reset(w: number, h: number, peep: number, aspect: number, sprites: number, seed: number): number;
  crowd_step(dt: number): number; crowd_out(): number;
}

let core: Promise<Core> | null = null;
export const loadCore = (url: string) => (core ??= fromWasm(url).catch(() => plain));

async function fromWasm(url: string): Promise<Core> {
  const r = await fetch(url, { credentials: "same-origin" });
  if (!r.ok) throw new Error(`wasm ${r.status}`);
  const { instance } = await WebAssembly.instantiate(await r.arrayBuffer(), {});
  const x = instance.exports as unknown as Exports;
  return {
    surface(w, h, foil, groove, leather, strength, seed) {
      const n = w * h * 12, fp = foil ? x.alloc(foil.length) : 0, op = x.alloc(n);
      if (foil) new Uint8Array(x.memory.buffer, fp, foil.length).set(foil);
      x.surface(w, h, fp, groove, leather, strength, seed, op);
      const out = new Uint8Array(x.memory.buffer, op, n).slice();
      x.dealloc(op, n); if (foil) x.dealloc(fp, foil.length);
      return out;
    },
    crowdReset: (...a) => x.crowd_reset(...a),
    crowdStep(dt) { const n = x.crowd_step(dt); return new Float32Array(x.memory.buffer, x.crowd_out(), n * 6); },
  };
}

// shortcut: no grain and no walking crowd without WebAssembly, fine while every current browser runs it.
const plain: Core = {
  surface(w, h, foil, _groove, leather) {
    const n = w * h, o = new Uint8Array(n * 12), L = [(leather >> 16) & 255, (leather >> 8) & 255, leather & 255], F = [238, 214, 168];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const m = (foil ? foil[y * w + x] : 0) / 255, p = ((h - 1 - y) * w + x) * 4;
      for (let c = 0; c < 3; c++) o[p + c] = L[c] + (F[c] - L[c]) * m;
      o[p + 3] = o[n * 4 + p] = o[n * 4 + p + 3] = o[n * 8 + p + 2] = o[n * 8 + p + 3] = 255;
      o[n * 4 + p + 1] = 140 - 89 * m; o[n * 4 + p + 2] = 255 * m; // roughness, metal
      o[n * 8 + p] = o[n * 8 + p + 1] = 128; // flat normal
    }
    return o;
  },
  crowdReset: () => 0,
  crowdStep: () => new Float32Array(0),
};
