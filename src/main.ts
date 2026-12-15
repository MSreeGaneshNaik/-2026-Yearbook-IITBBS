import "@fontsource-variable/manrope";
import "./style.css";
import { logoMark, icon } from "./mark";
import { ui, h, $, asset } from "./dom";
import { mountBook } from "./book";
import { Pile } from "./physics";
import { createSearch } from "./search";
import { openProfile, closeProfile } from "./profile";
import { browserTheme, loadYearbook, type Student, type Yearbook } from "./core";
import { kindsFor, objectIcon } from "./objects";

const BASE = import.meta.env.BASE_URL;

// ---------- theme: black and white, with a circular reveal from the switch ----------
const root = document.documentElement;
const theme = browserTheme({ light: "#e7e5e1", dark: "#0b0b0b" });
const isDark = () => theme.get() === "dark";

let pile: Pile | null = null;
function toggleTheme(e: MouseEvent) {
  const next = isDark() ? "light" : "dark";
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  root.style.setProperty("--vt-x", `${e.clientX}px`);
  root.style.setProperty("--vt-y", `${e.clientY}px`);
  if (!doc.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { theme.set(next); return; }
  doc.startViewTransition(() => theme.set(next));
}

// ---------- data: everything comes from the core (src/core), which reads the bundled book data ----------
let yb: Yearbook;
let students: Student[] = [];

// ---------- header ----------
function header() {
  const themeBtn = h("button", { class: "theme", type: "button", "aria-label": "Switch between light and dark" }, h("span", { class: "knob" }));
  themeBtn.addEventListener("click", toggleTheme);
  const searchBtn = h("a", { class: "search-btn", href: "#search", "aria-label": "Search the yearbook" }, "Search", h("kbd", {}, "/"));
  return h("header", { class: "bar" },
    h("a", { class: "mark", href: "#top", "aria-label": "IIT Bhubaneswar yearbook, home" }, logoMark(34), h("b", {}, "IIT BBS"), h("span", {}, "’26")),
    h("nav", {}, h("a", { href: "#students" }, "Students"), h("a", { href: "#search" }, "Search")),
    h("div", { class: "bar-end" }, searchBtn, themeBtn),
  );
}

// ---------- tab bar: an iOS-style floating glass dock, phones only ----------
const TABS = [["home", "#top", "Home"], ["people", "#students", "Students"], ["search", "#search", "Search"]] as const;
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

// ---------- directory: the printed menu sheet of B.Tech branches ----------
function directory() {
  const sheet = h("div", { class: "sheet" }, h("h2", {}, "Who is in the book"), h("p", { class: "note" }, "B.Tech, grouped by branch. Pick one to see their pages."));
  const list = h("ul", {});
  for (const { branch: b } of yb.groups) {
    const a = h("a", { href: "#students", "data-branch": b }, h("span", { class: "bn" }, h("img", { class: `obj obj-${kindsFor(b)[0]}`, src: objectIcon(kindsFor(b)[0], 64), alt: "", width: "36", height: "36" }), b), );
    list.append(h("li", {}, a));
  }
  sheet.append(h("div", { class: "group" }, h("h3", {}, "B.Tech"), list));
  sheet.addEventListener("click", (e) => {
    const a = (e.target as HTMLElement).closest("a"); if (!a) return;
    filter.branch = a.dataset.branch!; applyFilter(); syncChips();
  });
  return h("section", { class: "directory", id: "directory" }, sheet);
}

// ---------- the student grid ----------
const filter = { branch: "All", q: "" };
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
      h("span", { class: "meta" }, h("span", {}, s.program), h("span", {}, "’26")),
    ),
  );
}

function buildGrid() {
  gridEl.replaceChildren(); tiles.clear();
  let i = 0;
  for (const { branch: br, students: list } of yb.groups) {
    const wrap = h("div", { class: "tiles", "data-branch": br }); const kind = kindsFor(br)[0];
    gridEl.append(h("h4", { class: "br", "data-branch": br }, h("img", { class: `obj obj-${kind}`, src: objectIcon(kind, 72), alt: "", width: "56", height: "56" }), br), wrap);
    for (const s of list) { const t = tile(s, i++); tiles.set(s.id, t); wrap.append(t); }
  }
  applyFilter();
}

