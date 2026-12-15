// Turns rows of the published Public_Students and Public_Testimonials tabs into Student records.
// The sheet already drops rows without consent, rows Boss marked "No" and rows whose sign-in email
// doesn't match the roll; these checks run again here so a mis-published tab can't leak them.
import { clean, drivePhoto, isHidden, isYes, normRoll, socialUrl } from "./sanitize";
import {
  canonicalBranch, canonicalProgram, SOCIALS, VISIBLE_ANSWERS,
  type AnswerKey, type Photo, type PhotoSlot, type Student,
} from "./schema";

/** Sheet column -> photo slot. "photo" is the required profile picture. */
const PHOTO_COLS: [string, PhotoSlot][] = [["photo", "profile"], ["group_photo", "group"], ["favorite_photo", "favorite"], ["optional_photo", "extra"]];
/** Columns that must never be public. If any shows up, the tab was published wrong and is ignored entirely. */
export const PRIVATE_COLS = ["email", "email address", "gmail", "phone", "contact", "contact number", "personal gmail"];

export const LIMITS = { name: 40, nickname: 24, answer: 600, partners: 300, testimonial: 500, from: 40, testimonialsPer: 40 };

export class PrivateColumnError extends Error {}

function assertPublic(rows: Record<string, string>[]) {
  const cols = rows.length ? Object.keys(rows[0]).map((k) => k.toLowerCase()) : [];
  const bad = cols.filter((c) => PRIVATE_COLS.includes(c) || /e-?mail|phone|mobile/.test(c));
  if (bad.length) throw new PrivateColumnError(`private columns in a public tab: ${bad.join(", ")}`);
}

export function studentFromRow(s: Record<string, string>): Student | null {
  const roll = normRoll(s.roll);
  if (!roll) return null; // roll lock, part 1: a well-formed roll (part 2, email = roll, runs in the sheet)
  if ("consent" in s && !isYes(s.consent) && !/^i'?m okay|^i am okay/i.test(s.consent)) return null;
  if ("approved" in s && isHidden(s.approved)) return null; // moderation: "No" hides
  const name = clean(s.name, LIMITS.name);
  if (!name) return null;

  const answers: Student["answers"] = {};
  for (const k of VISIBLE_ANSWERS) {
    const v = clean(s[k], k === "partners_in_crime" ? LIMITS.partners : LIMITS.answer);
    if (v) answers[k as AnswerKey] = v;
  }
  const photos: Photo[] = [];
  for (const [col, slot] of PHOTO_COLS) { const url = drivePhoto(s[col]); if (url) photos.push({ slot, url }); }
  const socials: Student["socials"] = {};
  for (const k of SOCIALS) { const u = socialUrl(k, s[k]); if (u) socials[k] = u; }

  const typed = clean(/^other/i.test(s.branch ?? "") && s.branch_other ? s.branch_other : s.branch, 80);
  return {
    id: "r-" + roll.toLowerCase(), roll, name, nickname: clean(s.nickname, LIMITS.nickname),
    program: canonicalProgram(clean(s.program, 20)), branch: canonicalBranch(typed), dept: typed,
    photo: photos.find((p) => p.slot === "profile")?.url ?? null, photos, socials, answers,
    testimonials: [], source: "live",
  };
}

/**
 * Builds live students. Latest entry wins: the published tab lists responses in submission order
 * (FILTER keeps the response order), so a later row for the same roll replaces an earlier one.
 */
export function buildLive(rows: Record<string, string>[], tRows: Record<string, string>[] = []): Student[] {
  assertPublic(rows); assertPublic(tRows);
  const byRoll = new Map<string, Student>();
  for (const r of rows) {
    const s = studentFromRow(r);
    if (s) { byRoll.delete(s.roll!); byRoll.set(s.roll!, s); }
  }
  const seen = new Set<string>();
  for (const t of tRows) {
    const to = byRoll.get(normRoll(t.to_roll));
    const text = clean(t.text, LIMITS.testimonial), from = clean(t.from_name, LIMITS.from);
    if (!to || !text || !from || ("approved" in t && isHidden(t.approved))) continue;
    const key = `${to.roll}|${from.toLowerCase()}|${text.toLowerCase()}`; // drop exact duplicates (double submits)
    if (seen.has(key) || to.testimonials.length >= LIMITS.testimonialsPer) continue;
    seen.add(key); to.testimonials.push({ from, text });
  }
  return [...byRoll.values()];
}
