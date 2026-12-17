// The book's pages as HTML. Every value that comes from the data file goes through esc() first.
import { SHORT, VISIBLE_ANSWERS, type Net, type Student, type BranchGroup } from "./core";
import { ICON, NET_ICON } from "./icons";

const BRANCH: Record<string, { key: string; name: string; short: string }> = {
  "Computer Science": { key: "cse", name: "Computer Science and Engineering", short: "CSE" },
  "Electronics and Communication": { key: "ece", name: "Electronics and Communication Engineering", short: "ECE" },
  "Electrical": { key: "ee", name: "Electrical Engineering", short: "EE" },
  "Electrical and Computer Sciences": { key: "secs", name: "School of Electrical and Computer Sciences", short: "SECS" },
  "Mechanical": { key: "me", name: "Mechanical Engineering", short: "ME" },
  "Civil and Infrastructure": { key: "ce", name: "Civil Engineering", short: "Civil" },
  "Metallurgy and Materials": { key: "mme", name: "Metallurgical and Materials Engineering", short: "MME" },
};
const OTHER = { key: "cse", name: "B.Tech", short: "B.Tech" };
export const branchOf = (b: string) => BRANCH[b] ?? OTHER;

/** Profile cards after the confession, in the schema's order (Boss's form first). */
const CARDS = VISIBLE_ANSWERS.filter((k) => k !== "confession");

export type Page =
  | { t: "end" } | { t: "first" } | { t: "toc" } | { t: "find" }
  | { t: "chap" | "roster"; g: BranchGroup }
  | { t: "port" | "ans"; s: Student; g: BranchGroup };

export interface Book { pages: Page[]; start: Map<BranchGroup, number>; at: Map<string, number> }

/** Flat page list: inside cover, page 1, contents, search, then per branch an opener + roster and two pages per student. */
export function bookFrom(groups: BranchGroup[]): Book {
  const pages: Page[] = [{ t: "end" }, { t: "first" }, { t: "toc" }, { t: "find" }];
  const start = new Map<BranchGroup, number>(), at = new Map<string, number>();
  for (const g of groups) {
    start.set(g, pages.length);
    pages.push({ t: "chap", g }, { t: "roster", g });
    for (const s of g.students) { at.set(s.id, pages.length); pages.push({ t: "port", s, g }, { t: "ans", s, g }); }
  }
  return { pages, start, at };
}

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
const sym = (key: string) => `<svg viewBox="0 0 64 64" aria-hidden="true">${ICON[key]}</svg>`;
const YEARBOOK = "YEARBOOK 2026. ".repeat(8);
/** Endpaper diamonds on a 100 x 137 page: two families of 45° lines, 3.4 units apart. */
let LATTICE = "";
for (let k = -137; k < 237; k += 3.4 * Math.SQRT2) LATTICE += `M${k.toFixed(2)} 0l137 137M${k.toFixed(2)} 0l-137 137`;
const SEARCH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
const READ = '<button class="read" type="button" data-act="read">Read the page<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>';
// Answers pages, Contents and long rosters are a fixed size and scroll inside; this cue says so whenever more is below (reader.ts cue()).
const MORE = '<button class="more" type="button" data-act="more" tabindex="-1" aria-hidden="true">More below<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>';
const PERSON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="12" cy="9" r="3.6"/><path d="M5.5 19.5c1.2-3.4 3.6-5 6.5-5s5.3 1.6 6.5 5"/></svg>';

const profiles = (n: number) => `${n} profile${n === 1 ? "" : "s"}`;
/** A chapter's programs in book order, e.g. "B.Tech & Dual Degree" (students are sorted by program within a branch). */
const progs = (g: BranchGroup) => [...new Set(g.students.map((s) => s.program))].join(" & ");
const dd = (s: Student) => s.program !== "B.Tech";

/** One row per student; used by the search page and its live filter. */
export function hitRows(list: Student[], at: Map<string, number>) {
  if (!list.length) return '<li class="none">No one by that name in this book.</li>';
  return list.map((s) => `<li><button type="button" data-go="${at.get(s.id)}"><span>${esc(s.name)}${s.nickname ? `<small>“${esc(s.nickname)}”</small>` : ""}</span><em>${esc(branchOf(s.branch).short)}${dd(s) ? " · DD" : ""}</em><b>${at.get(s.id)}</b></button></li>`).join("");
}

