// The yearbook's data model. Everything a design needs to render a student lives here; nothing here touches the DOM.
// The only data source is the printed yearbook (public/data/students.json). There is no form and no live sheet.

export type AnswerKey =
  | "precious_memory" | "life_lesson" | "will_miss" | "best_about_batch"
  | "funny_moment" | "partners_in_crime" | "confession" | "personality_change";

export type Net = "instagram" | "linkedin" | "github" | "x" | "facebook" | "phone" | "email";

export interface Student {
  /** Stable slug for routes, e.g. "m-sree-ganesh". */
  id: string;
  /** Page in the printed book. */
  page?: number;
  name: string;
  nickname: string;
  /** "B.Tech" or "Dual Degree" (PROGRAMS). */
  program: string;
  /** Canonical branch, used for grouping and ordering. */
  branch: string;
  /** Branch as printed in the book. */
  dept?: string;
  /** Relative asset path of the portrait, or null. */
  photo: string | null;
  /** Roll number, e.g. "22CS01065". Not printed in the book; added from the student's own details. */
  roll?: string;
  /** Day and month, e.g. "12 December". */
  birthday?: string;
  /** Relative asset path of the passport photo. */
  passport?: string;
  /** "Find me online". Phone and personal Gmail show by Boss's choice (Dec 17); only in links, never in answer text. */
  links?: Partial<Record<Net, string>>;
  /** Moments photos, in order: two group photos and one to remember forever. */
  gallery?: string[];
  /** The portrait's name would cover the face at the bottom, so it sits at the top. */
  capTop?: boolean;
  /** Only the questions in VISIBLE_ANSWERS. */
  answers: Partial<Record<AnswerKey, string>>;
}

/** Card titles on a profile. */
export const SHORT: Record<AnswerKey, string> = {
  confession: "Confession",
  precious_memory: "Most precious memory",
  will_miss: "What I will miss",
  personality_change: "What changed in me",
  life_lesson: "One life lesson",
  best_about_batch: "Best thing about our batch",
  funny_moment: "Funniest moment",
  partners_in_crime: "Partners in crime",
};

/** Questions shown anywhere on the site, in the order a profile lists them (Boss's form order first). */
export const VISIBLE_ANSWERS: readonly AnswerKey[] = [
  "confession", "precious_memory", "will_miss", "personality_change", "life_lesson",
  "best_about_batch", "funny_moment", "partners_in_crime",
];

/** The programs in the yearbook, in the order a chapter lists them. M.Tech, M.Sc and Ph.D are not in it. */
export const PROGRAMS: readonly string[] = ["B.Tech", "Dual Degree"];

/** Branches, in the order the directory lists them. */
export const BRANCH_ORDER: readonly string[] = [
  "Computer Science", "Electronics and Communication", "Electrical", "Electrical and Computer Sciences",
  "Mechanical", "Civil and Infrastructure", "Metallurgy and Materials", "Other",
];

/** Maps a printed branch name to a canonical branch. */
export function canonicalBranch(d: string): string {
  const u = d.toUpperCase();
  if (/ELECTRICAL\W+(AND\W+)?COMPUTER/.test(u)) return "Electrical and Computer Sciences";
  if (/ELECTRONIC|\bECE\b|COMMUNICATION/.test(u)) return "Electronics and Communication";
  if (/COMPUTER|\bCSE?\b/.test(u)) return "Computer Science";
  if (/ELECTRICAL|\bEE\b/.test(u)) return "Electrical";
  if (/MECHANICAL|\bME\b/.test(u)) return "Mechanical";
  if (/CIVIL|INFRA|\bCE\b/.test(u)) return "Civil and Infrastructure";
  if (/METALL|MATERIAL|\bMM\b/.test(u)) return "Metallurgy and Materials";
  return "Other";
}

/** The program as PROGRAMS spells it, or null for a program the yearbook leaves out (M.Tech, M.Sc, Ph.D, ...). */
export function programOf(p: unknown): string | null {
  const key = (v: unknown) => String(v ?? "").toUpperCase().replace(/[^A-Z]/g, "");
  return PROGRAMS.find((q) => key(q) === key(p)) ?? null;
}
