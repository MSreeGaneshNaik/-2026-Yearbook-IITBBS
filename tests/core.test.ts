// `npm test`. Guards every rule between the bundled book data (public/data/students.json) and the page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  clean, fromSnapshot, compareStudents, groupByBranch, createIndex, createTheme, buildYearbook, loadYearbook,
  canonicalBranch, isBTech, type Student,
} from "../src/core";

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

// ---------- B.Tech only ----------
test("program: only B.Tech is in the yearbook", () => {
  for (const p of ["B.Tech", "b tech", "BTECH", "B. Tech."]) assert.equal(isBTech(p), true, p);
  for (const p of ["Dual Degree", "M.Tech", "M.Sc", "Ph.D", "IDD", "B.Tech + M.Tech", "", null]) assert.equal(isBTech(p), false, String(p));
});

test("snapshot: every other program is dropped, so it never reaches a page, the directory or search", () => {
  const list = fromSnapshot([rec({ id: "a" }), rec({ id: "b", program: "M.Tech" }), rec({ id: "c", program: "Dual Degree" }), rec({ id: "d", program: "M.Sc" })]);
  assert.deepEqual(list.map((s) => s.id), ["a"]);
  const yb = buildYearbook([rec({ id: "a" }), rec({ id: "b", name: "Hidden Mtech", program: "M.Tech" })]);
  assert.equal(yb.search.find("mtech").length, 0);
  assert.deepEqual(yb.groups.flatMap((g) => g.students.map((s) => s.id)), ["a"]);
});

test("the shipped data file is B.Tech only, well formed, and every photo exists", () => {
  const raw = JSON.parse(readFileSync("public/data/students.json", "utf8")) as Record<string, unknown>[];
  assert.ok(raw.length > 0);
  assert.ok(raw.every((r) => r.program === "B.Tech"), "a non-B.Tech record is in students.json");
  const list = fromSnapshot(raw);
  assert.equal(list.length, raw.length, "a record was rejected as malformed");
  for (const s of list) {
    assert.ok(s.photo, `${s.id} has no photo`);
    readFileSync(`public/${s.photo}`); // throws if missing
    assert.ok(!("personality_change" in s.answers));
  }
});

// ---------- snapshot hygiene ----------
test("snapshot: hidden questions, bad ids, outside photo urls and duplicates are dropped; text is cleaned", () => {
  const [s, ...rest] = fromSnapshot([
    rec({ name: "Test‮ Person", answers: { personality_change: "x", life_lesson: " y ", bogus: "z" } }),
    rec({ id: "../evil" }), rec({ id: "test-person" }), rec({ id: "no-name", name: "  " }), null, 7, "x",
    rec({ id: "remote", photo: "https://evil.example/x.png" }),
  ]);
  assert.equal(s.name, "Test Person");
  assert.deepEqual(s.answers, { life_lesson: "y" });
  assert.equal(rest.length, 1);
  assert.equal(rest[0].id, "remote"); assert.equal(rest[0].photo, null);
  assert.deepEqual(fromSnapshot({ not: "a list" }), []);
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
    student({ id: "b", name: "Batman Fan", answers: { personality_change: "nonchalance" } as Student["answers"] }),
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

// ---------- loader ----------
test("loader: reads the bundled file from its own origin, sorted, with id lookup", async () => {
  const calls: [string, RequestInit | undefined][] = [];
  const f = async (url: string, init?: RequestInit) => {
    calls.push([url, init]);
    return new Response(JSON.stringify([rec({ id: "z", name: "Zoe", branch: "Mechanical" }), rec({ id: "a", name: "Ann" }), rec({ id: "m", program: "M.Tech" })]));
  };
  const yb = await loadYearbook("/data/students.json", f);
  assert.deepEqual(yb.students.map((s) => s.id), ["a", "z"]);
  assert.equal(yb.byId("z")?.name, "Zoe");
  assert.equal(yb.byId("m"), undefined);
  assert.equal(calls.length, 1); assert.equal(calls[0][1]?.credentials, "same-origin");
  await assert.rejects(loadYearbook("/x", async () => new Response("", { status: 404 })), /snapshot 404/);
});
