// Search over names, nicknames, branch, roll number and every visible answer. Pure: no DOM.
// A few hundred entries score in well under a millisecond, so it runs on every keystroke.
import { VISIBLE_ANSWERS, type Student } from "./schema";

export const normText = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

interface Row { s: Student; name: string; nick: string; meta: string; answers: string[] }
export interface Hit { student: Student; score: number }

export interface SearchIndex { find(query: string, limit?: number): Hit[] }

const MAX_QUERY = 120, MAX_TERMS = 8;

export function createIndex(list: Student[]): SearchIndex {
  const rows: Row[] = list.map((s) => ({
    s, name: normText(s.name), nick: normText(s.nickname || ""),
    meta: normText(`${s.branch} ${s.program} ${s.dept ?? ""} ${s.roll ?? ""}`),
    answers: VISIBLE_ANSWERS.flatMap((k) => (s.answers[k] ? [normText(s.answers[k]!)] : [])),
  }));
  const score = (r: Row, terms: string[]): Hit | null => {
    let total = 0;
    for (const t of terms) {
      let best = 0;
      if (r.name.startsWith(t)) best = 100; else if (r.name.includes(" " + t)) best = 80; else if (r.name.includes(t)) best = 50;
      if (r.nick.startsWith(t)) best = Math.max(best, 90); else if (r.nick.includes(t)) best = Math.max(best, 45);
      if (r.meta.includes(t)) best = Math.max(best, 30);
      if (best < 30 && r.answers.some((n) => n.includes(t))) best = Math.max(best, 12);
      if (!best) return null;
      total += best;
    }
    return { student: r.s, score: total };
  };
  const find = (q: string, limit = 200) => {
    const terms = normText(q.slice(0, MAX_QUERY)).split(" ").filter(Boolean).slice(0, MAX_TERMS);
    if (!terms.length) return [];
    const out: Hit[] = [];
    for (const r of rows) { const h = score(r, terms); if (h) out.push(h); }
    return out.sort((a, b) => b.score - a.score || a.student.name.localeCompare(b.student.name)).slice(0, limit);
  };
  return { find };
}
