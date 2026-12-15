// Combines the printed book (bundled snapshot) with live entries from the sheet.
import { normRoll } from "./sanitize";
import { VISIBLE_ANSWERS, type Student } from "./schema";

/**
 * A live entry updates a printed page only when the printed record carries the same roll number.
 * Printed pages come from the scanned book and have no roll until the yearbook team adds one to students.json,
 * so a name match alone is never trusted: anyone with an institute account could type a classmate's name and
 * take over their page. Until then a live entry is its own page. Printed data is never mutated, so a row hidden
 * in the sheet disappears again on the next refresh.
 */
export function mergeStudents(printed: Student[], live: Student[]): Student[] {
  const next = printed.map((s) => ({ ...s }));
  const byRoll = new Map(next.filter((s) => s.roll).map((s) => [s.roll!, s]));
  const ids = new Set(next.map((s) => s.id));
  for (const l of live) {
    const p = l.roll ? byRoll.get(l.roll) : undefined;
    if (p) {
      Object.assign(p, {
        answers: { ...p.answers, ...l.answers }, nickname: l.nickname || p.nickname,
        photos: l.photos.length ? l.photos : p.photos, photo: l.photo || p.photo,
        socials: { ...p.socials, ...l.socials }, testimonials: l.testimonials, updated: true,
      });
    } else if (!ids.has(l.id)) { next.push(l); ids.add(l.id); }
  }
  return next;
}

/** Normalises the bundled students.json (older snapshots lack photos/socials/testimonials). */
export function fromSnapshot(raw: unknown): Student[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((s): s is Student => !!s && typeof s === "object" && typeof (s as Student).id === "string" && typeof (s as Student).name === "string")
    .map((s) => ({
      ...s, roll: normRoll(s.roll) || undefined, nickname: s.nickname ?? "", answers: Object.fromEntries(VISIBLE_ANSWERS.filter((k) => s.answers?.[k]).map((k) => [k, s.answers[k]])), socials: s.socials ?? {},
      photos: s.photos ?? (s.photo ? [{ slot: "profile", url: s.photo }] : []), photo: s.photo ?? null,
      testimonials: s.testimonials ?? [], source: "print",
    }));
}
