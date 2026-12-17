// `npm test`. Guards every rule between the bundled book data (public/data/students.json) and the page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  clean, fromSnapshot, compareStudents, groupByBranch, createIndex, buildYearbook, loadYearbook,
  canonicalBranch, programOf, PROGRAMS, profileFromHash, MOVED, type Student,
} from "../src/core";
import { bookFrom, branchOf, render } from "../src/pages";
import { fold, mul } from "../src/flip";

const rec = (o: Record<string, unknown> = {}) => ({
  id: "test-person", page: 9, name: "Test Person", nickname: "Tee", program: "B.Tech", dept: "Computer Science and Engineering",
  branch: "Computer Science", photo: "faces/009.webp", answers: { life_lesson: "Be kind" }, ...o,
});
const student = (o: Partial<Student>): Student => ({ id: "x", name: "A", nickname: "", program: "B.Tech", branch: "Computer Science", photo: null, answers: {}, ...o });

// ---------- text ----------
test("clean: strips control, zero-width and bidi characters, keeps emoji whole", () => {
  assert.equal(clean("a\u0000b‮c​  d", 100), "abc d");
  assert.equal(clean("\u{1F468}‍\u{1F469}‍\u{1F467} family", 100), "\u{1F468}‍\u{1F469}‍\u{1F467} family"); // ZWJ survives
  assert.equal(clean("\u{1F987}\u{1F987}\u{1F987}", 2), "\u{1F987}\u{1F987}");
  assert.equal(clean("x".repeat(50), 10).length, 10);
  assert.equal(clean(null, 5), "");
});

// ---------- B.Tech and Dual Degree only ----------
test("program: only B.Tech and Dual Degree are in the yearbook", () => {
  for (const p of ["B.Tech", "b tech", "BTECH", "B. Tech."]) assert.equal(programOf(p), "B.Tech", p);
  for (const p of ["Dual Degree", "dual degree", "Dual-Degree"]) assert.equal(programOf(p), "Dual Degree", p);
  for (const p of ["M.Tech", "M.Sc", "Ph.D", "IDD", "B.Tech + M.Tech", "", null]) assert.equal(programOf(p), null, String(p));
});

test("snapshot: every other program is dropped, so it never reaches a page, the directory or search", () => {
  const list = fromSnapshot([rec({ id: "a" }), rec({ id: "b", program: "M.Tech" }), rec({ id: "c", program: "dual degree" }), rec({ id: "d", program: "M.Sc" })]);
  assert.deepEqual(list.map((s) => [s.id, s.program]), [["a", "B.Tech"], ["c", "Dual Degree"]]);
  const yb = buildYearbook([rec({ id: "a" }), rec({ id: "b", name: "Hidden Mtech", program: "M.Tech" })]);
  assert.equal(yb.search.find("mtech").length, 0);
  assert.deepEqual(yb.groups.flatMap((g) => g.students.map((s) => s.id)), ["a"]);
});

test("the shipped data file is B.Tech and Dual Degree only, well formed, and every photo exists", () => {
  const raw = JSON.parse(readFileSync("public/data/students.json", "utf8")) as Record<string, unknown>[];
  assert.ok(raw.length > 0);
  assert.ok(raw.every((r) => PROGRAMS.includes(String(r.program))), "an M.Tech/M.Sc/other record is in students.json");
  const list = fromSnapshot(raw);
  assert.equal(list.length, raw.length, "a record was rejected as malformed");
  // photos are optional (blank until a student sends theirs), but every one that is named must ship
  for (const s of list) for (const f of [s.photo, s.passport, ...(s.gallery ?? [])]) if (f) readFileSync(`public/${f}`); // throws if missing
});

