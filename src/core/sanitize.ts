// Everything from the public sheet is untrusted. These functions turn it into plain, bounded text and
// into urls on a short allow-list of hosts. The UI must still render text with textContent, never innerHTML.
import type { SocialKey } from "./schema";

const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B\u200C\u200E\u200F\u2028-\u202E\u2060-\u2069\uFEFF]/g;

/** Plain text: no control, zero-width or bidi-override characters, collapsed spaces, at most `max` code points. */
export function clean(v: unknown, max: number): string {
  const s = String(v ?? "").normalize("NFC").replace(CONTROL, "").replace(/\s+/g, " ").trim();
  const cps = Array.from(s); // cap by code points so an emoji is never cut in half
  return cps.length > max ? cps.slice(0, max).join("") : s;
}

const ROLL = /^\d{2}[A-Z]{2}\d{5}$/;
/** "22cs 01013" -> "22CS01013", or "" when it isn't a valid roll number. */
export function normRoll(v: unknown): string {
  const r = String(v ?? "").toUpperCase().replace(/\s+/g, "");
  return ROLL.test(r) ? r : "";
}

const DRIVE_ID = /^https:\/\/(?:drive|docs)\.google\.com\/(?:open\?(?:.*&)?id=|file\/d\/|uc\?(?:.*&)?id=)([\w-]{20,120})(?:[/?&#]|$)/;
/** Only Google Drive file links become images, rewritten to Drive's own thumbnail endpoint. Anything else: null. */
export function drivePhoto(link: unknown, width = 1000): string | null {
  const first = String(link ?? "").split(/[,\s]+/)[0]; // a multi-file answer lists links separated by ", "
  const m = DRIVE_ID.exec(first);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w${width}` : null;
}

const SOCIAL_HOSTS: Record<SocialKey, { re: RegExp; url: (h: string) => string; handle: RegExp }> = {
  instagram: { re: /^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, url: (h) => `https://www.instagram.com/${h}/`, handle: /^[A-Za-z0-9._]{1,30}$/ },
  snapchat: { re: /^(?:https?:\/\/)?(?:www\.)?snapchat\.com\/add\//i, url: (h) => `https://www.snapchat.com/add/${h}`, handle: /^[A-Za-z][A-Za-z0-9._-]{2,14}$/ },
  x: { re: /^(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\//i, url: (h) => `https://x.com/${h}`, handle: /^[A-Za-z0-9_]{1,15}$/ },
  linkedin: { re: /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\//i, url: (h) => `https://www.linkedin.com/in/${h}/`, handle: /^[A-Za-z0-9-]{3,100}$/ },
  github: { re: /^(?:https?:\/\/)?(?:www\.)?github\.com\//i, url: (h) => `https://github.com/${h}`, handle: /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/ },
};

/** "@name", "name" or that site's own profile link -> a canonical https link on that site. Anything else: null. */
export function socialUrl(key: SocialKey, v: unknown): string | null {
  const spec = SOCIAL_HOSTS[key];
  let s = clean(v, 200);
  if (!s) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^https?:\/\//i.test(s)) return null; // javascript:, data: and friends
  if (spec.re.test(s)) s = s.replace(spec.re, "");
  else if (/[/:]/.test(s)) return null; // a link to some other site
  s = s.replace(/^@/, "").split(/[/?#]/)[0];
  return spec.handle.test(s) ? spec.url(s) : null;
}

const YES = /^(yes|y|true|1|approved|ok|okay)\b/i;
export const isYes = (v: unknown) => YES.test(String(v ?? "").trim());
/** The sheet's moderation column: blank means live, "No" (or anything starting with no / hide / reject) means hidden. */
export const isHidden = (v: unknown) => /^(no|n|false|0|hide|hidden|reject)/i.test(String(v ?? "").trim());

/** The Google Form link from config: only https Google Forms links (docs.google.com/forms or forms.gle). */
export function safeFormUrl(v: unknown): string | null {
  try {
    const u = new URL(String(v ?? ""));
    const ok = u.protocol === "https:" && !u.username && !u.password &&
      ((u.hostname === "docs.google.com" && u.pathname.startsWith("/forms/")) || u.hostname === "forms.gle");
    return ok ? u.toString() : null;
  } catch { return null; }
}