const MOMENTS = ["Group photo", "Group photo", "An image to remember forever"];
const NETS: [Net, string][] = [["instagram", "Instagram"], ["linkedin", "LinkedIn"], ["github", "GitHub"], ["x", "X"], ["facebook", "Facebook"], ["phone", "Phone"], ["email", "Gmail"]];
/** "Find me online": one link chip per network; the phone number dials on tap, the Gmail address opens a new mail. */
function nets(s: Student) {
  const l = s.links ?? {};
  const logo = (k: Net) => `<span class="logo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${NET_ICON[k]}"/></svg></span>`;
  const chips = NETS.filter(([k]) => l[k]).map(([k, label]) => `<a class="nchip n-${k}" href="${k === "phone" ? `tel:${esc(l.phone)}` : k === "email" ? `mailto:${esc(l.email)}` : esc(l[k])}"${k === "phone" || k === "email" ? "" : ' target="_blank" rel="noopener noreferrer"'}>${logo(k)}${
    k === "phone" ? esc(l.phone!.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2")) : k === "email" ? esc(l.email) : label}</a>`).join("");
  return chips ? `<section class="card rv net"><h3 class="q"><i></i>Find me online</h3><div class="chips">${chips}</div></section>` : "";
}

/** Moments: only uploaded photos show, expand and open full size; with none yet, three still placeholders. */
function moments(s: Student) {
  const pics = MOMENTS.flatMap((m, i) => s.gallery?.[i] ? [`<figure class="ph" tabindex="0" role="button" data-zoom aria-label="Open ${m.toLowerCase()} of ${esc(s.name)}"><img src="${esc(s.gallery[i])}" alt="${m} of ${esc(s.name)}" loading="lazy" decoding="async"><span>${m}</span></figure>`] : []);
  return pics.length ? `<div class="gal">${pics.join("")}</div>`
    : `<div class="gal bare">${MOMENTS.map((m) => `<figure class="ph"><span>${m}</span></figure>`).join("")}</div><p class="pnote">Photos coming soon.</p>`;
}

/** Name and nickname: the portrait's caption; with the branch tag, the reading sheet's header. */
const named = (s: Student) => `<h2 class="name">${esc(s.name)}</h2>${s.nickname ? `<p class="nick">“${esc(s.nickname)}”</p>` : ""}`;
const who = (s: Student) => `<span class="tag"><b></b>${esc(s.program)} · ${esc(branchOf(s.branch).short)}</span>${named(s)}`;