// ---------- snapshot hygiene ----------
test("snapshot: hidden questions, bad ids, outside photo urls and duplicates are dropped; text is cleaned", () => {
  const [s, ...rest] = fromSnapshot([
    rec({ name: "Test‮ Person", answers: { how_i_changed: "x", life_lesson: " y ", bogus: "z" } }),
    rec({ id: "../evil" }), rec({ id: "test-person" }), rec({ id: "no-name", name: "  " }), null, 7, "x",
    rec({ id: "remote", photo: "https://evil.example/x.png" }),
  ]);
  assert.equal(s.name, "Test Person");
  assert.deepEqual(s.answers, { life_lesson: "y" });
  assert.equal(rest.length, 1);
  assert.equal(rest[0].id, "remote"); assert.equal(rest[0].photo, null);
  assert.deepEqual(fromSnapshot({ not: "a list" }), []);
});

test("snapshot: roll, links and photos keep only well-formed values; only a plain Gmail address gets in", () => {
  const [s] = fromSnapshot([rec({
    roll: "22CS01065", passport: "https://evil.example/x.jpg", gallery: ["faces/009.webp", "javascript:alert(1)"],
    links: { github: "https://github.com/MSreeGaneshNaik", instagram: "javascript:alert(1)", linkedin: "https://evil.example/in/x", phone: "+919000000000", email: "a.b_9@gmail.com" },
  })]);
  assert.equal(s.roll, "22CS01065");
  assert.equal(s.passport, undefined);
  assert.deepEqual(s.gallery, ["faces/009.webp", ""]);
  assert.deepEqual(s.links, { github: "https://github.com/MSreeGaneshNaik", phone: "+919000000000", email: "a.b_9@gmail.com" });
  for (const bad of ["a@b.c", "22cs01065@iitbbs.ac.in", "x@gmail.com?cc=evil@x.y", "x@gmail.com\n", "Mixed@gmail.com", ".x@gmail.com", "x\"><b>@gmail.com", "mailto:x@gmail.com"])
    assert.equal(fromSnapshot([rec({ links: { email: bad } })])[0].links?.email, undefined, bad);
  assert.equal(fromSnapshot([rec({ roll: "22cs01065'><b>" })])[0].roll, undefined);
});

test("search: a roll number finds its student", () => {
  const idx = createIndex([student({ id: "a", name: "A", roll: "22CS01065" }), student({ id: "b", name: "B" })]);
  assert.deepEqual(idx.find("22cs01065").map((h) => h.student.id), ["a"]);
});

test("branch names are canonical", () => {
  assert.equal(canonicalBranch("Computer Science and Engineering"), "Computer Science");
  assert.equal(canonicalBranch("Electronics & Communication Engg"), "Electronics and Communication");
  assert.equal(canonicalBranch("Electrical and Computer Science"), "Electrical and Computer Sciences");
  assert.equal(canonicalBranch("Metallurgical and Materials Engineering"), "Metallurgy and Materials");
  assert.equal(canonicalBranch("Civil Engineering"), "Civil and Infrastructure");
  assert.equal(canonicalBranch("Underwater basket weaving"), "Other");
});

// ---------- order and search ----------
test("order: branch, then name; groups keep it", () => {
  const list = [
    student({ id: "1", name: "Zed", branch: "Mechanical" }),
    student({ id: "2", name: "Bea", branch: "Mechanical" }),
    student({ id: "3", name: "amy", branch: "Computer Science" }),
    student({ id: "4", name: "Cal", branch: "Civil and Infrastructure" }),
    student({ id: "5", name: "Abe", branch: "Computer Science" }),
  ].sort(compareStudents);
  assert.deepEqual(list.map((s) => s.id), ["5", "3", "2", "1", "4"]);
  assert.deepEqual(groupByBranch(list).map((g) => [g.branch, g.students.length]), [["Computer Science", 2], ["Mechanical", 2], ["Civil and Infrastructure", 1]]);
});

test("search: names first, then answers; hidden answers are not searchable", () => {
  const idx = createIndex([
    student({ id: "g", name: "M Sree Ganesh", nickname: "Ganni Bhai", answers: { confession: "I hate light cause I'm Batman" } }),
    student({ id: "b", name: "Batman Fan", answers: { bogus: "nonchalance" } as Student["answers"] }),
  ]);
  assert.deepEqual(idx.find("batman").map((h) => h.student.id), ["b", "g"]);
  assert.equal(idx.find("ganni")[0].student.id, "g");
  assert.equal(idx.find("nonchalance").length, 0);
  assert.deepEqual(idx.find("  "), []);
  const t0 = Date.now(); idx.find("a ".repeat(5000)); assert.ok(Date.now() - t0 < 50); // long input is capped
});

