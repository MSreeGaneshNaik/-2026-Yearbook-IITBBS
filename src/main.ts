import "@fontsource-variable/manrope";
import "./style.css";
import { wheelMark, icon } from "./mark";
import { ui, h, $, asset } from "./dom";
import { CONFIG } from "./config";
import { loadLive } from "./live";
import { mountBook } from "./book";
import { Pile } from "./physics";
import { createSearch } from "./search";
import { openProfile, closeProfile } from "./profile";
import { PROGRAM_ORDER, type Student } from "./types";
import { kindsFor, objectIcon } from "./objects";

const BASE = import.meta.env.BASE_URL;

// ---------- theme: black and white, with a circular reveal from the switch ----------
const root = document.documentElement;
const stored = (() => { try { return localStorage.getItem("yb-theme"); } catch { return null; } })();
const setTheme = (t: "light" | "dark") => {
  root.dataset.theme = t;
  try { localStorage.setItem("yb-theme", t); } catch { /* private mode */ }
  $("meta[name=theme-color]")?.setAttribute("content", t === "dark" ? "#0b0b0b" : "#f4f1ea");
};
setTheme((stored as "light" | "dark") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
const isDark = () => root.dataset.theme === "dark";

let pile: Pile | null = null;
function toggleTheme(e: MouseEvent) {
  const next = isDark() ? "light" : "dark";
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  root.style.setProperty("--vt-x", `${e.clientX}px`);
  root.style.setProperty("--vt-y", `${e.clientY}px`);
  if (!doc.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { setTheme(next); pile?.setDark(next === "dark"); return; }
  doc.startViewTransition(() => { setTheme(next); pile?.setDark(next === "dark"); });
}

// ---------- data ----------
let students: Student[] = [];
const byId = new Map<string, Student>();
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
export const progRank = (p: string) => { const i = PROGRAM_ORDER.indexOf(p); return i < 0 ? 99 : i; };
const sortAll = (a: Student, b: Student) =>
  progRank(a.program) - progRank(b.program) || a.branch.localeCompare(b.branch) || a.name.localeCompare(b.name);

let printed: Student[] = [];
/** Rebuilds the list from the printed pages plus the current sheet, so a row Boss un-approves disappears on the next refresh.
 *  A live entry updates a printed page only when exactly one printed student has that name in that branch (two "Sanjeet Kumar"s exist). */
function merge(live: Student[]) {
  const next = printed.map((s) => ({ ...s }));
  const key = (s: Student) => `${norm(s.name)}|${s.branch}`;
  const count = new Map<string, number>();
  for (const s of next) count.set(key(s), (count.get(key(s)) ?? 0) + 1);
  const byKey = new Map(next.map((s) => [key(s), s]));
  for (const l of live) {
    const p = count.get(key(l)) === 1 ? byKey.get(key(l)) : undefined;
    if (p) Object.assign(p, { answers: { ...p.answers, ...l.answers }, nickname: l.nickname || p.nickname, photo: l.photo || p.photo, testimonials: l.testimonials, updated: true });
    else next.push(l);
  }
  students = next.sort(sortAll);
  byId.clear();
  for (const s of students) byId.set(s.id, s);
}

// ---------- header ----------
function header() {
  const themeBtn = h("button", { class: "theme", type: "button", "aria-label": "Switch between light and dark" }, h("span", { class: "knob" }));
  themeBtn.addEventListener("click", toggleTheme);
  const searchBtn = h("a", { class: "search-btn", href: "#search", "aria-label": "Search the yearbook" }, "Search", h("kbd", {}, "/"));
  return h("header", { class: "bar" },
    h("a", { class: "mark", href: "#top", "aria-label": "IIT Bhubaneswar yearbook, home" }, wheelMark(30), h("b", {}, "IIT BBS"), h("span", {}, "’26")),
    h("nav", {}, h("a", { href: "#students" }, "Students"), h("a", { href: "#gallery" }, "Pages"), h("a", { href: "#add" }, "Add your page")),
    h("div", { class: "bar-end" }, searchBtn, themeBtn),
  );
}

// ---------- tab bar: an iOS-style floating glass dock, phones only ----------
const TABS = [["home", "#top", "Home"], ["people", "#students", "Students"], ["search", "#search", "Search"], ["pages", "#gallery", "Pages"], ["add", "#add", "Add"]] as const;
function tabbar() {
  const nav = h("nav", { class: "tabbar", "aria-label": "Sections" });
  for (const [ic, href, label] of TABS) nav.append(h("a", { href, "data-tab": href }, icon(ic), h("span", {}, label)));
  return nav;
}
function markTab() {
  const hsh = location.hash || "#top";
  const cur = hsh.startsWith("#s-") ? "#students" : TABS.some((t) => t[1] === hsh) ? hsh : "#top";
  for (const a of document.querySelectorAll<HTMLAnchorElement>(".tabbar a")) a.toggleAttribute("aria-current", a.dataset.tab === cur);
}
ui.header = header;

// ---------- hero: the book and the pile ----------
function hero() {
  const canvas = h("canvas", { class: "pile", "aria-hidden": "true" });
  const bookHost = h("div", { class: "book-host" });
  const sec = h("section", { class: "hero", id: "top" },
    canvas,
    h("div", { class: "hero-copy" },
      h("h1", {}, "Class of 2026"),
      h("p", { class: "lede" }, "The yearbook of the IIT Bhubaneswar graduates of 2026. Open the book, or grab a photo and throw it."),
    ),
    bookHost,
    h("div", { class: "hero-actions" }, h("a", { class: "btn", href: "#students" }, "Find a classmate"), h("a", { class: "link", href: "#search" }, "Search any answer")),
  );
  mountBook(bookHost, asset("pages/001.webp"));
  return { sec, canvas };
}

// ---------- directory: the printed menu sheet of programs and branches ----------
function directory() {
  const groups = new Map<string, Map<string, number>>();
  for (const s of students) {
    const g = groups.get(s.program) ?? new Map(); g.set(s.branch, (g.get(s.branch) ?? 0) + 1); groups.set(s.program, g);
  }
  const sheet = h("div", { class: "sheet" }, h("h2", {}, "Who is in the book"), h("p", { class: "note" }, "Grouped by program, then branch. Pick one to see their pages."));
  for (const p of [...groups.keys()].sort((a, b) => progRank(a) - progRank(b))) {
    const list = h("ul", {});
    for (const [b, n] of [...groups.get(p)!].sort((x, y) => y[1] - x[1])) {
      const a = h("a", { href: "#students", "data-program": p, "data-branch": b }, h("span", { class: "bn" }, h("img", { class: `obj obj-${kindsFor(b)[0]}`, src: objectIcon(kindsFor(b)[0], 64), alt: "", width: "36", height: "36" }), b), h("span", { class: "num" }, String(n)));
      list.append(h("li", {}, a));
    }
    sheet.append(h("div", { class: "group" }, h("h3", {}, p), list));
  }
  sheet.addEventListener("click", (e) => {
    const a = (e.target as HTMLElement).closest("a"); if (!a) return;
    filter.program = a.dataset.program!; filter.branch = a.dataset.branch!; applyFilter(); syncChips();
  });
  return h("section", { class: "directory", id: "directory" }, sheet);
}

// ---------- the student grid ----------
const filter = { program: "All", branch: "All", q: "" };
const tiles = new Map<string, HTMLElement>();
let gridEl: HTMLElement, countEl: HTMLElement, chipsEl: HTMLElement, qEl: HTMLInputElement;
let matchIds: ((q: string) => Set<string> | null) = () => null;

function tile(s: Student, i: number) {
  const img = s.photo ? h("img", { src: asset(s.photo), alt: "", loading: "lazy", decoding: "async", width: "408", height: "540" }) : h("div", { class: "nophoto" }, s.name.slice(0, 1));
  return h("a", { class: `tile c${i % 4}`, href: `#s-${s.id}`, "data-id": s.id },
    h("div", { class: "ph" }, img),
    h("div", { class: "strip" },
      h("strong", {}, s.name),
      h("span", { class: "nick" }, s.nickname ? `“${s.nickname}”` : " "),
      h("span", { class: "meta" }, h("span", {}, s.program), h("span", {}, s.page ? "’26" : "new")),
    ),
  );
}

function buildGrid() {
  gridEl.replaceChildren(); tiles.clear();
  let prog = "", br = "", i = 0, wrap: HTMLElement | null = null;
  for (const s of students) {
    if (s.program !== prog) { prog = s.program; br = ""; gridEl.append(h("h3", { class: "prog", "data-program": prog }, prog)); }
    if (s.branch !== br) { br = s.branch; wrap = h("div", { class: "tiles", "data-program": prog, "data-branch": br }); const kind = kindsFor(br)[0];
      gridEl.append(h("h4", { class: "br", "data-program": prog, "data-branch": br }, h("img", { class: `obj obj-${kind}`, src: objectIcon(kind, 72), alt: "", width: "56", height: "56" }), br), wrap); }
    const t = tile(s, i++); tiles.set(s.id, t); wrap!.append(t);
  }
  applyFilter();
}

function applyFilter() {
  const ids = filter.q ? matchIds(filter.q) : null;
  let shown = 0;
  for (const s of students) {
    const ok = (filter.program === "All" || s.program === filter.program) && (filter.branch === "All" || s.branch === filter.branch) && (!ids || ids.has(s.id));
    const t = tiles.get(s.id); if (t) t.hidden = !ok; if (ok) shown++;
  }
  for (const el of gridEl.querySelectorAll<HTMLElement>(".tiles")) {
    const any = [...el.children].some((c) => !(c as HTMLElement).hidden);
    el.hidden = !any; (el.previousElementSibling as HTMLElement).hidden = !any;
  }
  for (const el of gridEl.querySelectorAll<HTMLElement>("h3.prog")) {
    el.hidden = ![...gridEl.querySelectorAll<HTMLElement>(`.tiles[data-program="${CSS.escape(el.dataset.program!)}"]`)].some((t) => !t.hidden);
  }
  countEl.textContent = shown ? "" : "Nobody here yet.";
}

function chipRow(label: string, values: string[], key: "program" | "branch") {
  const row = h("div", { class: "chips", role: "group", "aria-label": label });
  for (const v of ["All", ...values]) {
    const b = h("button", { type: "button", class: "chip", "data-key": key, "data-val": v, "aria-pressed": "false" }, v === "All" ? `All ${label.toLowerCase()}` : v);
    row.append(b);
  }
  return row;
}
function syncChips() {
  for (const b of chipsEl.querySelectorAll<HTMLElement>("button")) b.setAttribute("aria-pressed", String(filter[b.dataset.key as "program"] === b.dataset.val));
}

function studentsSection() {
  const programs = [...new Set(students.map((s) => s.program))].sort((a, b) => progRank(a) - progRank(b));
  const branches = [...new Set(students.map((s) => s.branch))].sort();
  qEl = h("input", { type: "search", placeholder: "Filter by name, nickname or answer", "aria-label": "Filter students", autocomplete: "off", spellcheck: "false" });
  let tmr = 0;
  qEl.addEventListener("input", () => { clearTimeout(tmr); tmr = window.setTimeout(() => { filter.q = qEl.value; applyFilter(); }, 40); });
  chipsEl = h("div", { class: "filters" }, chipRow("Programs", programs, "program"), chipRow("Branches", branches, "branch"));
  chipsEl.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button"); if (!b) return;
    filter[b.dataset.key as "program"] = b.dataset.val!; syncChips(); applyFilter();
  });
  countEl = h("p", { class: "count", "aria-live": "polite" });
  gridEl = h("div", { class: "grid" });
  const sec = h("section", { class: "students", id: "students" },
    h("div", { class: "students-head" }, h("h2", {}, "Everyone, in order"), countEl),
    h("div", { class: "tools" }, qEl), chipsEl, gridEl);
  syncChips();
  return sec;
}

