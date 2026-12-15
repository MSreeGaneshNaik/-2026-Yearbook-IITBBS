// The yearbook's order: program (B.Tech, Dual Degree, M.Tech, M.Sc, Ph.D), then branch, then name.
import { BRANCH_ORDER, PROGRAM_ORDER, type Student } from "./schema";

const rank = (list: readonly string[], v: string) => { const i = list.indexOf(v); return i < 0 ? list.length : i; };
export const programRank = (p: string) => rank(PROGRAM_ORDER, p);
export const branchRank = (b: string) => rank(BRANCH_ORDER, b);

export function compareStudents(a: Student, b: Student): number {
  return programRank(a.program) - programRank(b.program)
    || branchRank(a.branch) - branchRank(b.branch) || a.branch.localeCompare(b.branch)
    || a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id);
}

export interface BranchGroup { branch: string; students: Student[] }
export interface ProgramGroup { program: string; branches: BranchGroup[] }

/** Groups an already sorted list into program > branch sections, keeping the order. */
export function groupByProgram(sorted: Student[]): ProgramGroup[] {
  const out: ProgramGroup[] = [];
  for (const s of sorted) {
    let p = out[out.length - 1];
    if (!p || p.program !== s.program) out.push(p = { program: s.program, branches: [] });
    let b = p.branches[p.branches.length - 1];
    if (!b || b.branch !== s.branch) p.branches.push(b = { branch: s.branch, students: [] });
    b.students.push(s);
  }
  return out;
}