// ---------- loader ----------
test("loader: reads the bundled file from its own origin, sorted, B.Tech and Dual Degree only", async () => {
  const calls: [string, RequestInit | undefined][] = [];
  const f = async (url: string, init?: RequestInit) => {
    calls.push([url, init]);
    return new Response(JSON.stringify([rec({ id: "z", name: "Zoe", branch: "Mechanical" }), rec({ id: "d", name: "Abe", program: "Dual Degree" }), rec({ id: "a", name: "Ann" }), rec({ id: "m", program: "M.Tech" })]));
  };
  const yb = await loadYearbook("/data/students.json", f);
  // within a branch B.Tech comes before Dual Degree, whatever the names
  assert.deepEqual(yb.students.map((s) => s.id), ["a", "d", "z"]);
  assert.equal(calls.length, 1); assert.equal(calls[0][1]?.credentials, "same-origin");
  assert.equal(calls[0][1]?.cache, "no-cache", "a fresh deploy must show on the next load");
  await assert.rejects(loadYearbook("/x", async () => new Response("", { status: 404 })), /snapshot 404/);
});

// ---------- the book ----------
test("book: chapters run CSE first, and every portrait sits on a left page facing its answers", () => {
  const yb = buildYearbook(JSON.parse(readFileSync("public/data/students.json", "utf8")));
  const book = bookFrom(yb.groups);
  assert.deepEqual([...book.start.keys()].map((g) => branchOf(g.branch).short), ["CSE", "ECE", "EE", "SECS", "ME", "Civil", "MME"]);
  book.pages.forEach((p, i) => {
    if (p.t !== "port") return;
    assert.equal(i % 2, 0, `${p.s.name}'s portrait is on a right page`); // spread n shows pages 2n and 2n+1
    const next = book.pages[i + 1];
    assert.ok(next.t === "ans" && next.s === p.s);
  });
});

test("book: a chapter lists B.Tech first, then Dual Degree under its own heading, and every profile says its program", () => {
  const yb = buildYearbook(JSON.parse(readFileSync("public/data/students.json", "utf8")));
  const book = bookFrom(yb.groups);
  for (const [g, n] of book.start) {
    const progs = g.students.map((s) => s.program);
    assert.deepEqual(progs, [...progs].sort((a, b) => Number(a !== "B.Tech") - Number(b !== "B.Tech")), `${g.branch} mixes programs`);
    const roster = render(book, n + 1, yb.students), seps = roster.split('class="sep"').length - 1;
    assert.equal(seps, progs.includes("B.Tech") && progs.includes("Dual Degree") ? 1 : 0, g.branch);
  }
  const dd = yb.students.find((s) => s.program === "Dual Degree")!;
  assert.equal(yb.search.find("dual degree", 999).length, yb.students.filter((s) => s.program === "Dual Degree").length);
  assert.match(render(book, book.at.get(dd.id)! + 1, yb.students), /Dual Degree · /);
});

test("pages: a form student's Gmail is a mailto chip in Find me online", () => {
  const yb = buildYearbook(JSON.parse(readFileSync("public/data/students.json", "utf8")));
  const book = bookFrom(yb.groups), s = yb.students.find((x) => x.links?.email)!;
  const html = book.pages.map((_, i) => render(book, i, yb.students)).join("");
  assert.match(html, new RegExp(`<a class="nchip n-email" href="mailto:${s.links!.email.replace(/\./g, "\\.")}"><span class="logo"><svg[^>]*><path d="[^"]+"/></svg></span>${s.links!.email.replace(/\./g, "\\.")}</a>`));
});

