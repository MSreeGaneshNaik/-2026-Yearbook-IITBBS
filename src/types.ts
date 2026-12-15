export type AnswerKey =
  | "precious_memory" | "life_lesson" | "will_miss" | "best_about_batch"
  | "funny_moment" | "personality_change" | "partners_in_crime" | "confession";

export interface Student {
  id: string;
  page?: number;
  name: string;
  nickname: string;
  program: string;
  dept?: string;
  branch: string;
  photo: string | null;
  pageImage?: string;
  thumb?: string;
  answers: Partial<Record<AnswerKey, string>>;
  testimonials?: { from: string; text: string }[];
  source: "print" | "live";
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

export const PROGRAM_ORDER = ["B.Tech", "Dual Degree", "M.Tech", "M.Sc", "Ph.D"];
