// `npm test`. Guards every rule between the public Google Sheet and the page.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseCsv, CsvError, clean, normRoll, drivePhoto, socialUrl, safeFormUrl, isHidden,
  buildLive, PrivateColumnError, mergeStudents, fromSnapshot, compareStudents, groupByProgram,
  createIndex, createTheme, createYearbook, checkCsvUrl, canonicalBranch, canonicalProgram, type Student,
} from "../src/core";

const ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";
const row = (o: Record<string, string> = {}) => ({
  timestamp: "15/12/2026 10:00:00", roll: "22CS01001", name: "Test Person", nickname: "Tee", program: "B.Tech",
  branch: "Computer Science and Engineering", photo: `https://drive.google.com/open?id=${ID}`, life_lesson: "first", ...o,
});

// ---------- csv ----------
test("csv: quoted commas, doubled quotes, newlines, CRLF and a BOM", () => {
  const rows = parseCsv('﻿name,text\r\n"A, B","say ""hi""\nthere"\r\n\r\n');
  assert.deepEqual(rows.map((r) => ({ ...r })), [{ name: "A, B", text: 'say "hi"\nthere' }]);
});
test("csv: a __proto__ header can't pollute objects", () => {
  const [r] = parseCsv("__proto__,name\nx,y\n");
  assert.equal(({} as Record<string, unknown>).y, undefined);
  assert.equal(r.name, "y");
});
test("csv: size, row and column limits", () => {
  assert.throws(() => parseCsv("a\n" + "x\n".repeat(20), { maxBytes: 10, maxRows: 99, maxCols: 9 }), CsvError);
  assert.throws(() => parseCsv("a\n" + "x\n".repeat(20), { maxBytes: 1e6, maxRows: 5, maxCols: 9 }), CsvError);
  assert.throws(() => parseCsv("a,b,c,d\n", { maxBytes: 1e6, maxRows: 9, maxCols: 3 }), CsvError);
});

// ---------- sanitizing ----------
test("clean: strips control, zero-width and bidi characters, keeps emoji whole", () => {
  assert.equal(clean("a\u0000b‮c​  d", 100), "abc d");
  assert.equal(clean("👨‍👩‍👧 family", 100), "👨‍👩‍👧 family"); // ZWJ survives
  assert.equal(clean("🦇🦇🦇", 2), "🦇🦇");
  assert.equal(clean("x".repeat(50), 10).length, 10);
  assert.equal(clean(null, 5), "");
});
test("roll: format lock", () => {
  assert.equal(normRoll(" 22cs 01013 "), "22CS01013");
  for (const bad of ["22CS0101", "2CS010133", "22C501013", "../22CS01013", "22CS01013x"]) assert.equal(normRoll(bad), "");
});
test("photos: only Google Drive file ids, rewritten to Drive's thumbnail endpoint", () => {
  assert.equal(drivePhoto(`https://drive.google.com/open?id=${ID}`), `https://drive.google.com/thumbnail?id=${ID}&sz=w1000`);
  assert.equal(drivePhoto(`https://drive.google.com/file/d/${ID}/view`), `https://drive.google.com/thumbnail?id=${ID}&sz=w1000`);
  for (const bad of ["javascript:alert(1)", "https://evil.example/x.png", `http://drive.google.com/open?id=${ID}`,
    `https://drive.google.com.evil.example/open?id=${ID}`, `https://evil.example/?u=https://drive.google.com/open?id=${ID}`,
    "https://drive.google.com/open?id=short", `https://drive.google.com/open?id=${ID}"><img`]) assert.equal(drivePhoto(bad), null, bad);
});
test("socials: handles and own-site links only, rebuilt on a fixed host", () => {
  assert.equal(socialUrl("instagram", "@ganni.bhai"), "https://www.instagram.com/ganni.bhai/");
  assert.equal(socialUrl("instagram", "https://instagram.com/ganni.bhai?igsh=x"), "https://www.instagram.com/ganni.bhai/");
  assert.equal(socialUrl("x", "twitter.com/ganni_b"), "https://x.com/ganni_b");
  assert.equal(socialUrl("linkedin", "https://in.linkedin.com/in/m-sree-ganesh-123/"), "https://www.linkedin.com/in/m-sree-ganesh-123/");
  assert.equal(socialUrl("github", "MSreeGaneshNaik"), "https://github.com/MSreeGaneshNaik");
  for (const bad of ["javascript:alert(1)", "https://evil.example/ganni", "data:text/html,x", "a b", "<script>", "ganni\"onmouseover=x"])
    assert.equal(socialUrl("instagram", bad), null, bad);
  assert.equal(socialUrl("github", "https://instagram.com/x"), null);
});
test("form link: Google Forms over https only", () => {
  assert.ok(safeFormUrl("https://docs.google.com/forms/d/e/abc/viewform"));
  assert.ok(safeFormUrl("https://forms.gle/abc"));
  for (const bad of ["", "javascript:alert(1)", "http://forms.gle/abc", "https://docs.google.com/spreadsheets/d/x", "https://forms.gle.evil.example/x"])
    assert.equal(safeFormUrl(bad), null, bad);
});
test("moderation: blank is live, No hides", () => {
  assert.equal(isHidden(""), false); assert.equal(isHidden("Yes"), false);
  for (const v of ["No", "no", "N", "hide", "Rejected"]) assert.equal(isHidden(v), true, v);
});