// ---------- the printed pages, as a strip you can flip through ----------
function gallery() {
  const strip = h("div", { class: "strip-scroll", tabindex: "0", "aria-label": "Printed yearbook pages" });
  const byPage = new Map(students.filter((s) => s.page).map((s) => [s.page!, s]));
  for (let p = 1; p <= 200; p++) {
    const s = byPage.get(p);
    const n = String(p).padStart(3, "0");
    strip.append(h("a", { class: "pg", href: s ? `#s-${s.id}` : "#top", "aria-label": s ? `Page ${p}, ${s.name}` : `Page ${p}` },
      h("img", { src: asset(`thumbs/${n}.webp`), alt: "", loading: "lazy", decoding: "async", width: "360", height: "462" }),
      h("span", {}, s ? s.name : "Cover")));
  }
  const step = (d: number) => strip.scrollBy({ left: d * strip.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  strip.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); });
  return h("section", { class: "gallery", id: "gallery" },
    h("div", { class: "gallery-head" }, h("h2", {}, "All 200 printed pages"),
      h("div", { class: "pager" },
        Object.assign(h("button", { type: "button", class: "chip", "aria-label": "Previous pages" }, "Back"), { onclick: () => step(-1) }),
        Object.assign(h("button", { type: "button", class: "chip", "aria-label": "Next pages" }, "Next"), { onclick: () => step(1) }))),
    strip);
}

