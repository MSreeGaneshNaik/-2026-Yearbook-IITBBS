/**
 * The only file Boss edits after launch. Paste the Google links here and push.
 * Leave a value empty ("") to switch that feature off.
 */
export const CONFIG = {
  /** "Publish to web" CSV link of the Public_Students tab (File > Share > Publish to web > CSV). */
  studentsCsv: "",
  /** "Publish to web" CSV link of the Public_Testimonials tab. */
  testimonialsCsv: "",
  /** The Google Form students fill in (the normal viewform link). */
  formUrl: "",
  /** How often the open page re-reads the sheet, in ms. Google refreshes published CSVs about every 5 minutes. */
  refreshMs: 120_000,
};