// ---------- ingest ----------
test("ingest: valid roll, consent, moderation; latest entry wins", () => {
  const out = buildLive([
    row(), row({ life_lesson: "second" }),
    row({ roll: "bad" }), row({ roll: "22CS01002", approved: "No" }),
    row({ roll: "22CS01003", consent: "" }), row({ roll: "22CS01004", name: "" }),
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].answers.life_lesson, "second");
  assert.equal(out[0].id, "r-22cs01001");
  assert.equal(out[0].branch, "Computer Science");
});
test("ingest: hidden questions never reach the page", () => {
  const [s] = buildLive([row({ personality_change: "secret" })]);
  assert.equal((s.answers as Record<string, string>).personality_change, undefined);
});
test("ingest: four photo slots in order, socials validated", () => {
  const link = (n: string) => `https://drive.google.com/open?id=${ID}${n}`;
  const [s] = buildLive([row({ photo: link("a"), group_photo: link("b"), favorite_photo: "https://evil.example/x.jpg", optional_photo: link("d"), instagram: "@ok_name", x: "javascript:alert(1)" })]);
  assert.deepEqual(s.photos.map((p) => p.slot), ["profile", "group", "extra"]);
  assert.equal(s.photo, s.photos[0].url);
  assert.deepEqual(s.socials, { instagram: "https://www.instagram.com/ok_name/" });
});
test("ingest: a tab that exposes private columns is refused", () => {
  assert.throws(() => buildLive([row({ "Email Address": "22cs01001@iitbbs.ac.in" })]), PrivateColumnError);
  assert.throws(() => buildLive([row({ phone: "999" })]), PrivateColumnError);
  assert.throws(() => buildLive([row()], [{ to_roll: "22CS01001", from_name: "A", text: "t", gmail: "x@gmail.com" }]), PrivateColumnError);
});
test("ingest: testimonials attach by roll, dedupe, respect moderation and the cap", () => {
  const t = (o: Record<string, string> = {}) => ({ to_roll: "22cs01001", from_name: "Friend", text: "Legend.", ...o });
  const [s] = buildLive([row()], [t(), t(), t({ text: "hidden", approved: "No" }), t({ to_roll: "22CS09999" }), t({ from_name: "" }),
    ...Array.from({ length: 60 }, (_, i) => t({ text: `note ${i}` }))]);
  assert.equal(s.testimonials[0].text, "Legend.");
  assert.equal(s.testimonials.length, 40);
  assert.ok(!s.testimonials.some((x) => x.text === "hidden"));
});
test("program and branch names are canonical", () => {
  assert.equal(canonicalProgram("Dual degree (IDD)"), "Dual Degree");
  assert.equal(canonicalProgram("M. Tech"), "M.Tech");
  assert.equal(canonicalBranch("Electronics and Communication Engineering"), "Electronics and Communication");
  assert.equal(canonicalBranch("Thermal Science and Engineering"), "Mechanical");
  assert.equal(canonicalBranch("Infrastructure"), "Civil and Infrastructure");
  assert.equal(canonicalBranch("Electrical and Computer Sciences"), "Electrical and Computer Sciences");
});

