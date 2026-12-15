// The yearbook's data model. Everything a design needs to render a student lives here; nothing here touches the DOM.
// The only data source is the printed yearbook (public/data/students.json). There is no form and no live sheet.

export type AnswerKey =
  | "precious_memory" | "life_lesson" | "will_miss" | "best_about_batch"
  | "funny_moment" | "partners_in_crime" | "confession";

export interface Student {
  /** Stable slug for routes, e.g. "m-sree-ganesh". */
  id: string;
  /** Page in the printed book. */
  page?: number;
  name: string;
  nickname: string;
  /** Always "B.Tech": the yearbook covers B.Tech students only. */
  program: string;
  /** Canonical branch, used for grouping and ordering. */
  branch: string;
  /** Branch as printed in the book. */
  dept?: string;
  /** Relative asset path of the portrait, or null. */
  photo: string | null;
  /** Only the questions in VISIBLE_ANSWERS. */
  answers: Partial<Record<AnswerKey, string>>;
}

export const QUESTIONS: Record<AnswerKey, string> = {
  precious_memory: "Most precious memory of college life",
  life_lesson: "One of the life lessons you learned in the Institute",
  will_miss: "What will you miss the most about your college life?",
  best_about_batch: "What's the best thing about your batch?",
  funny_moment: "Any funny or weird moments you experienced in college life?",
  partners_in_crime: "Comrade section of shelf, chapter: partners in crime",
  confession: "Any confession",
};

export const SHORT: Record<AnswerKey, string> = {
  precious_memory: "Precious memory",
  life_lesson: "Life lesson",
  will_miss: "Will miss",
  best_about_batch: "Best about the batch",
  funny_moment: "Funniest moment",
  partners_in_crime: "Partners in crime",
  confession: "Confession",
};

/** Questions shown anywhere on the site, in display order. ("How I changed" was removed, Dec 2026.) */
export const VISIBLE_ANSWERS: readonly AnswerKey[] = [
  "life_lesson", "precious_memory", "will_miss", "best_about_batch", "funny_moment", "confession", "partners_in_crime",
];

/** The one program in the yearbook. */
export const PROGRAM = "B.Tech";

/** B.Tech branches, in the order the directory lists them. */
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

/** True only for B.Tech. Dual Degree, M.Tech, M.Sc and Ph.D are not in the yearbook. */
export function isBTech(p: unknown): boolean {
  return String(p ?? "").toUpperCase().replace(/[^A-Z]/g, "") === "BTECH";
}
