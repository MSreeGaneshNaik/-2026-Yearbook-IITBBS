// Live entries from the published Google Sheet. Everything here is untrusted input:
// it is length-capped, stripped of control characters and only ever rendered with textContent.
import { CONFIG } from "./config";
import type { AnswerKey, Student } from "./types";

const KEYS: AnswerKey[] = ["precious_memory", "life_lesson", "will_miss", "best_about_batch",
  "funny_moment", "personality_change", "confession"];
const ROLL = /^\d{2}[A-Z]{2}\d{5}$/;
const DRIVE_ID = /(?:[?&]id=|\/d\/)([\w-]{10,120})/;

/** RFC 4180 CSV: quotes, commas and newlines inside fields. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head = [], ...body] = rows;
  const keys = head.map((h) => h.trim());
  return body.filter((r) => r.some((v) => v.trim()))
    .map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

/** Plain text only: no control or bidi-override characters, collapsed whitespace, hard length cap. */
export function clean(v: unknown, max: number): string {
  return String(v ?? "")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F‎‏‪-‮⁦-⁩]/g, "")
    .replace(/\s+/g, " ").trim().slice(0, max);
}

/** Only Google Drive thumbnails by file id; anything else becomes "no photo". */
export function safePhoto(link: string): string | null {
  const m = DRIVE_ID.exec(link || "");
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w800` : null;
}

const yes = (v: string | undefined) => /^(yes|y|true|1|approved|ok)$/i.test((v ?? "").trim());

export function build(rows: Record<string, string>[], tRows: Record<string, string>[]): Student[] {
  const byRoll = new Map<string, Student>();
  for (const s of rows) {
    const roll = clean(s.roll, 12).toUpperCase().replace(/\s/g, "");
    if (!ROLL.test(roll)) continue;
    if ("consent" in s && !yes(s.consent) && !/^i'?m okay|^i am okay/i.test(s.consent)) continue;
    if ("approved" in s && !yes(s.approved)) continue; // moderation switch in the sheet
    const answers: Student["answers"] = {};
    for (const k of KEYS) { const v = clean(s[k], 600); if (v) answers[k] = v; }
    const partners = clean(s.partners_in_crime, 300);
    if (partners) answers.partners_in_crime = partners;
    const branchRaw = clean((s.branch || "").startsWith("Other") ? s.branch_other : s.branch, 80);
    byRoll.set(roll, { // the sheet lists rows in submission order, so a later row replaces an earlier one
      id: "r-" + roll.toLowerCase(), name: clean(s.name, 40), nickname: clean(s.nickname, 24),
      program: clean(s.program, 20) || "B.Tech", branch: canonicalBranch(branchRaw), dept: branchRaw,
      photo: safePhoto(s.photo), answers, testimonials: [], source: "live",
    });
  }
  for (const t of tRows) {
    const to = byRoll.get(clean(t.to_roll, 12).toUpperCase().replace(/\s/g, ""));
    const text = clean(t.text, 500);
    if (to && text && to.testimonials!.length < 40 && (!("approved" in t) || yes(t.approved)))
      to.testimonials!.push({ from: clean(t.from_name, 40), text });
  }
  return [...byRoll.values()].filter((s) => s.name);
}

export function canonicalBranch(d: string): string {
  const u = d.toUpperCase();
  if (/ROBOTIC/.test(u)) return "Robotics and AI";
  if (/ELECTRONIC|ECE|COMMUNICATION/.test(u)) return "Electronics and Communication";
  if (/COMPUTER|CSE/.test(u)) return "Computer Science";
  if (/ELECTRICAL/.test(u)) return "Electrical";
  if (/MECHANICAL|THERMAL/.test(u)) return "Mechanical";
  if (/CIVIL|INFRA|STRUCTURE|GEOTECH|ENVIRONMENT/.test(u)) return "Civil and Infrastructure";
  if (/METALL|MINERAL|MATERIAL/.test(u)) return "Metallurgy and Materials";
  if (/PHYSICS/.test(u)) return "Physics";
  if (/MATHEMATIC/.test(u)) return "Mathematics";
  if (/GEOLOGY|EARTH|OCEAN/.test(u)) return "Earth and Ocean Sciences";
  return "Other";
}

async function getCsv(url: string): Promise<Record<string, string>[]> {
  const u = new URL(url);
  if (u.protocol !== "https:" || !/(^|\.)google(usercontent)?\.com$/.test(u.hostname)) throw new Error("csv host");
  u.searchParams.set("cb", String(Date.now()));
  const r = await fetch(u, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
  if (!r.ok) throw new Error(`CSV ${r.status}`);
  const text = await r.text();
  if (text.length > 5_000_000) throw new Error("csv too large");
  return parseCsv(text);
}

export async function loadLive(): Promise<Student[]> {
  if (!CONFIG.studentsCsv) return [];
  const [s, t] = await Promise.all([
    getCsv(CONFIG.studentsCsv),
    CONFIG.testimonialsCsv ? getCsv(CONFIG.testimonialsCsv).catch(() => []) : Promise.resolve([]),
  ]);
  return build(s, t);
}
