// One person's page, in two states.
// Cover (design H): a misty full-bleed portrait with the name in light caps and one pill, "Read the page".
// Reading (design J): the card morphs, graphite and champagne, photo up top, answers rising underneath.
import { h, asset, ui } from "./dom";
import { QUESTIONS, SHORT, type AnswerKey, type Student } from "./types";
import { kindsFor, objectIcon } from "./objects";
import { loadStudio } from "./physics";

const ORDER: AnswerKey[] = ["life_lesson", "precious_memory", "will_miss", "best_about_batch", "funny_moment", "personality_change", "confession", "partners_in_crime"];
let dlg: HTMLDialogElement | null = null;
let lastFocus: Element | null = null;
let reading = false;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const desk = matchMedia("(min-width: 960px)");
desk.addEventListener("change", () => { const b = dlg?.querySelector<HTMLElement>(".p-body"); if (b) b.inert = !desk.matches && !reading; });

function firstSentence(t: string, max = 90) {
  const f = Array.from(t.split(/(?<=[.!?])\s/)[0]); // code points, so an emoji is never cut in half
  return f.length > max ? f.slice(0, max - 2).join("") + "…" : f.join("");
}

export function closeProfile() {
  if (!dlg?.open) return;
  dlg.classList.remove("on");
  const d = dlg;
  setTimeout(() => { d.close(); (lastFocus as HTMLElement | null)?.focus?.(); }, reduced() ? 0 : 240);
}

function setReading(on: boolean) {
  reading = on;
  if (!dlg) return;
  dlg.classList.toggle("reading", on);
  dlg.querySelector(".p-read")?.setAttribute("aria-expanded", String(on));
  const body = dlg.querySelector<HTMLElement>(".p-body");
  if (body) { body.inert = !on && !desk.matches; if (on) body.scrollTop = 0; }
  if (on) dlg.querySelector<HTMLElement>(".p-body h3")?.focus({ preventScroll: true });
}

