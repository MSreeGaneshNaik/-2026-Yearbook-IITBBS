// Reads the bundled printed-book snapshot (public/data/students.json) into clean Student records.
import { clean } from "./sanitize";
import { canonicalBranch, isBTech, PROGRAM, VISIBLE_ANSWERS, type Student } from "./schema";

const ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
const PHOTO = /^faces\/[a-z0-9-]{1,40}\.(?:webp|jpg|png)$/;

/**
 * Keeps only well-formed B.Tech records. Every other program is dropped here, so a stray record in the
 * file can never reach a page, the directory or search. Text is bounded and stripped of control characters;
 * ids and photo paths must match a strict pattern, so a bad record can't inject a route or an outside url.
 */
export function fromSnapshot(raw: unknown): Student[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Student[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    if (!r || typeof r !== "object" || !isBTech(r.program)) continue;
    const id = String(r.id ?? "");
    const name = clean(r.name, 80);
    if (!ID.test(id) || !name || seen.has(id)) continue;
    seen.add(id);
    const a = (r.answers && typeof r.answers === "object" ? r.answers : {}) as Record<string, unknown>;
    const dept = clean(r.dept ?? r.branch, 80);
    const photo = typeof r.photo === "string" && PHOTO.test(r.photo) ? r.photo : null;
    out.push({
      id, name, nickname: clean(r.nickname, 60), program: PROGRAM,
      branch: canonicalBranch(clean(r.branch, 80) || dept), dept: dept || undefined,
      page: Number.isInteger(r.page) ? (r.page as number) : undefined, photo,
      answers: Object.fromEntries(VISIBLE_ANSWERS.map((k) => [k, clean(a[k], 1200)]).filter(([, v]) => v)),
    });
  }
  return out;
}
