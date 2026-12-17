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

/**
 * Loads the bundled snapshot from the site's own origin. GitHub Pages lets browsers reuse a file for 10 minutes, so a
 * just-deployed profile change stayed hidden; "no-cache" asks the server every load (a cheap 304 when nothing changed).
 */
export async function loadYearbook(snapshotUrl: string, f: Fetch = (u, i) => fetch(u, i)) {
  const r = await f(snapshotUrl, { credentials: "same-origin", cache: "no-cache" });
  if (!r.ok) throw new Error(`snapshot ${r.status}`);
  return buildYearbook(await r.json());
}

