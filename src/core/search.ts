// Search over names, nicknames, program, branch and every visible answer. Pure: no DOM.
// A few hundred entries score in well under a millisecond, so it runs on every keystroke.
import { VISIBLE_ANSWERS, type AnswerKey, type Student } from "./schema";

export const normText = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

interface Row { s: Student; name: string; nick: string; meta: string; answers: [AnswerKey, string, string][] }
export interface Hit { student: Student; score: number; /** The answer that matched, when the match was in an answer. */ answer?: [AnswerKey, string] }

export interface SearchIndex {
  find(query: string, limit?: number): Hit[];
  /** Ids matching the query, or null for an empty query (meaning "everyone"). */
  ids(query: string): Set<string> | null;
}

const MAX_QUERY = 120, MAX_TERMS = 8;

export function createIndex(list: Student[]): SearchIndex {
  const rows: Row[] = list.map((s) => ({
    s, name: normText(s.name), nick: normText(s.nickname || ""),
    meta: normText(`${s.program} ${s.branch} ${s.dept ?? ""} ${s.roll ?? ""}`),
    answers: VISIBLE_ANSWERS.filter((k) => s.answers[k]).map((k) => [k, s.answers[k]!, normText(s.answers[k]!)]),
  }));
  const score = (r: Row, terms: string[]): Hit | null => {
    let total = 0; let answer: [AnswerKey, string] | undefined;
    for (const t of terms) {
      let best = 0;
      if (r.name.startsWith(t)) best = 100; else if (r.name.includes(" " + t)) best = 80; else if (r.name.includes(t)) best = 50;
      if (r.nick.startsWith(t)) best = Math.max(best, 90); else if (r.nick.includes(t)) best = Math.max(best, 45);
      if (r.meta.includes(t)) best = Math.max(best, 30);
      if (best < 30) for (const [k, raw, n] of r.answers) if (n.includes(t)) { best = Math.max(best, 12); answer ??= [k, raw]; break; }
      if (!best) return null;
      total += best;
    }
    return { student: r.s, score: total, answer };
  };
  const find = (q: string, limit = 200) => {
    const terms = normText(q.slice(0, MAX_QUERY)).split(" ").filter(Boolean).slice(0, MAX_TERMS);
    if (!terms.length) return [];
    const out: Hit[] = [];
    for (const r of rows) { const h = score(r, terms); if (h) out.push(h); }
    return out.sort((a, b) => b.score - a.score || a.student.name.localeCompare(b.student.name)).slice(0, limit);
  };
  return { find, ids: (q) => (normText(q) ? new Set(find(q, Infinity).map((h) => h.student.id)) : null) };
}
