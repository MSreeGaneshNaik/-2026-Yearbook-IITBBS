// The landing piece: a 3D yearbook in CSS 3D, driven by springs.
// Click or Enter opens the cover to the introduction and the rules; again turns to the contents.
import { Spring, animate } from "./spring";
import { wheelMark } from "./mark";
import { h } from "./dom";

export function mountBook(host: HTMLElement, cover: string) {
  const leaves: HTMLElement[] = [];
  const face = (cls: string, ...kids: (Node | string)[]) => h("div", { class: "face " + cls }, ...kids);

  const intro = face("page back",
    h("p", { class: "folio" }, "Introduction"),
    h("h2", {}, "Four years, one batch"),
    h("p", {}, "These are the graduates of 2026 from IIT Bhubaneswar, in their own words: the memories, the confessions, the lessons and the people who got each other through it."),
    h("p", {}, "Every page here was written by the person on it. Nothing was edited except the typos the scanner made."),
  );
  const rules = face("page front",
    h("p", { class: "folio" }, "Rules of the book"),
    h("h2", {}, "Read these first"),
    h("ol", { class: "rules" },
      h("li", {}, "Find yourself, then find your people."),
      h("li", {}, "One page per person. Send it again to fix a typo; the newest one wins."),
      h("li", {}, "Keep it printable. Your juniors will read this."),
      h("li", {}, "What happened in the hostel stays in the confession box."),
      h("li", {}, "Throw the photos around. They bounce."),
    ),
  );
  const contents = face("page back",
    h("p", { class: "folio" }, "Contents"),
    h("h2", {}, "Where to go"),
    h("ul", { class: "toc" },
      h("li", {}, h("a", { href: "#students" }, "Every student, by program and branch")),
      h("li", {}, h("a", { href: "#search" }, "Search anyone, any answer")),
      h("li", {}, h("a", { href: "#gallery" }, "Flip the printed pages")),
      h("li", {}, h("a", { href: "#add" }, "Add or fix your page")),
    ),
  );
  const last = face("page front end",
    h("p", { class: "folio" }, "Class of 2026"),
    h("h2", {}, "Turn the page"),
    h("a", { class: "seal-btn", href: "#students" }, wheelMark(40, true), h("span", {}, h("b", {}, "Enter the yearbook"), h("small", {}, "IIT Bhubaneswar · Class of 2026"))),
  );

  const coverImg = h("img", { src: cover, alt: "", width: "1557", height: "1999", decoding: "async", fetchpriority: "high" });
  const leaf1 = h("div", { class: "leaf" }, face("cover front", coverImg), intro);
  const leaf2 = h("div", { class: "leaf" }, rules, contents);
  leaves.push(leaf1, leaf2);

  const book = h("div", { class: "book" },
    h("div", { class: "board" }),
    h("div", { class: "block" }, h("div", { class: "edge right" }), h("div", { class: "edge top" }), h("div", { class: "edge bottom" }), last),
    h("div", { class: "spine" }),
    leaf2, leaf1,
  );
  const hit = h("button", { class: "book-hit", type: "button", "aria-label": "Open the yearbook" });
  const nav = h("div", { class: "book-nav" },
    h("button", { type: "button", class: "chip", "data-act": "prev" }, "Back"),
    h("button", { type: "button", class: "chip", "data-act": "next" }, "Next page"),
    h("button", { type: "button", class: "chip", "data-act": "close" }, "Close"),
  );
  const stage = h("div", { class: "book-stage" }, book, hit);
  host.append(stage, nav);

  // springs: leaf angles, tilt and the shift that centres the open spread
  const angle = leaves.map(() => new Spring(0, 0, 120, 21));
  const tx = new Spring(-14), ty = new Spring(-26), shift = new Spring(0, 0, 140, 24);
  let page = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const render = () => {
    book.style.transform = `translateX(${shift.x}%) rotateX(${tx.x}deg) rotateY(${ty.x}deg)`;
    leaves.forEach((l, i) => { l.style.transform = `rotateY(${angle[i].x}deg)`; l.style.zIndex = String(angle[i].x < -90 ? 10 + i : 20 - i);
      // Safari can ignore backface-visibility inside preserve-3d; hide the face that points away ourselves.
      const turned = angle[i].x < -90, [front, back] = l.children as unknown as HTMLElement[];
      front.style.visibility = turned ? "hidden" : ""; back.style.visibility = turned ? "" : "hidden"; });
  };
  const run = () => animate((dt) => {
    let moving = false;
    for (const s of [...angle, tx, ty, shift]) { if (reduced) { s.x = s.target; s.v = 0; } else moving = s.step(dt) || moving; }
    render();
    return moving;
  });

  const go = (p: number) => {
    page = Math.max(0, Math.min(leaves.length, p));
    angle.forEach((s, i) => (s.target = i < page ? -180 : 0));
    // a leaf turned mid-flight inherits its velocity: the spring just re-targets
    shift.target = page ? 50 : 0;
    tx.target = page ? 6 : -14; ty.target = page ? 0 : -26;
    stage.classList.toggle("open", page > 0);
    nav.classList.toggle("show", page > 0);
    hit.setAttribute("aria-label", page === 0 ? "Open the yearbook" : page < leaves.length ? "Turn the page" : "Close the yearbook");
    hit.hidden = page === leaves.length;
    run();
  };

  hit.addEventListener("click", () => go(page + 1));
  nav.addEventListener("click", (e) => {
    const act = (e.target as HTMLElement).closest("button")?.dataset.act;
    if (act === "next") go(page + 1); else if (act === "prev") go(page - 1); else if (act === "close") go(0);
  });
  stage.addEventListener("keydown", (e) => { if (e.key === "Escape") go(0); });

  // closed book leans toward the pointer
  stage.addEventListener("pointermove", (e) => {
    if (page) return;
    const r = stage.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    ty.target = -26 + px * 30; tx.target = -14 - py * 18; run();
  });
  stage.addEventListener("pointerleave", () => { if (!page) { ty.target = -26; tx.target = -14; run(); } });
  render();
  return { go };
}
