// The yearbook's data core. A design imports from here and nowhere else in src/core.
// See docs/BACKEND.md for the data flow, the rules each function enforces, and how to plug in a new UI.
export * from "./schema";
export { clean, normRoll, drivePhoto, socialUrl, safeFormUrl, isHidden, isYes } from "./sanitize";
export { parseCsv, CsvError, CSV_LIMITS } from "./csv";
export { buildLive, studentFromRow, PrivateColumnError, LIMITS } from "./ingest";
export { mergeStudents, fromSnapshot } from "./merge";
export { compareStudents, groupByProgram, programRank, branchRank, type ProgramGroup, type BranchGroup } from "./order";
export { createIndex, normText, type SearchIndex, type Hit } from "./search";
export { createTheme, browserTheme, readTheme, THEME_KEY, type Theme, type ThemeStore } from "./theme";
export { createYearbook, checkCsvUrl, type Yearbook, type YearbookConfig, type Snapshot } from "./store";
