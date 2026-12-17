// Boot: first paint is plain HTML/CSS; data, the reader, the crowd and the 3D book load after it.
import "@fontsource-variable/inter";
import "@fontsource/unbounded/latin-300.css";
import "@fontsource/unbounded/latin-400.css";
import "@fontsource/anton/latin-400.css";
import "@fontsource/oswald/latin-500.css";
import "./styles/site.css";
import "./styles/reader.css";
import "./styles/reveal.css";
import { loadYearbook } from "./core";
import { mountSymbols } from "./symbols";
import { Reader, type Where } from "./reader";
import { reveal } from "./reveal";
import { mountCrowd } from "./crowd";
import { mountLoader } from "./loader";

const WASM = new URL("physics.wasm", document.baseURI).href;
const $ = (id: string) => document.getElementById(id)!;

// loading screen first: the emblem assembles while data, fonts and the 3D book load
const emblem = fetch("assets/emblem.svg").then((r) => r.text());
// three.js is the heaviest part of the page, and the loader waits for it: start fetching it now, alongside the data
const heroMod = import("./hero").catch(() => null);
const loader = mountLoader(emblem);

// menu
const burger = $("burger"), menu = $("menu");
const setMenu = (o: boolean) => { burger.setAttribute("aria-expanded", String(o)); burger.setAttribute("aria-label", o ? "Close menu" : "Open menu"); menu.classList.toggle("open", o); };
burger.addEventListener("click", () => setMenu(burger.getAttribute("aria-expanded") !== "true"));
addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.classList.contains("open")) { setMenu(false); burger.focus(); } });

if (import.meta.env.VITE_RV_PREVIEW) void import("./rvpreview");
mountSymbols($("syms"));
reveal();
mountCrowd($("crowd") as HTMLCanvasElement, WASM);

// the book's faces load before any page shows, so text never swaps size or shape in front of the reader
const FONTS = ["300 16px Unbounded", "400 16px Unbounded", '400 16px "Inter Variable"', '600 16px "Inter Variable"', "400 16px Anton", "500 16px Oswald"];
const fonts = Promise.all(FONTS.map((f) => document.fonts.load(f))).catch(() => {});

const yb = await loadYearbook("data/students.json");
const reader = new Reader(yb.students, yb.groups, yb.search);
let open = (w: Where) => { void fonts.then(() => reader.open(w)); };
document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-open]");
  if (!b) return;
  setMenu(false);
  const w = b.dataset.open!;
  open(/^\d+$/.test(w) ? Number(w) : w);
});

// a profile's own link (#id, from the reader's Share button) opens the book straight at that profile
// merged duplicate profiles: an old share link still lands on the profile that was kept
const MOVED: Record<string, string> = { "tanisha-talari-47": "tanisha-talari" };
const deep = () => { const h = decodeURIComponent(location.hash.slice(1)), id = MOVED[h] ?? h; if (yb.students.some((s) => s.id === id)) void fonts.then(() => reader.open(id)); };
deep();
addEventListener("hashchange", deep);

const hero = await heroMod.then((m) => m?.mountHero(reader, emblem) ?? null).catch(() => null);
if (hero) open = hero.open;
else { $("load").remove(); $("go").classList.add("on"); }
// the loader hands over: its emblem flies into the header while the page reveals, and the book rises into place
void loader.done().then(() => { hero?.intro(); void fonts.then(() => reader.warm()); });

// repeat visits: keep the hashed build files in a service worker cache (GitHub Pages caches everything for only 10 minutes)
if (import.meta.env.PROD && "serviceWorker" in navigator) void navigator.serviceWorker.register("sw.js").catch(() => {});
