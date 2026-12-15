// The yearbook's data model. Everything a design needs to render a student lives here; nothing here touches the DOM.

export type AnswerKey =
  | "precious_memory" | "life_lesson" | "will_miss" | "best_about_batch"
  | "funny_moment" | "personality_change" | "partners_in_crime" | "confession";

export type PhotoSlot = "profile" | "group" | "favorite" | "extra";
export type SocialKey = "instagram" | "snapchat" | "x" | "linkedin" | "github";

export interface Photo { slot: PhotoSlot; url: string }
export interface Testimonial { from: string; text: string }

export interface Student {
  /** Stable id for routes: "r-22cs01013" for live entries, a slug for printed pages. */
  id: string;
  /** Upper-case roll number for live entries; printed pages have none. */
  roll?: string;
  page?: number;
  name: string;
  nickname: string;
  program: string;
  /** Canonical branch, used for grouping and ordering. */
  branch: string;
  /** Branch as the student wrote it. */
  dept?: string;
  /** Profile photo url (relative asset path or https); same as photos[0] when present. */
  photo: string | null;
  /** Up to four photos, in slot order: profile, group, favorite, extra. */
  photos: Photo[];
  /** Full https profile links, built only from validated handles. */
  socials: Partial<Record<SocialKey, string>>;
  /** Only the questions in VISIBLE_ANSWERS; hidden questions are dropped at ingest. */
  answers: Partial<Record<AnswerKey, string>>;
  testimonials: Testimonial[];
  source: "print" | "live";
  /** True when a live entry updated a printed page. */
  updated?: boolean;
}

export const QUESTIONS: Record<AnswerKey, string> = {
  precious_memory: "Most precious memory of college life",
  life_lesson: "One of the life lessons you learned in the Institute",
  will_miss: "What will you miss the most about your college life?",
  best_about_batch: "What's the best thing about your batch?",
  funny_moment: "Any funny or weird moments you experienced in college life?",
  personality_change: "What personality change did you observe in yourself before and after college?",
  partners_in_crime: "Comrade section of shelf, chapter: partners in crime",
  confession: "Any confession",
};

export const SHORT: Record<AnswerKey, string> = {
  precious_memory: "Precious memory",
  life_lesson: "Life lesson",
  will_miss: "Will miss",
  best_about_batch: "Best about the batch",
  funny_moment: "Funniest moment",
  personality_change: "How I changed",
  partners_in_crime: "Partners in crime",
  confession: "Confession",
};

/** Questions shown anywhere on the site, in display order. Boss removed "How I changed" (Dec 2026). */
export const VISIBLE_ANSWERS: readonly AnswerKey[] = [
  "life_lesson", "precious_memory", "will_miss", "best_about_batch", "funny_moment", "confession", "partners_in_crime",
];

export const PHOTO_SLOTS: readonly PhotoSlot[] = ["profile", "group", "favorite", "extra"];
export const SOCIALS: readonly SocialKey[] = ["instagram", "snapchat", "x", "linkedin", "github"];

export const PROGRAM_ORDER: readonly string[] = ["B.Tech", "Dual Degree", "M.Tech", "M.Sc", "Ph.D"];

/** Canonical branches, in the order the directory lists them. */
export const BRANCH_ORDER: readonly string[] = [
  "Computer Science", "Electronics and Communication", "Electrical", "Electrical and Computer Sciences",
  "Mechanical", "Civil and Infrastructure", "Metallurgy and Materials", "Robotics and AI",
  "Earth and Ocean Sciences", "Physics", "Mathematics", "Chemistry", "Other",
];

/** Maps whatever a student typed (or OCR read) to a canonical branch. */
export function canonicalBranch(d: string): string {
  const u = d.toUpperCase();
  if (/ROBOTIC/.test(u)) return "Robotics and AI";
  if (/ELECTRICAL\W+(AND\W+)?COMPUTER/.test(u)) return "Electrical and Computer Sciences";
  if (/ELECTRONIC|\bECE\b|COMMUNICATION/.test(u)) return "Electronics and Communication";
  if (/COMPUTER|\bCSE?\b/.test(u)) return "Computer Science";
  if (/ELECTRICAL|\bEE\b/.test(u)) return "Electrical";
  if (/MECHANICAL|THERMAL|\bME\b/.test(u)) return "Mechanical";
  if (/CIVIL|INFRA|STRUCTURE|GEOTECH|ENVIRONMENT|\bCE\b/.test(u)) return "Civil and Infrastructure";
  if (/METALL|MINERAL|MATERIAL|\bMM\b/.test(u)) return "Metallurgy and Materials";
  if (/PHYSICS/.test(u)) return "Physics";
  if (/MATHEMATIC/.test(u)) return "Mathematics";
  if (/CHEMI/.test(u)) return "Chemistry";
  if (/GEOLOGY|EARTH|OCEAN|ATMOSPHER/.test(u)) return "Earth and Ocean Sciences";
  return "Other";
}

/** Maps a typed program to one of PROGRAM_ORDER. */
export function canonicalProgram(p: string): string {
  const u = p.toUpperCase().replace(/[^A-Z]/g, "");
  if (/DUAL|IDD/.test(u)) return "Dual Degree";
  if (/MTECH/.test(u)) return "M.Tech";
  if (/MSC/.test(u)) return "M.Sc";
  if (/PHD/.test(u)) return "Ph.D";
  return "B.Tech";
}
