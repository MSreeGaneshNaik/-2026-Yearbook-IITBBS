// Run with `npm test`. Guards the parser and sanitizer that stand between the public Google Sheet and the page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, clean, safePhoto, build } from "../src/live";

test("csv keeps quoted commas, quotes and newlines", () => {
  const rows = parseCsv('name,text\r\n"A, B","say ""hi""\nthere"\n');
  assert.deepEqual(rows, [{ name: "A, B", text: 'say "hi" there'.replace(" there", "\nthere") }]);
});

test("clean strips control and bidi characters and caps length", () => {
  assert.equal(clean("a\u0000b‮c  d", 100), "abc d");
  assert.equal(clean("x".repeat(50), 10).length, 10);
});

test("photos must be Google Drive ids", () => {
  assert.equal(safePhoto("javascript:alert(1)"), null);
  assert.equal(safePhoto("https://evil.example/x.png"), null);
  assert.match(safePhoto("https://drive.google.com/open?id=1AbCdEfGhIjKlMn")!, /^https:\/\/drive\.google\.com\/thumbnail\?id=1AbCdEfGhIjKlMn&/);
});

test("needs a valid roll, consent and approval; the later row wins", () => {
  const base = { roll: "22CS01001", name: "Test", consent: "yes", approved: "yes", branch: "CSE", life_lesson: "first" };
  const out = build([
    base,
    { ...base, life_lesson: "second" },
    { ...base, roll: "bad" },
    { ...base, roll: "22CS01002", approved: "" },
  ], []);
  assert.equal(out.length, 1);
  assert.equal(out[0].answers.life_lesson, "second");
  assert.equal(out[0].branch, "Computer Science");
});
