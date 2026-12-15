// One object a design talks to: the sorted list, lookups, groups, search, and live refresh from the sheet.
import { CsvError, parseCsv } from "./csv";
import { buildLive } from "./ingest";
import { fromSnapshot, mergeStudents } from "./merge";
import { compareStudents, groupByProgram, type ProgramGroup } from "./order";
import { createIndex, type SearchIndex } from "./search";
import type { Student } from "./schema";

export interface YearbookConfig {
  /** Bundled printed-book snapshot, relative to the site. */
  snapshotUrl: string;
  /** "Publish to web" CSV of Public_Students; "" turns live entries off. */
  studentsCsv: string;
  /** "Publish to web" CSV of Public_Testimonials; "" turns testimonials off. */
  testimonialsCsv: string;
  /** How often to re-read the sheet while the page is visible, in ms (minimum 60 s). */
  refreshMs: number;
}

export interface Snapshot {
  students: Student[];
  groups: ProgramGroup[];
  search: SearchIndex;
  /** Where the live part came from: "sheet", "none" (no CSV set) or "error" (kept the last good copy). */
  live: "sheet" | "none" | "error";
  updatedAt: number;
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const CSV_HOST = /^(?:docs\.google\.com|[a-z0-9-]+\.googleusercontent\.com)$/;
/** Only Google's published-CSV hosts over https; a typo'd or hostile link in config can't point the page anywhere else. */
export function checkCsvUrl(url: string): URL {
  const u = new URL(url);
  if (u.protocol !== "https:" || !CSV_HOST.test(u.hostname) || u.username || u.password) throw new CsvError("csv host not allowed");
  return u;
}

async function getCsv(f: Fetch, url: string) {
  const u = checkCsvUrl(url);
  u.searchParams.set("cb", String(Date.now())); // Google caches published CSVs; this asks for the newest copy
  const r = await f(u.toString(), { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", redirect: "follow" });
  if (!r.ok) throw new CsvError(`csv ${r.status}`);
  const type = r.headers.get("content-type") ?? "";
  if (type && !/text\/(csv|plain)/i.test(type)) throw new CsvError(`csv content-type ${type}`); // e.g. a sign-in HTML page
  return parseCsv(await r.text());
}

export function createYearbook(cfg: YearbookConfig, deps: { fetch?: Fetch; now?: () => number } = {}) {
  const f = deps.fetch ?? ((u, i) => fetch(u, i));
  const now = deps.now ?? Date.now;
  let printed: Student[] = [];
  let live: Student[] = [];
  let state: Snapshot = make([], "none");
  let byId = new Map<string, Student>();
  const subs = new Set<(s: Snapshot) => void>();

  function make(list: Student[], src: Snapshot["live"]): Snapshot {
    const students = [...list].sort(compareStudents);
    return { students, groups: groupByProgram(students), search: createIndex(students), live: src, updatedAt: now() };
  }
  function publish(src: Snapshot["live"]) {
    state = make(mergeStudents(printed, live), src);
    byId = new Map(state.students.map((s) => [s.id, s]));
    for (const fn of subs) fn(state);
  }

  let inflight: Promise<Snapshot> | null = null;
  /** Re-reads the sheet. Overlapping calls share one request. */
  function refresh(): Promise<Snapshot> { return (inflight ??= pull().finally(() => { inflight = null; })); }
  async function pull(): Promise<Snapshot> {
    if (!cfg.studentsCsv) { publish("none"); return state; }
    try {
      const [s, t] = await Promise.all([
        getCsv(f, cfg.studentsCsv),
        cfg.testimonialsCsv ? getCsv(f, cfg.testimonialsCsv).catch(() => []) : Promise.resolve([]),
      ]);
      live = buildLive(s, t);
      publish("sheet");
    } catch (e) {
      console.warn("[yearbook] live entries unavailable, showing the last good copy:", (e as Error).message);
      publish("error");
    }
    return state;
  }

  async function load(): Promise<Snapshot> {
    const r = await f(cfg.snapshotUrl, { credentials: "same-origin" });
    if (!r.ok) throw new Error(`snapshot ${r.status}`);
    printed = fromSnapshot(await r.json());
    publish("none");
    if (cfg.studentsCsv) void refresh();
    return state;
  }

  let timer: ReturnType<typeof setInterval> | undefined;
  return {
    load,
    refresh,
    get: () => state,
    byId: (id: string) => byId.get(id),
    subscribe(fn: (s: Snapshot) => void) { subs.add(fn); return () => { subs.delete(fn); }; },
    /** Re-reads the sheet every refreshMs while `visible()` is true. Returns a stop function. */
    autoRefresh(visible: () => boolean = () => true) {
      if (!cfg.studentsCsv || timer) return () => {};
      timer = setInterval(() => { if (visible()) void refresh(); }, Math.max(60_000, cfg.refreshMs));
      return () => { clearInterval(timer); timer = undefined; };
    },
  };
}
export type Yearbook = ReturnType<typeof createYearbook>;
