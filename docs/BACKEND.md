# The yearbook's backend (there is no server)

The site is static files on GitHub Pages. Its "backend" is a small data core in `src/core/` that any design can
plug into. It has no DOM code, so a design can change every visible part without touching it.

## Where the data comes from

```
Combined_YB_Final.pdf (the printed yearbook, OCR'd once)
  └─ public/data/students.json   B.Tech and Dual Degree students, one record per printed page
       └─ public/faces/*.webp    one portrait per student
            └─ src/core          loadYearbook() → sorted list, branch groups, search index
```

There is **no form, no Google Sheet and no live submissions** (Boss, Dec 2026). The page only loads files from its own
origin; the Content Security Policy in `index.html` allows nothing else (`connect-src 'self'`, `img-src 'self' data:`).
To fix a typo or add a student, edit `public/data/students.json` (and add `public/faces/<page>.webp`). Only the repo
owner can do that.

## Rules the core enforces

| Rule | Where |
| --- | --- |
| The yearbook is **B.Tech and Dual Degree only**. Any other program (M.Tech, M.Sc, Ph.D) in the data file is dropped before it can reach a page, the directory or search | `schema.ts` `programOf`, `snapshot.ts` |
| A record needs a lowercase slug id and a name; duplicates and malformed records are dropped | `snapshot.ts` |
| Photos must be local `faces/…` files; any outside URL is ignored | `snapshot.ts` |
| Text is NFC, stripped of control, zero-width and bidi-override characters, and length-capped (emoji are never cut in half) | `sanitize.ts` `clean` |
| Only the questions in `VISIBLE_ANSWERS` survive, in profile order; "What changed in me" is one of them. Unknown keys are dropped | `schema.ts`, `snapshot.ts` |
| Order: branch (`BRANCH_ORDER`), then name | `order.ts` |
| Search covers names, nicknames, branch and the visible answers; queries are capped at 120 characters and 8 words | `search.ts` |
| The data file must load from the site's own origin | `store.ts` `loadYearbook` |

`npm test` checks every row above, and also checks the shipped `students.json`: B.Tech and Dual Degree only, every record valid,
every photo present.

The UI must escape student text before it joins HTML (`esc()` in `src/pages.ts`), or set it with `textContent`.

## Plugging in a design

```ts
import { loadYearbook, VISIBLE_ANSWERS, SHORT } from "./core";

const yb = await loadYearbook("data/students.json");

render(yb.groups);                                // [{ branch, students }], CSE first
yb.search.find("batman");                         // [{ student, score }]
VISIBLE_ANSWERS.map((k) => SHORT[k]);             // card titles, in profile order
```

A `Student` has `id`, `page?`, `name`, `nickname`, `program` (`B.Tech` or `Dual Degree`; a chapter lists B.Tech first), `branch`, `dept?`, `photo` and
`answers` (visible questions only). See `src/core/schema.ts`.

## Deploy

`./scripts/deploy-gh-pages.sh` refuses uncommitted or unpushed work, runs the tests, builds, and adds a commit to the `gh-pages` branch.
