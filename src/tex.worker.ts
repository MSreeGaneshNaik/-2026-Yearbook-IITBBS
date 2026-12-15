// Bakes leather surfaces off the main thread, so scrolling stays smooth while the book is being made.
import { loadCore } from "./wasm";

export interface Job { id: number; wasm: string; w: number; h: number; foil: Uint8Array | null; groove: number; leather: number; strength: number; seed: number }

self.onmessage = async ({ data: j }: MessageEvent<Job>) => {
  const core = await loadCore(j.wasm);
  const out = core.surface(j.w, j.h, j.foil, j.groove, j.leather, j.strength, j.seed);
  (self as unknown as Worker).postMessage({ id: j.id, out }, [out.buffer]);
};
