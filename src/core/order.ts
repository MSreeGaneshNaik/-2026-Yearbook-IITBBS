// The yearbook's order: branch (BRANCH_ORDER), then program (PROGRAMS: B.Tech before Dual Degree), then name.
import { BRANCH_ORDER, PROGRAMS, type Student } from "./schema";

export const branchRank = (b: string) => { const i = BRANCH_ORDER.indexOf(b); return i < 0 ? BRANCH_ORDER.length : i; };

export function compareStudents(a: Student, b: Student): number {
  return branchRank(a.branch) - branchRank(b.branch) || a.branch.localeCompare(b.branch)
    || PROGRAMS.indexOf(a.program) - PROGRAMS.indexOf(b.program)
    || a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id);
}

export interface BranchGroup { branch: string; students: Student[] }

/** Groups an already sorted list into branch sections, keeping the order. */
export function groupByBranch(sorted: Student[]): BranchGroup[] {
  const out: BranchGroup[] = [];
  for (const s of sorted) {
    let b = out[out.length - 1];
    if (!b || b.branch !== s.branch) out.push(b = { branch: s.branch, students: [] });
    b.students.push(s);
  }
  return out;
}
