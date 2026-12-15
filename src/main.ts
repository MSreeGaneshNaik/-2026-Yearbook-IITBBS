// Boot: first paint is plain HTML/CSS; data, the reader, the crowd and the 3D book load after it.
import "@fontsource-variable/inter";
import "@fontsource/unbounded/latin-300.css";
import "@fontsource/unbounded/latin-400.css";
import "@fontsource/anton/latin-400.css";
import "@fontsource/oswald/latin-500.css";
import "./styles/site.css";
import "./styles/reader.css";
import { loadYearbook } from "./core";
import { mountSymbols } from "./symbols";
import { Reader, type Where } from "./reader";
import { mountCrowd } from "./crowd";

const WASM = new URL("physics.wasm", document.baseURI).href;
const $ = (id: string) => document.getElementById(id)!;

// menu
const burger = $("burger"), menu = $("menu");
const setMenu = (o: boolean) => { burger.setAttribute("aria-expanded", String(o)); burger.setAttribute("aria-label", o ? "Close menu" : "Open menu"); menu.classList.toggle("open", o); };
burger.addEventListener("click", () => setMenu(burger.getAttribute("aria-expanded") !== "true"));
addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.classList.contains("open")) { setMenu(false); burger.focus(); } });

mountSymbols($("syms"));
mountCrowd($("crowd") as HTMLCanvasElement, WASM);

const yb = await loadYearbook("data/students.json");
const reader = new Reader(yb.students, yb.groups, yb.search);
let open = (w: Where) => reader.open(w);
document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-open]");
  if (!b) return;
  setMenu(false);
  const w = b.dataset.open!;
  open(/^\d+$/.test(w) ? Number(w) : w);
});

// three.js is the heaviest part of the page: fetched only after everything above is live
const emblem = fetch("assets/emblem.svg").then((r) => r.text());
const hero = await import("./hero").then((m) => m.mountHero(reader, emblem)).catch(() => null);
if (hero) open = hero.open;
else { $("load").remove(); $("go").classList.add("on"); }
