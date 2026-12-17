// The yearbook's data core. A design imports from here and nowhere else in src/core.
// See docs/BACKEND.md for the data flow, the rules each function enforces, and how to plug in a new UI.
export * from "./schema";
export { clean } from "./sanitize";
export { fromSnapshot } from "./snapshot";
export { compareStudents, groupByBranch, branchRank, type BranchGroup } from "./order";
export { createIndex, normText, type SearchIndex, type Hit } from "./search";
export { buildYearbook, loadYearbook, type Snapshot } from "./store";
export { profileFromHash, MOVED } from "./link";
