// Loading screen "Sapling": the IITBBS emblem assembles while the 3D book loads.
// The torch rises out of the book line, the ring closes, the ribbon unfurls, then the lettering settles.
// When the page is ready the emblem flies into the header's logo spot while the page reveals around it.
// Only transform and opacity animate (Web Animations API), so it runs on the compositor.
// The overlay itself is plain HTML in index.html, so it paints before any script runs.
import "./styles/loader.css";

const NS = "http://www.w3.org/2000/svg";
const EXPO = "cubic-bezier(.16,1,.3,1)";
const ASSEMBLE = 1950; // ms until the emblem is whole
const SHOWN_MIN = 2300; // never cut the animation short, even on a warm cache
const FLY = 1050; // emblem -> header logo

// emblem.svg path indices (99 paths, painted in this order in the original file)
const RING = [0, 4], RIBBON = [1, 5], LEAF = [2, 3, 6];
const CORE = [7, 41, 46, 48, 53, 54, 55, 56, 58, 62, 66, 68, 72, 76, 78, 85, 87, 88, 90, 91, 93, 95, 96, 97, 98]; // book + "2008"

/** done() says the page is ready; it resolves when the loader starts handing over to the page. */
export interface Loader { done(): Promise<void> }

export function mountLoader(emblemSvg: Promise<string>): Loader {
  const el = document.getElementById("loader");
  const html = document.documentElement;
  if (!el) { html.classList.remove("ld-on"); return { done: () => Promise.resolve() }; }
  const root: HTMLElement = el;
  const emb = root.querySelector<HTMLElement>(".ld-emb")!, bar = root.querySelector<HTMLElement>(".ld-bar i")!;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const t0 = performance.now();
  let ready = false, finished = false, exit!: () => void;
  const exited = new Promise<void>((r) => (exit = r));
  root.classList.add("js"); // turns off the CSS-only safety timeout
  setTimeout(() => finish(), 12000); // a stalled load never traps the visitor behind the loader

  const an = (e: Element, kf: Keyframe[], dur: number, delay = 0, ease = EXPO, extra: KeyframeAnimationOptions = {}) =>
    e.animate(kf, { duration: dur, delay, easing: ease, fill: "both", ...extra });

  const layer = (paths: SVGPathElement[], ids: number[]) => {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 2580 2385");
    s.setAttribute("class", "ld-ly");
    s.setAttribute("aria-hidden", "true");
    for (const i of ids) {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", paths[i].getAttribute("d") ?? "");
      p.setAttribute("fill", paths[i].getAttribute("fill") ?? "#1F2A3A");
      s.appendChild(p);
    }
    return s;
  };

  void emblemSvg.then((txt) => {
    if (finished) return;
    const paths = [...new DOMParser().parseFromString(txt, "image/svg+xml").querySelectorAll("path")];
    if (paths.length < 99) { finish(); return; }
    const all = paths.map((_, i) => i);
    const core = new Set([...RING, ...RIBBON, ...LEAF, ...CORE]);
    const text = all.filter((i) => !core.has(i));
    if (reduce) {
      emb.appendChild(layer(paths, all));
      an(emb, [{ opacity: 0 }, { opacity: 1 }], 400, 0, "ease-out");
      return;
    }
    const halo = document.createElement("div"); halo.className = "ld-halo"; emb.appendChild(halo);
    const ring = emb.appendChild(layer(paths, RING));
    const rib = emb.appendChild(layer(paths, RIBBON));
    const clip = document.createElement("div"); clip.className = "ld-clip"; emb.appendChild(clip);
    const leaf = clip.appendChild(layer(paths, [...LEAF, ...CORE]));
    const txt2 = emb.appendChild(layer(paths, text));
    rib.style.transformOrigin = "50% 75%";
    an(halo, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], 1600, 100);
    an(ring, [{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, transform: "none" }], 1000);
    an(leaf, [{ transform: "translateY(78%)" }, { transform: "none" }], 1400, 260);
    an(rib, [{ opacity: 0, transform: "scaleX(.18)" }, { opacity: 1, transform: "none" }], 1000, 650);
    an(txt2, [{ opacity: 0, transform: "translateY(2%)" }, { opacity: 1, transform: "none" }], 800, 1150);
    an(root.querySelector(".ld-cap")!, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], 600, 120);
    // once whole, the emblem floats gently (never spins) until the page is ready
    an(root.querySelector(".ld-float")!, [{ transform: "none" }, { transform: "translateY(-3.5%)" }, { transform: "none" }], 4200, ASSEMBLE, "ease-in-out", { iterations: Infinity, fill: "none" });
  }).catch(() => finish());

  // progress: eases to 85% over the assembly, the last 15% lands when the book is ready
  const crawl = an(bar, [{ transform: "scaleX(0)" }, { transform: "scaleX(.85)" }], ASSEMBLE + 600, 0, "cubic-bezier(.4,0,.2,1)");

  function finish() {
    if (finished) return;
    finished = true;
    crawl.pause();
    const from = getComputedStyle(bar).transform;
    an(bar, [{ transform: from }, { transform: "scaleX(1)" }], 320, 0, "ease-out");
    const fl = root.querySelector<HTMLElement>(".ld-float")!, logo = document.querySelector<HTMLElement>(".brand img");
    if (reduce || !logo || !emb.childElementCount) {
      const out = an(root, [{ opacity: 1 }, { opacity: 0 }], 520, 300, "cubic-bezier(.4,0,.2,1)");
      html.classList.remove("ld-on");
      exit();
      out.onfinish = () => { root.getAnimations({ subtree: true }).forEach((a) => a.cancel()); root.remove(); };
      return;
    }
    setTimeout(() => {
      root.style.pointerEvents = "none";
      // freeze the float where it is and fly from there into the header logo's box (origin top-left, so scale = width ratio)
      const a = fl.getBoundingClientRect();
      for (const x of fl.getAnimations()) x.cancel();
      const b = fl.getBoundingClientRect(), t = logo.getBoundingClientRect();
      const fly = an(fl, [
        { transform: `translate3d(${a.left - b.left}px,${a.top - b.top}px,0)` },
        { transform: `translate3d(${t.left - b.left}px,${t.top - b.top}px,0) scale(${t.width / b.width})` },
      ], FLY, 0, "cubic-bezier(.7,0,.22,1)");
      // the last stretch cross-fades into the header's own logo, which sits exactly under it by then
      const x = (FLY - 130) / FLY; // the flight is 99% home by then, so the two never show side by side
      an(emb, [{ opacity: 1, offset: x }, { opacity: 0 }], FLY, 0, "linear");
      an(logo, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: x }], FLY, 0, "linear", { fill: "backwards" });
      an(root.querySelector(".ld-cap")!, [{ opacity: 0 }], 260, 0, "ease-out");
      const halo = root.querySelector(".ld-halo");
      if (halo) an(halo, [{ opacity: 0 }], 420, 0, "ease-out");
      an(root.querySelector(".ld-bg")!, [{ opacity: 0 }], 820, 120, "cubic-bezier(.4,0,.2,1)");
      // the page reveals while the emblem is in the air: header first (so the logo has a home), then title, symbols, book
      html.classList.remove("ld-on");
      html.classList.add("ld-fly");
      an(document.querySelector(".top")!, [{ opacity: 0, transform: "translate3d(0,-14px,0)", offset: 0 }], 700, 120, EXPO, { fill: "backwards" });
      const syms = document.querySelector(".syms");
      if (syms) an(syms, [{ opacity: 0, offset: 0 }], 1100, 260, "ease-out", { fill: "backwards" });
      exit();
      fly.onfinish = () => { html.classList.remove("ld-fly"); root.getAnimations({ subtree: true }).forEach((x) => x.cancel()); root.remove(); };
    }, 280); // let the bar land first
  }

  return {
    done() {
      if (!ready) {
        ready = true;
        const wait = reduce ? 0 : Math.max(0, SHOWN_MIN - (performance.now() - t0));
        setTimeout(finish, wait);
      }
      return exited;
    },
  };
}
