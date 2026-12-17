// Reads the bundled printed-book snapshot (public/data/students.json) into clean Student records.
import { clean } from "./sanitize";
import { canonicalBranch, programOf, VISIBLE_ANSWERS, type Net, type Student } from "./schema";

const ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
const PHOTO = /^faces\/[a-z0-9-]{1,40}\.(?:webp|jpg|png)$/;
const ROLL = /^\d{2}[A-Z]{2}\d{5}$/;
/** Profile urls on each network's own host, a plain phone number and a plain Gmail address: anything else is dropped. */
const NET: Record<Net, RegExp> = {
  instagram: /^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]{1,30}\/?$/,
  linkedin: /^https:\/\/(www\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]{1,100}\/?$/,
  github: /^https:\/\/github\.com\/[A-Za-z0-9-]{1,39}$/,
  x: /^https:\/\/(x|twitter)\.com\/[A-Za-z0-9_]{1,15}$/,
  facebook: /^https:\/\/(www\.)?facebook\.com\/[A-Za-z0-9.]{1,80}\/?$/,
  phone: /^\+?[0-9]{10,13}$/,
  email: /^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?@gmail\.com$/,
};
/** The value if it is a string matching `re`, else nothing: a malformed or outside url never reaches a page. */
const strict = (v: unknown, re: RegExp) => (typeof v === "string" && re.test(v) ? v : undefined);

/**
 * Keeps only well-formed B.Tech and Dual Degree records. Every other program is dropped here, so a stray record in the
 * file can never reach a page, the directory or search. Text is bounded and stripped of control characters;
 * ids and photo paths must match a strict pattern, so a bad record can't inject a route or an outside url.
 */
export function fromSnapshot(raw: unknown): Student[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Student[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    const program = r && typeof r === "object" ? programOf(r.program) : null;
    if (!program) continue;
    const id = String(r.id ?? "");
    const name = clean(r.name, 80);
    if (!ID.test(id) || !name || seen.has(id)) continue;
    seen.add(id);
    const a = (r.answers && typeof r.answers === "object" ? r.answers : {}) as Record<string, unknown>;
    const dept = clean(r.dept ?? r.branch, 80);
    const photo = typeof r.photo === "string" && PHOTO.test(r.photo) ? r.photo : null;
    out.push({
      id, name, nickname: clean(r.nickname, 60), program,
      branch: canonicalBranch(clean(r.branch, 80) || dept), dept: dept || undefined,
      page: Number.isInteger(r.page) ? (r.page as number) : undefined, photo,
      roll: strict(r.roll, ROLL), birthday: clean(r.birthday, 24) || undefined, passport: strict(r.passport, PHOTO),
      links: Object.fromEntries((Object.keys(NET) as Net[]).flatMap((k) => { const u = strict((r.links as Record<string, unknown> | undefined)?.[k], NET[k]); return u ? [[k, u]] : []; })),
      gallery: Array.isArray(r.gallery) ? r.gallery.slice(0, 3).map((g) => strict(g, PHOTO) ?? "") : undefined,
      capTop: r.capTop === true || undefined,
      answers: Object.fromEntries(VISIBLE_ANSWERS.map((k) => [k, clean(a[k], 1200)]).filter(([, v]) => v)),
    });
  }
  return out;
}