// ---------- add your page ----------
function addSection() {
  const wall = h("div", { class: "wall", "aria-hidden": "true" });
  for (const s of students.slice().sort(() => Math.random() - 0.5).slice(0, 48)) if (s.photo) wall.append(h("img", { src: asset(s.photo), alt: "", loading: "lazy", decoding: "async", width: "408", height: "540" }));
  const form = CONFIG.formUrl
    ? h("a", { class: "btn", href: CONFIG.formUrl, rel: "noopener noreferrer", target: "_blank" }, "Fill in your page")
    : h("span", { class: "btn off", "aria-disabled": "true" }, "Form opens soon");
  return h("section", { class: "add", id: "add" }, wall,
    h("div", { class: "card" },
      h("h2", {}, "Not in the book yet?"),
      h("p", {}, "Fill in one form with your roll number, a photo and your answers. Your page shows up here on its own within minutes, no reprint needed."),
      h("p", {}, "Spotted a typo on your page? Send the form again with the same roll number. The newest entry wins."),
      form));
}

function footer() {
  return h("footer", { class: "foot" },
    h("div", { class: "foot-card" },
      h("div", {}, h("p", { class: "sign" }, "See you at the reunion."), h("p", {}, "Made by the class of 2026 for the class of 2026, IIT Bhubaneswar, Argul.")),
      h("div", { class: "foot-links" }, h("a", { href: "#top" }, "Back to the cover"), h("a", { href: "#students" }, "Every student"), h("a", { href: "#add" }, "Add your page")),
      h("p", { class: "imprint" }, "Class of 2026 yearbook. Photos and words belong to the people on each page.")),
    h("p", { class: "huge", "aria-hidden": "true" }, "2026"));
}

