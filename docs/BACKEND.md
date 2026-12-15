# The yearbook backend (no server)

The site is fully static. "Backend" means the data layer in `src/core/`: it reads the printed-book snapshot and the
Google Sheet, cleans everything, and hands a design one sorted, searchable list. Nothing in `src/core/` touches the
DOM except `browserTheme()`, so any new design can be built on top of it.

## Data flow

```
Google Form (institute sign-in, verified email)
  └─ Responses_Students tab (PRIVATE: email, phone, Gmail, consent, "approved" column)
       └─ Public_Students tab = FILTER(consent given, roll = email prefix, approved ≠ "No")
            └─ File › Share › Publish to web › CSV  →  src/config.ts studentsCsv
                 └─ createYearbook().refresh()  (every 2 min while the tab is visible, Google caches ~5 min)
public/data/students.json (printed book) ─┘
```

## Rules the core enforces (all tested in `tests/core.test.ts`)

| Rule | Where |
| --- | --- |
| CSV parsed per RFC 4180, capped at 5 MB, 5,000 rows, 64 columns; no prototype keys | `csv.ts` |
| Only `https://docs.google.com` or `*.googleusercontent.com` CSV links, no credentials in the URL | `store.ts` `checkCsvUrl` |
| A sign-in page or other non-CSV response is rejected, and the last good copy stays on screen | `store.ts` |
| A public tab that contains an email, phone or Gmail column is refused entirely | `ingest.ts` `assertPublic` |
| Roll lock: roll must match `22CS01013` (the sheet also checks it equals the sign-in email prefix) | `sanitize.ts` `normRoll` |
| Consent, if the column is present, must be yes | `ingest.ts` |
| Moderation: `approved` blank = live, `No` = hidden (checked in the sheet and again here) | `sanitize.ts` `isHidden` |
| Latest entry wins: a later row for the same roll replaces the earlier one | `ingest.ts` `buildLive` |
| Text: control, zero-width and bidi characters stripped, length capped by code point (emoji stay whole) | `sanitize.ts` `clean` |
| Photos: 4 slots (profile, group, favorite, extra), Google Drive file ids only, rewritten to Drive's thumbnail URL | `sanitize.ts` `drivePhoto` |
| Socials: handle or that site's own link only, rebuilt as `https://` on a fixed host | `sanitize.ts` `socialUrl` |
| "How I changed" is dropped at ingest and from the snapshot, so it can't show or be searched | `schema.ts` `VISIBLE_ANSWERS` |
| A live entry updates a printed page only when that printed record has the same `roll` (add rolls to `public/data/students.json` to enable it); a name match alone never does, so nobody can take over a classmate's page | `merge.ts` |
| Testimonials: attach by roll, moderated, exact duplicates dropped, at most 40 per person | `ingest.ts` |
| Order: program (B.Tech, Dual Degree, M.Tech, M.Sc, Ph.D), then branch, then name | `order.ts` |
| Form link: Google Forms over https only | `sanitize.ts` `safeFormUrl` |

The UI's one obligation: render every student field with `textContent` (or a framework's default text binding),
never `innerHTML`, and use the `photo`, `photos` and `socials` URLs exactly as given.

## Plugging in a design

```ts
import { createYearbook, browserTheme, VISIBLE_ANSWERS, SHORT } from "./core";
import { CONFIG } from "./config";

const theme = browserTheme();                    // light/dark, persisted, applied to <html data-theme>
const yb = createYearbook({ snapshotUrl: import.meta.env.BASE_URL + "data/students.json", ...CONFIG });

const snap = await yb.load();                    // printed book now, sheet a moment later
render(snap.groups);                             // [{ program, branches: [{ branch, students }] }]
yb.subscribe((s) => render(s.groups));           // fires after every sheet refresh
yb.autoRefresh(() => !document.hidden);

snap.search.find("batman");                      // [{ student, score, answer?: [key, text] }]
yb.byId("r-22cs01013");                          // a student, for #s-<id> routes
theme.toggle(); theme.subscribe((t) => ...);
```

A `Student` has `id`, `roll?`, `name`, `nickname`, `program`, `branch`, `dept?`, `photo`, `photos[]`, `socials`,
`answers` (only visible questions), `testimonials[]` and `source` (`print` or `live`). See `src/core/schema.ts`.

## Owner settings

- `src/config.ts`: the two published CSV links and the form link. Leave a value empty to switch that feature off.
- Moderation: type `No` in the `approved` column of the response tab. The entry disappears on the next refresh.
- Photos: Google Form uploads are private by default. For photos to show, share the form's upload folder in Drive
  as "Anyone with the link can view". Only file ids of published rows ever appear in the public CSV.
- Deploy: `./scripts/deploy-gh-pages.sh` (refuses uncommitted changes, runs the tests, builds, pushes gh-pages).