export function render(book: Book, i: number, all: Student[]): string {
  const p = book.pages[i];
  const pno = i > 1 ? `<span class="pno">${i}</span>` : "";
  switch (p.t) {
    case "end":
      return `<svg class="lat" viewBox="0 0 100 137" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="${LATTICE}"/></svg><div class="ein"><img src="assets/emblem.webp" alt="" width="560" height="518"><p class="e1">Yearbook 2026</p><p class="e2">Class of 2022 · IIT Bhubaneswar</p></div>`;
    case "first":
      return `<i class="grain"></i>
<img class="em" src="assets/emblem-maroon.webp" alt="IIT Bhubaneswar emblem" width="560" height="518"><img class="lg" src="assets/p1-logo.webp" alt="" width="240" height="240">
<p class="cls">Class of</p>
<div class="yr" aria-label="2022"><span class="ol lt" aria-hidden="true">2022</span><span class="fill">2022</span><span class="ol rt" aria-hidden="true">2022</span></div>
<div class="band t" aria-hidden="true"><span class="mq">${YEARBOOK}</span></div>
<div class="band sl" aria-hidden="true"><span class="mq">${YEARBOOK}</span></div>
<div class="band sr" aria-hidden="true"><span class="mq">${YEARBOOK}</span></div>
<div class="photo"><img src="assets/p1-photo.webp" alt="Sunlight through the windows of an empty hall" width="900" height="923"><i class="sweep"></i></div>`;
    case "toc":
      return `<div class="pin"><p class="kick">Yearbook 2026</p><h2 class="ptitle">Contents</h2><ol class="chs" data-more>
<li><button type="button" data-go="3"><span class="ti">${SEARCH_ICON}</span><span class="tn">Find a classmate<small>Search every name</small></span></button></li>
${[...book.start].map(([g, n]) => { const b = branchOf(g.branch); return `<li><button type="button" data-go="${n}"><span class="ti">${sym(b.key)}</span><span class="tn">${esc(b.name)}<small>${esc(progs(g))} · ${esc(b.short)}</small></span><b>${profiles(g.students.length)}</b></button></li>`; }).join("")}
</ol><p class="tnote">Tap a chapter to open it, or turn the page.</p></div>${MORE}${pno}`;
    case "find":
      return `<div class="pin"><h2 class="ptitle sm">Find a classmate</h2><label class="srch">${SEARCH_ICON}<input type="search" placeholder="Name or nickname" aria-label="Search the yearbook" autocomplete="off" spellcheck="false"></label><ul class="hits">${hitRows(all, book.at)}</ul></div>${pno}`;
    case "chap": {
      const b = branchOf(p.g.branch);
      return `<div class="dsym">${sym(b.key)}</div><div class="mini m1">${sym(b.key)}</div><div class="mini m2">${sym(b.key)}</div>
<div class="cin rv"><span class="tag"><b></b>${esc(progs(p.g))}</span><h2 class="dshort">${esc(b.short)}</h2><p class="dname">${esc(b.name)}</p><p class="dclass">Class of 2022</p></div>${pno}`;
    }
    case "roster": {
      const b = branchOf(p.g.branch);
      return `<div class="pin"><p class="kick">${esc(progs(p.g))} · ${esc(b.short)}</p><h2 class="ptitle sm">In this chapter</h2><ul class="names" data-more>${p.g.students.map((s, i, l) => `${dd(s) && !dd(l[i - 1] ?? s) ? '<li class="sep"><h3>Dual Degree</h3></li>' : ""}<li><button type="button" data-go="${book.at.get(s.id)}"><span>${esc(s.name)}${s.nickname ? `<small>“${esc(s.nickname)}”</small>` : ""}</span><b>${book.at.get(s.id)}</b></button></li>`).join("")}</ul></div>${MORE}${pno}`;
    }
    case "port": {
      const { s } = p;
      return `<div class="pcard">${s.photo ? `<img src="${esc(s.photo)}" alt="Portrait of ${esc(s.name)}" width="408" height="656" decoding="async" tabindex="0" role="button" data-zoom>` : ""}<div class="cap rv${s.capTop ? " up" : ""}">${named(s)}</div>${READ}</div>${pno}`;
    }
    case "ans": {
      const { s } = p, b = branchOf(s.branch), a = s.answers;
      const cards = CARDS.filter((k) => a[k]).map((k) => `<section class="card rv${(a[k] ?? "").length > 220 ? " w" : ""}"><h3 class="q"><i></i>${SHORT[k]}</h3><p class="a">${esc(a[k])}</p></section>`).join("");
      // .who is the sheet's header on phones (the portrait card shrinks into it); hidden in the book
      return `<div class="scr" data-more>
<header class="who">${s.passport ?? s.photo ? `<img src="${esc(s.passport ?? s.photo)}" alt="" width="408" height="656" loading="lazy" decoding="async">` : ""}<div>${who(s)}</div></header>
<section class="card rv confess"><span class="mark" aria-hidden="true">”</span><h3 class="q"><i></i>Confession</h3><p class="a">${esc(a.confession)}</p></section>
<section class="card rv meta">${s.passport ? `<img class="pp" src="${esc(s.passport)}" alt="Passport photo of ${esc(s.name)}" width="320" height="400" loading="lazy" decoding="async" tabindex="0" role="button" data-zoom>` : `<div class="pp">${PERSON}<span>Passport photo</span></div>`}<dl>
<div><dt>Branch</dt><dd>${esc(b.name)}</dd></div><div><dt>Program</dt><dd>${esc(s.program)}</dd></div><div><dt>Batch</dt><dd>Class of 2022</dd></div><div><dt>Roll number</dt><dd>${esc(s.roll)}</dd></div><div><dt>Birthday</dt><dd>${esc(s.birthday)}</dd></div></dl></section>
${nets(s)}
${cards ? `<div class="cards">${cards}</div>` : ""}
<section class="mom rv"><h3 class="q"><i></i>Moments</h3>${moments(s)}</section>
</div>${MORE}${pno}`;
    }
  }
}

/** Short label for the reader bar. */
export function title(p: Page | undefined): string {
  if (!p) return "";
  switch (p.t) {
    case "end": case "first": return "Yearbook 2026";
    case "toc": return "Contents";
    case "find": return "Find a classmate";
    case "chap": case "roster": return branchOf(p.g.branch).name;
    default: return p.s.name;
  }
}