test("pages: every Find me online chip carries its network's inline vector logo, never an image", () => {
  const yb = buildYearbook(JSON.parse(readFileSync("public/data/students.json", "utf8")));
  const book = bookFrom(yb.groups);
  const html = book.pages.map((_, i) => render(book, i, yb.students)).join("");
  const chips = html.match(/<a class="nchip[^>]*>.*?<\/a>/g) ?? [];
  assert.ok(chips.length > 0);
  for (const c of chips) assert.match(c, /^<a class="nchip n-(instagram|linkedin|github|x|facebook|phone|email)"[^>]*><span class="logo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M[^"]+"\/><\/svg><\/span>/);
  assert.ok(!chips.some((c) => c.includes("<img")));
});

test("pages: nothing inside a page reuses a page-type class (a .toc list once stretched the whole Contents page)", () => {
  const yb = buildYearbook(JSON.parse(readFileSync("public/data/students.json", "utf8")));
  const book = bookFrom(yb.groups), types = new Set(book.pages.map((p) => p.t));
  // site.css styles the landing page globally; its .chip once squeezed the "Find me online" links
  const site = new Set([...readFileSync("src/styles/site.css", "utf8").matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
  book.pages.forEach((p, i) => {
    for (const [, cls] of render(book, i, yb.students).matchAll(/class="([^"]+)"/g))
      for (const c of cls.split(" ")) {
        assert.ok(!types.has(c as never), `a "${p.t}" page has an element with class ${c}`);
        assert.ok(!site.has(c), `a "${p.t}" page uses class ${c}, which site.css also styles`);
      }
  });
});

test("fold: a flat page stays put, a turned page lands face-up on the left, the corner never stretches", () => {
  const pw = 400, ph = 560, at = (m: number[], x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const near = (a: number[], b: number[]) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01, `${a} vs ${b}`);
  const flat = fold(pw, ph, ph, { x: pw, y: ph });
  near(at(mul(flat.clip, flat.front), 123, 45), [123, 45]);
  const done = fold(pw, ph, ph, { x: -pw, y: ph }), back = mul(done.clip, done.back);
  near(at(back, 0, 0), [-pw, 0]); near(at(back, pw, ph), [0, ph]); // the back page is the new left page
  const far = fold(pw, ph, ph, { x: -5 * pw, y: -ph });
  assert.ok(Math.hypot(far.p.x, far.p.y - ph) <= pw + 1e-6);
});

test("moments: only real photos can expand and open; a profile with none shows still placeholders", () => {
  const yb = buildYearbook(JSON.parse(readFileSync("public/data/students.json", "utf8")));
  const book = bookFrom(yb.groups);
  const gal = (has: boolean) => {
    const i = book.pages.findIndex((p) => p.t === "ans" && !!p.s.gallery?.length === has);
    return render(book, i, yb.students).match(/<div class="gal[^]*?<\/div>/)![0];
  };
  const full = gal(true), empty = gal(false);
  assert.equal(full.match(/<figure/g)!.length, full.match(/<img/g)!.length, "every shown slot has a photo");
  assert.ok(!full.includes("bare"));
  assert.ok(empty.includes('class="gal bare"') && !empty.includes("tabindex") && !empty.includes("<img"));
  assert.equal(full.match(/data-zoom/g)!.length, full.match(/<img/g)!.length, "every photo opens full size");
  assert.ok(!empty.includes("data-zoom"), "placeholders never open");
});

test("data: no answer carries a printed question glued in by the OCR, and no text carries an email address", () => {
  for (const s of JSON.parse(readFileSync("public/data/students.json", "utf8")))
    for (const [k, v] of Object.entries({ ...s.answers, name: s.name, nickname: s.nickname })) {
      // the book's own wording of each question
      assert.ok(!/about your college life\?|about your batch\?|in college life\?|before and after college\?|comrade section|life lessons you learned/i.test(String(v)), `${s.id} ${k}`);
      assert.ok(!/\S@\S+\.\S/.test(String(v)), `${s.id} ${k} has an email address`);
    }
});

// ---------- footer crowd ----------
test("crowd: every classmate in the book has a figure, and every figure is a classmate", () => {
  const crowd = JSON.parse(readFileSync("public/data/crowd.json", "utf8")) as { lib: string[]; people: { id: string; name: string; parts: number[] }[] };
  const book = fromSnapshot(JSON.parse(readFileSync("public/data/students.json", "utf8"))).map((s) => s.id).sort();
  assert.deepEqual(crowd.people.map((p) => p.id).sort(), book);
  for (const p of crowd.people) {
    assert.ok(p.name && p.name.length <= 11, p.id);
    assert.ok(p.parts.every((k) => k >= 0 && k < crowd.lib.length), p.id);
  }
  assert.ok(crowd.lib.every((f) => !/<script|on\w+=|href/i.test(f))); // parts are plain paths, nothing that runs
});

// ---------- profile links (LIVE#<id>): every shared link must open its own profile ----------
test("links: every student in students.json has a working profile link, with their name, photos and Find me online", () => {
  const raw = JSON.parse(readFileSync("public/data/students.json", "utf8")) as { id: string; name: string; links?: Record<string, string> }[];
  const yb = buildYearbook(raw), book = bookFrom(yb.groups), ids = new Set(yb.students.map((s) => s.id));
  const has = (i: string) => ids.has(i), html = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  assert.equal(new Set(raw.map((r) => r.id)).size, raw.length, "two profiles share an id");
  for (const r of raw) {
    assert.ok(ids.has(r.id), `${r.id} is in students.json but never reaches the book`);
    for (const link of ["#" + r.id, "#" + encodeURIComponent(r.id), r.id.toUpperCase(), `#${r.id}.`, `#${r.id}%20`])
      assert.equal(profileFromHash(link, has), r.id, `${link} does not open ${r.id}`);
    const n = book.at.get(r.id);
    assert.ok(n != null, `${r.id} has no page`);
    const port = render(book, n, yb.students), ans = render(book, n + 1, yb.students), s = yb.students.find((x) => x.id === r.id)!;
    assert.equal(book.pages[n].t, "port");
    assert.ok(port.includes(`<h2 class="name">${html(r.name)}</h2>`), `${r.id}'s page does not show their name`);
    if (s.photo) assert.ok(port.includes(`src="${s.photo}"`), `${r.id}'s portrait is missing`);
    if (s.passport) assert.ok(ans.includes(`src="${s.passport}"`), `${r.id}'s passport photo is missing`);
    for (const [k, v] of Object.entries(r.links ?? {})) {
      const href = k === "phone" ? `tel:${v}` : k === "email" ? `mailto:${v}` : v;
      assert.ok(ans.includes(`href="${html(href)}"`), `${r.id}'s ${k} link is missing from Find me online`);
    }
  }
});

test("links: the footer crowd and merged profiles only point at real profiles", () => {
  const ids = new Set(buildYearbook(JSON.parse(readFileSync("public/data/students.json", "utf8"))).students.map((s) => s.id));
  const crowd = JSON.parse(readFileSync("public/data/crowd.json", "utf8")) as { people: { id: string }[] };
  for (const p of crowd.people) assert.ok(ids.has(p.id), `crowd figure ${p.id} opens nothing`);
  for (const [from, to] of Object.entries(MOVED)) { assert.ok(ids.has(to), `${from} moved to a missing profile`); assert.equal(profileFromHash("#" + from, (i) => ids.has(i)), to); }
});

test("links: a broken or foreign hash opens nothing and never throws", () => {
  const has = (i: string) => i === "mohith-prakash";
  for (const h of ["", "#", "#%", "#%E0%A4", "#%zz", "#nobody", "#../x", "#<script>", "#mohith"]) assert.equal(profileFromHash(h, has), null, h);
  for (const h of ["#Mohith%20Prakash", "#MOHITH-PRAKASH", "# mohith-prakash ", "#mohith-prakash)", "#mohith_prakash", "mohith-prakash"]) assert.equal(profileFromHash(h, has), "mohith-prakash", h);
});