function applyFilter() {
  const ids = filter.q ? matchIds(filter.q) : null;
  let shown = 0;
  for (const s of students) {
    const ok = (filter.branch === "All" || s.branch === filter.branch) && (!ids || ids.has(s.id));
    const t = tiles.get(s.id); if (t) t.hidden = !ok; if (ok) shown++;
  }
  for (const el of gridEl.querySelectorAll<HTMLElement>(".tiles")) {
    const any = [...el.children].some((c) => !(c as HTMLElement).hidden);
    el.hidden = !any; (el.previousElementSibling as HTMLElement).hidden = !any;
  }
  countEl.textContent = shown ? "" : "Nobody here yet.";
}

function chipRow(label: string, values: string[], key: "branch") {
  const row = h("div", { class: "chips", role: "group", "aria-label": label });
  for (const v of ["All", ...values]) {
    const b = h("button", { type: "button", class: "chip", "data-key": key, "data-val": v, "aria-pressed": "false" }, v === "All" ? `All ${label.toLowerCase()}` : v);
    row.append(b);
  }
  return row;
}
function syncChips() {
  for (const b of chipsEl.querySelectorAll<HTMLElement>("button")) b.setAttribute("aria-pressed", String(filter[b.dataset.key as "branch"] === b.dataset.val));
}

function studentsSection() {
  const branches = yb.groups.map((g) => g.branch);
  qEl = h("input", { type: "search", placeholder: "Filter by name, nickname or answer", "aria-label": "Filter students", autocomplete: "off", spellcheck: "false" });
  let tmr = 0;
  qEl.addEventListener("input", () => { clearTimeout(tmr); tmr = window.setTimeout(() => { filter.q = qEl.value; applyFilter(); }, 40); });
  chipsEl = h("div", { class: "filters" }, chipRow("Branches", branches, "branch"));
  chipsEl.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button"); if (!b) return;
    filter[b.dataset.key as "branch"] = b.dataset.val!; syncChips(); applyFilter();
  });
  countEl = h("p", { class: "count", "aria-live": "polite" });
  gridEl = h("div", { class: "grid" });
  const sec = h("section", { class: "students", id: "students" },
    h("div", { class: "students-head" }, h("h2", {}, "Everyone, in order"), countEl),
    h("div", { class: "tools" }, qEl), chipsEl, gridEl);
  syncChips();
  return sec;
}

function footer() {
  return h("footer", { class: "foot" },
    h("div", { class: "foot-card" },
      h("div", {}, h("p", { class: "sign" }, "See you at the reunion."), h("p", {}, "Made by the class of 2026 for the class of 2026, IIT Bhubaneswar, Argul.")),
      h("div", { class: "foot-links" }, h("a", { href: "#top" }, "Back to the cover"), h("a", { href: "#students" }, "Every student")),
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
  if (id.startsWith("s-")) { const s = yb.byId(id.slice(2)); if (s) return openProfile(s, students, isDark()); }
  closeProfile();
  if (id === "search") return search.open();
  search.close();
}
let search: ReturnType<typeof createSearch>;

async function boot() {
  yb = await loadYearbook(BASE + "data/students.json");
  students = yb.students;
  const app = $("#app");
  const { sec, canvas } = hero();
  const main = h("main", { class: "sheet-main" }, sec, directory(), studentsSection());
  app.replaceChildren(header(), main, footer(), tabbar());
  for (const el of document.querySelectorAll("main > section:not(.hero) h2, .group, .card, .sheet .note")) el.classList.add("reveal");

  search = createSearch(yb.search, (s) => (location.hash = `#s-${s.id}`));
  matchIds = (q) => yb.search.ids(q);
  buildGrid();
  reveal();
  window.addEventListener("hashchange", route);
  addEventListener("keydown", (e) => {
    const typing = /input|textarea/i.test((e.target as HTMLElement).tagName);
    if (!typing && (e.key === "/" || (e.key === "k" && (e.metaKey || e.ctrlKey)))) { e.preventDefault(); location.hash = "#search"; }
  });
  route();

  // the physics pile starts after first paint so it never delays the page
  const items = students.filter((s) => s.photo).sort(() => Math.random() - 0.5)
    .map((s) => ({ kind: "face" as const, src: asset(s.photo), id: s.id, label: s.nickname || s.name.split(" ")[0] }));
  pile = new Pile(canvas, items, isDark());
  theme.subscribe((t) => pile?.setDark(t === "dark"));
  pile.onOpen = (id) => (location.hash = `#s-${id}`);
  setTimeout(() => pile!.start(BASE + "physics.wasm").catch((e) => console.warn("[yearbook] physics off", e)), 120);
}

boot().catch((e) => { console.error(e); $("#app").textContent = "The yearbook could not load. Refresh the page."; });