// ---------- merge, order, groups ----------
const printed = (o: Partial<Student>): Student => ({ id: "x", name: "A", nickname: "", program: "B.Tech", branch: "Computer Science", photo: null, photos: [], socials: {}, answers: {}, testimonials: [], source: "print", ...o });
test("merge: a live entry updates a printed page only by roll, never by name (no takeovers)", () => {
  const base = [printed({ id: "a", name: "Test Person", roll: "22CS01001", answers: { life_lesson: "old", will_miss: "kept" } }),
    printed({ id: "v", name: "Victim Name", branch: "Computer Science", photo: "faces/v.webp", answers: { confession: "mine" } })];
  const live = buildLive([row({ life_lesson: "new" }),
    row({ roll: "22CS09999", name: "Victim Name", confession: "fake", instagram: "@attacker" })]);
  const out = mergeStudents(base, live);
  const a = out.find((s) => s.id === "a")!;
  assert.deepEqual(a.answers, { life_lesson: "new", will_miss: "kept" });
  assert.equal(a.updated, true);
  assert.equal(base[0].answers.life_lesson, "old"); // printed data untouched
  const v = out.find((s) => s.id === "v")!;
  assert.deepEqual(v.answers, { confession: "mine" }); // name match alone changes nothing
  assert.equal(v.photo, "faces/v.webp");
  assert.equal(v.roll, undefined);
  assert.ok(out.find((s) => s.id === "r-22cs09999")); // the attacker's entry is only their own page
  assert.equal(out.length, 3);
});
test("snapshot: drops hidden questions and fills missing fields", () => {
  const [s] = fromSnapshot([{ id: "a", name: "A", program: "B.Tech", branch: "Physics", photo: "faces/1.webp", answers: { personality_change: "x", life_lesson: "y" } }, { bogus: 1 }]);
  assert.deepEqual(s.answers, { life_lesson: "y" });
  assert.deepEqual(s.photos, [{ slot: "profile", url: "faces/1.webp" }]);
  assert.equal(fromSnapshot("nope").length, 0);
});
test("order: program, then branch, then name; groups keep it", () => {
  const list = [
    printed({ id: "1", name: "Zed", program: "M.Tech", branch: "Mechanical" }),
    printed({ id: "2", name: "Bea", program: "B.Tech", branch: "Mechanical" }),
    printed({ id: "3", name: "amy", program: "B.Tech", branch: "Computer Science" }),
    printed({ id: "4", name: "Cal", program: "Dual Degree", branch: "Civil and Infrastructure" }),
    printed({ id: "5", name: "Abe", program: "B.Tech", branch: "Computer Science" }),
  ].sort(compareStudents);
  assert.deepEqual(list.map((s) => s.id), ["5", "3", "2", "4", "1"]);
  const g = groupByProgram(list);
  assert.deepEqual(g.map((p) => [p.program, p.branches.map((b) => b.branch)]), [["B.Tech", ["Computer Science", "Mechanical"]], ["Dual Degree", ["Civil and Infrastructure"]], ["M.Tech", ["Mechanical"]]]);
});

// ---------- search ----------
test("search: names first, then answers; hidden answers are not searchable", () => {
  const idx = createIndex([
    printed({ id: "g", name: "M Sree Ganesh", nickname: "Ganni Bhai", answers: { confession: "I hate light cause I'm Batman" } }),
    printed({ id: "b", name: "Batman Fan", answers: { personality_change: "nonchalance" } as Student["answers"] }),
  ]);
  assert.deepEqual(idx.find("batman").map((h) => h.student.id), ["b", "g"]);
  assert.equal(idx.find("batman")[1].answer?.[0], "confession");
  assert.equal(idx.find("ganni")[0].student.id, "g");
  assert.equal(idx.find("nonchalance").length, 0);
  assert.equal(idx.ids("  "), null);
  const t0 = Date.now(); idx.find("a ".repeat(5000)); assert.ok(Date.now() - t0 < 50); // long input is capped
});