// ---------- reveal on scroll: heading, text, picture, staggered ----------
function reveal() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.classList.add("js-reveal");
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }, { rootMargin: "0px 0px -10% 0px" });
  for (const el of document.querySelectorAll(".reveal")) io.observe(el);
}

// ---------- routing ----------
function route() {
  markTab();
  const id = location.hash.slice(1);
  if (id.startsWith("s-")) { const s = byId.get(id.slice(2)); if (s) return openProfile(s, students, isDark()); }
  closeProfile();
  if (id === "search") return search.open();
  search.close();
}
let search: ReturnType<typeof createSearch>;

async function boot() {
  const res = await fetch(BASE + "data/students.json");
  if (!res.ok) throw new Error(`students.json ${res.status}`);
  printed = (await res.json()) as Student[];
  students = [...printed].sort(sortAll);
  for (const s of students) byId.set(s.id, s);

  const app = $("#app");
  const { sec, canvas } = hero();
  const main = h("main", { class: "sheet-main" }, sec, directory(), studentsSection(), gallery(), addSection());
  app.replaceChildren(header(), main, footer(), tabbar());
  for (const el of document.querySelectorAll("main > section:not(.hero) h2, .group, .card, .sheet .note")) el.classList.add("reveal");

  search = createSearch(students, (s) => (location.hash = `#s-${s.id}`));
  matchIds = (q) => search.ids(q);
  buildGrid();
  reveal();
  window.addEventListener("hashchange", route);
  addEventListener("keydown", (e) => {
    const typing = /input|textarea/i.test((e.target as HTMLElement).tagName);
    if (!typing && (e.key === "/" || (e.key === "k" && (e.metaKey || e.ctrlKey)))) { e.preventDefault(); location.hash = "#search"; }
  });
  route();

  // the physics pile starts after first paint so it never delays the page
  const items = students.filter((s) => s.photo && s.source === "print").sort(() => Math.random() - 0.5)
    .map((s) => ({ kind: "face" as const, src: asset(s.photo), id: s.id, label: s.nickname || s.name.split(" ")[0] }));
  pile = new Pile(canvas, items, isDark());
  pile.onOpen = (id) => (location.hash = `#s-${id}`);
  setTimeout(() => pile!.start(BASE + "physics.wasm").catch((e) => console.warn("[yearbook] physics off", e)), 120);

  // live entries from the sheet: first load, then refresh while the tab is open
  const refresh = async () => {
    try {
      const live = await loadLive();
      if (live.length) { merge(live); search.reindex(students); buildGrid(); }
    } catch (e) { console.warn("[yearbook] live sheet unavailable", e); }
  };
  if (CONFIG.studentsCsv) { void refresh(); setInterval(() => { if (!document.hidden) void refresh(); }, Math.max(60_000, CONFIG.refreshMs)); }
}

boot().catch((e) => { console.error(e); $("#app").textContent = "The yearbook could not load. Refresh the page."; });
