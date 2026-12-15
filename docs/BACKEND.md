# The yearbook's backend (there is no server)

The site is static files on GitHub Pages. Its "backend" is a small data core in `src/core/` that any design can
plug into. It has no DOM code, so the coming redesign can replace every visible part without touching it.

## Where the data comes from

```
Combined_YB_Final.pdf (the printed yearbook, OCR'd once)
  └─ public/data/students.json   B.Tech students only, one record per printed page
       └─ public/faces/*.webp    one portrait per student
            └─ src/core          loadYearbook() → sorted list, branch groups, search index, id lookup
```

There is **no form, no Google Sheet and no live submissions** (Boss, Dec 2026). The page only loads files from its own
origin; the Content Security Policy in `index.html` allows nothing else (`connect-src 'self'`, `img-src 'self' data:`).
To fix a typo or add a student, edit `public/data/students.json` (and add `public/faces/<page>.webp`). Only the repo
owner can do that.

## Rules the core enforces

| Rule | Where |
| --- | --- |
| The yearbook is **B.Tech only**. Any other program (Dual Degree, M.Tech, M.Sc, Ph.D) in the data file is dropped before it can reach a page, the directory or search | `schema.ts` `isBTech`, `snapshot.ts` |
| A record needs a lowercase slug id and a name; duplicates and malformed records are dropped | `snapshot.ts` |
| Photos must be local `faces/…` files; any outside URL is ignored | `snapshot.ts` |
| Text is NFC, stripped of control, zero-width and bidi-override characters, and length-capped (emoji are never cut in half) | `sanitize.ts` `clean` |
| "How I changed" is dropped from every record, so it can't show or be searched | `schema.ts` `VISIBLE_ANSWERS` |
| Order: branch (`BRANCH_ORDER`), then name | `order.ts` |
| Search covers names, nicknames, branch and the visible answers; queries are capped at 120 characters and 8 words | `search.ts` |
| Theme: stored choice, then the system setting; storage failures never break the page | `theme.ts` |
| The data file must load from the site's own origin | `store.ts` `loadYearbook` |

`npm test` checks every row above, and also checks the shipped `students.json`: B.Tech only, every record valid,
every photo present.

The UI must render student text with `textContent` (the `h()` helper does), never `innerHTML`.

## Plugging in a design

```ts
import { loadYearbook, browserTheme, VISIBLE_ANSWERS, SHORT } from "./core";

const theme = browserTheme();                     // light/dark, persisted, applied to <html data-theme>
const yb = await loadYearbook(import.meta.env.BASE_URL + "data/students.json");

render(yb.groups);                                // [{ branch, students }]
yb.search.find("batman");                         // [{ student, score, answer?: [key, text] }]
yb.byId("m-sree-ganesh");                         // a student, for #s-<id> routes
theme.toggle(); theme.subscribe((t) => ...);
```

A `Student` has `id`, `page?`, `name`, `nickname`, `program` (always `B.Tech`), `branch`, `dept?`, `photo` and
`answers` (visible questions only). See `src/core/schema.ts`.

## Deploy

`./scripts/deploy-gh-pages.sh` refuses uncommitted changes, runs the tests, builds and pushes the `gh-pages` branch.