// ---------- theme ----------
test("theme: stored choice, then system preference; persists and notifies", () => {
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  const applied: string[] = [];
  const t = createTheme({ storage, prefersDark: () => true, apply: (x) => applied.push(x) });
  assert.equal(t.get(), "dark");
  let heard = "";
  t.subscribe((x) => (heard = x));
  t.toggle();
  assert.equal(t.get(), "light"); assert.equal(mem.get("yb-theme"), "light"); assert.equal(heard, "light");
  assert.equal(createTheme({ storage, prefersDark: () => true }).get(), "light");
  t.set("purple" as never); assert.equal(t.get(), "light");
  const broken = { getItem: (): string | null => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.doesNotThrow(() => createTheme({ storage: broken }).toggle());
});

// ---------- store ----------
const csv = (rows: Record<string, string>[]) => [Object.keys(rows[0]).join(","), ...rows.map((r) => Object.values(r).map((v) => `"${v.replace(/"/g, '""')}"`).join(","))].join("\n");
function fakeFetch(map: Record<string, () => Response>) {
  const calls: string[] = [];
  const f = async (url: string) => { calls.push(url); const k = Object.keys(map).find((p) => url.startsWith(p)); if (!k) throw new Error("offline"); return map[k](); };
  return { f, calls };
}
const SHEET = "https://docs.google.com/spreadsheets/d/e/X/pub?gid=0&single=true&output=csv";
test("store: snapshot plus sheet, sorted; keeps the last good copy when the sheet fails", async () => {
  let sheetOk = true;
  const { f, calls } = fakeFetch({
    "/data/students.json": () => new Response(JSON.stringify([{ id: "p", name: "Printed Person", program: "M.Sc", branch: "Physics", answers: {} }])),
    [SHEET.split("?")[0]]: () => sheetOk ? new Response(csv([row()]), { headers: { "content-type": "text/csv" } }) : new Response("<html>sign in</html>", { headers: { "content-type": "text/html" } }),
  });
  const yb = createYearbook({ snapshotUrl: "/data/students.json", studentsCsv: SHEET, testimonialsCsv: "", refreshMs: 0 }, { fetch: f });
  await yb.load();
  const s1 = await yb.refresh();
  assert.equal(s1.live, "sheet");
  assert.deepEqual(s1.students.map((s) => s.id), ["r-22cs01001", "p"]);
  assert.ok(yb.byId("r-22cs01001"));
  assert.ok(calls.some((c) => c.includes("cb=")));
  sheetOk = false;
  const s2 = await yb.refresh();
  assert.equal(s2.live, "error");
  assert.equal(s2.students.length, 2); // last good copy kept
});
test("store: an emptied sheet removes live entries (un-approving works)", async () => {
  let rows = [row()];
  const { f } = fakeFetch({
    "/s.json": () => new Response("[]"),
    [SHEET.split("?")[0]]: () => new Response(rows.length ? csv(rows) : "roll,name\n", { headers: { "content-type": "text/csv" } }),
  });
  const yb = createYearbook({ snapshotUrl: "/s.json", studentsCsv: SHEET, testimonialsCsv: "", refreshMs: 0 }, { fetch: f });
  await yb.load(); await yb.refresh();
  assert.equal(yb.get().students.length, 1);
  rows = []; await yb.refresh();
  assert.equal(yb.get().students.length, 0);
});
test("store: the sheet link must be a Google published CSV over https", () => {
  assert.ok(checkCsvUrl(SHEET));
  for (const bad of ["http://docs.google.com/x", "https://evil.example/pub.csv", "https://docs.google.com.evil.example/x", "https://user:pw@docs.google.com/x"])
    assert.throws(() => checkCsvUrl(bad), bad);
});
