// Text from the snapshot is turned into plain, bounded text. The UI must still render it with textContent, never innerHTML.

const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B\u200C\u200E\u200F\u2028-\u202E\u2060-\u2069\uFEFF]/g;

/** Plain text: no control, zero-width or bidi-override characters, collapsed spaces, at most `max` code points. */
export function clean(v: unknown, max: number): string {
  const s = String(v ?? "").normalize("NFC").replace(CONTROL, "").replace(/\s+/g, " ").trim();
  const cps = Array.from(s); // cap by code points so an emoji is never cut in half
  return cps.length > max ? cps.slice(0, max).join("") : s;
}
