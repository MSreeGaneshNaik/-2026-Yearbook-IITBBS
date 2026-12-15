// One object a design talks to: the sorted list, lookups, branch groups and search, all from the bundled book data.
import { compareStudents, groupByBranch, type BranchGroup } from "./order";
import { createIndex, type SearchIndex } from "./search";
import { fromSnapshot } from "./snapshot";
import type { Student } from "./schema";

export interface Snapshot {
  students: Student[];
  groups: BranchGroup[];
  search: SearchIndex;
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Builds the snapshot from raw students.json content. Pure: handy for tests and for a design that inlines the data. */
export function buildYearbook(raw: unknown): Snapshot {
  const students = fromSnapshot(raw).sort(compareStudents);
  return { students, groups: groupByBranch(students), search: createIndex(students) };
}

/** Loads the bundled snapshot from the site's own origin. */
export async function loadYearbook(snapshotUrl: string, f: Fetch = (u, i) => fetch(u, i)) {
  const r = await f(snapshotUrl, { credentials: "same-origin" });
  if (!r.ok) throw new Error(`snapshot ${r.status}`);
  const snap = buildYearbook(await r.json());
  const byId = new Map(snap.students.map((s) => [s.id, s]));
  return { ...snap, byId: (id: string) => byId.get(id) };
}
export type Yearbook = Awaited<ReturnType<typeof loadYearbook>>;