export function openProfile(s: Student, all: Student[], _dark: boolean) {
  const idx = all.findIndex((x) => x.id === s.id);
  const prev = all[(idx - 1 + all.length) % all.length], next = all[(idx + 1) % all.length];
  const fresh = !dlg?.open;
  if (!dlg) {
    dlg = h("dialog", { class: "profile", "aria-label": "Student page" }) as HTMLDialogElement;
    document.body.append(dlg);
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); if (reading) setReading(false); else location.hash = "#students"; });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) location.hash = "#students"; });
    dlg.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") dlg!.querySelector<HTMLAnchorElement>("a.next")?.click();
      if (e.key === "ArrowLeft") dlg!.querySelector<HTMLAnchorElement>("a.prev")?.click();
    });
    let sx = 0, sy = 0;
    dlg.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; });
    dlg.addEventListener("pointerup", (e) => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (e.pointerType !== "mouse" && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6)
        dlg!.querySelector<HTMLAnchorElement>(dx < 0 ? "a.next" : "a.prev")?.click();
    });
  }
  if (fresh) reading = false;

  const name = s.nickname || s.name;
  const quote = firstSentence(s.answers.confession || "");
  const photoSrc = asset(s.photo);
  const photo = s.photo ? h("img", { class: "p-img", src: photoSrc, alt: s.name, decoding: "async", width: "408", height: "540" }) : h("div", { class: "p-img nophoto" }, s.name[0] ?? "");
  const printed = s.pageImage ? h("img", { class: "printed", src: asset(s.pageImage), alt: `Printed page ${s.page}: ${s.name}`, loading: "lazy", decoding: "async", width: "1080", height: "1387" }) : null;

  // cover state
  const top = h("div", { class: "p-top" },
    s.photo ? h("img", { src: photoSrc, alt: "", width: "56", height: "56" }) : h("span", { class: "sr-dot" }, s.name[0]),
    h("div", {}, h("p", { class: "cap" }, s.name), h("p", { class: "muted" }, `${s.program} · ${s.branch} · Class of 2026`)));
  const coverTitle = h("div", { class: "p-cover-title" }, h("h2", { id: "p-name" }, name), quote ? h("p", {}, quote) : null);
  const badge = h("p", { class: "p-badge" }, "’26");
  const read = h("button", { type: "button", class: "p-read", "aria-expanded": "false" }, "Read the page");
  read.addEventListener("click", () => setReading(true));

  // reading state
  const readTitle = h("div", { class: "p-read-title" }, h("p", { class: "cap gold" }, `Class of 2026 · ${s.branch}`), h("p", { class: "p-big" }, name));
  const body = h("div", { class: "p-body" });
  const lead = s.answers.life_lesson;
  if (lead) body.append(h("section", { class: "p-card wide" }, h("h3", { class: "cap", tabindex: "-1", title: QUESTIONS.life_lesson }, SHORT.life_lesson), h("p", { class: "lead" }, lead)));
  const grid = h("div", { class: "p-grid" });
  for (const k of ORDER.slice(1)) {
    const v = s.answers[k]; if (!v) continue;
    if (k === "partners_in_crime") {
      const names = v.split(/,|\band\b/).map((x) => x.trim()).filter((x) => x.length > 1).slice(0, 12);
      body.append(h("section", { class: "p-card wide" }, h("h3", { class: "cap" }, SHORT[k]), h("div", { class: "chips-row" }, ...names.map((n) => h("span", { class: "tag" }, n)))));
    } else grid.append(h("section", { class: `p-card${k === "confession" ? " gold" : ""}${v.length > 90 ? " span2" : ""}` }, h("h3", { class: "cap", tabindex: lead ? undefined : "-1", title: QUESTIONS[k] }, SHORT[k]), h("p", {}, v)));
  }
  // desktop-only tiles: the stream's studio object and the printed page
  const kind = kindsFor(s.branch)[0];
  const objImg = h("img", { class: `obj obj-${kind}`, src: objectIcon(kind, 192), alt: "", width: "120", height: "120" }) as HTMLImageElement;
  grid.append(h("div", { class: "p-card obj-tile desk-only", "aria-hidden": "true" }, objImg, h("p", { class: "cap" }, `the ${kind}`)));
  if (desk.matches) void loadStudio().then((st) => { const c = st?.render(kind, 192); if (c) objImg.src = c.toDataURL("image/png"); });
  body.insertBefore(grid, body.children[1] ?? null);
  for (const t of s.testimonials ?? []) body.append(h("section", { class: "p-card wide" }, h("h3", { class: "cap" }, `From ${t.from}`), h("p", {}, t.text)));
  if (!Object.keys(s.answers).length) body.append(h("section", { class: "p-card wide" }, h("p", {}, "This page speaks in pictures. Open the printed page to see it as designed.")));
  if (s.source === "print") body.append(h("p", { class: "fine" }, "Words read from the printed page by machine; the printed page is the original."));
  body.inert = !reading && !desk.matches;

  const printBtn = printed ? h("button", { type: "button", class: "chip dark", "aria-pressed": "false" }, "Printed page") : null;
  printBtn?.addEventListener("click", () => {
    const on = dlg!.classList.toggle("print");
    printBtn.setAttribute("aria-pressed", String(on)); printBtn.textContent = on ? "Portrait" : "Printed page";
  });
  if (printed && printBtn && s.pageImage) {
    const tile = h("button", { type: "button", class: "p-card page-tile desk-only", "aria-label": "Show the printed page" },
      h("img", { src: asset(s.thumb ?? s.pageImage), alt: "", loading: "lazy", decoding: "async" }), h("span", {}, "The printed page"));
    tile.addEventListener("click", () => printBtn.click());
    grid.append(tile);
  }

  const close = h("a", { class: "round close", href: "#students", "aria-label": "Close" }, "×");
  const back = h("button", { type: "button", class: "round back", "aria-label": "Back to the cover" }, "↑");
  back.addEventListener("click", () => setReading(false));

  dlg.setAttribute("aria-labelledby", "p-name");
  dlg.classList.remove("print");
  const deskBar = ui.header?.(); deskBar?.classList.add("p-header");
  dlg.replaceChildren(
    ...(deskBar ? [deskBar] : []),
    top,
    h("div", { class: "p-photo" }, photo, h("div", { class: "p-mist" }), coverTitle, badge, readTitle, printed),
    body,
    h("div", { class: "p-nav" },
      h("a", { class: "round prev", href: `#s-${prev.id}`, "aria-label": `Previous: ${prev.name}` }, "←"),
      h("div", { class: "p-mid" }, read, printBtn),
      h("a", { class: "round next", href: `#s-${next.id}`, "aria-label": `Next: ${next.name}` }, "→")),
    close, back,
  );
  dlg.classList.toggle("reading", reading);
  if (!dlg.open) {
    lastFocus = document.activeElement;
    dlg.showModal();
    requestAnimationFrame(() => dlg!.classList.add("on"));
  }
  (desk.matches ? close : reading ? back : read).focus({ preventScroll: true });
  for (const n of [prev, next]) if (n.photo) { const i = new Image(); i.src = asset(n.photo); }
}
