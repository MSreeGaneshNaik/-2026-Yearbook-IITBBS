// Profile links: LIVE#<student id>. Shared links pass through chat apps, mail clients and people retyping them,
// so the hash is read forgivingly and never throws (a stray "%" once stopped the whole page from loading).

/** Merged duplicate profiles: an old share link still lands on the profile that was kept. */
export const MOVED: Readonly<Record<string, string>> = { "tanisha-talari-47": "tanisha-talari" };

/** The student id a location hash points at, or null. Ignores case, spaces, stray percent signs and the
 *  punctuation a chat app glues onto the end of a link ("#mohith-prakash." / "#Mohith Prakash"). */
export function profileFromHash(hash: string, has: (id: string) => boolean): string | null {
  let h = hash.replace(/^#/, "");
  try { h = decodeURIComponent(h); } catch { /* a malformed escape: read it as typed */ }
  const id = h.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (!id) return null;
  const to = MOVED[id] ?? id;
  return has(to) ? to : null;
}
