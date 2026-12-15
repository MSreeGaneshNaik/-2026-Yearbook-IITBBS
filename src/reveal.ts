/** Fade-and-rise reveal: anything with class "rv" animates in the first time it scrolls or turns into view. */
const io = typeof IntersectionObserver === "function"
  ? new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { e.target.classList.add("in"); io!.unobserve(e.target); }
    }, { threshold: 0.12 })
  : null;

export function reveal(root: ParentNode = document) {
  for (const el of root.querySelectorAll(".rv:not(.in)")) io ? io.observe(el) : el.classList.add("in");
}
