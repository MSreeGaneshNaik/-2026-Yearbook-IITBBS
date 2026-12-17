/** Fade-and-rise reveal: anything with class "rv" animates in the first time it scrolls or turns into view.
 *  Blocks that arrive together get their order as --n, so one CSS rule staggers any page (no per-layout delays). */
const io = typeof IntersectionObserver === "function"
  ? new IntersectionObserver((es) => {
      let n = 0;
      for (const e of es) {
        if (!e.isIntersecting) continue;
        const t = e.target as HTMLElement;
        t.style.setProperty("--n", String(Math.min(n++, 8)));
        t.classList.add("in");
        io!.unobserve(t);
      }
    }, { threshold: 0.12 })
  : null;

export function reveal(root: ParentNode = document) {
  for (const el of root.querySelectorAll(".rv:not(.in)")) io ? io.observe(el) : el.classList.add("in");
}

/** Plays a page's reveal again (preview only). */
export function replay(root: ParentNode) {
  const els = [...root.querySelectorAll<HTMLElement>(".rv.in")];
  for (const el of els) { el.classList.remove("in"); el.style.transition = "none"; }
  void (root as HTMLElement).offsetWidth;
  for (const el of els) el.style.transition = "";
  reveal(root);
}
