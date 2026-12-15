<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.webp">
  <img alt="Class of 2026, the IIT Bhubaneswar yearbook" src="docs/readme/hero-light.webp" width="100%">
</picture>

<p align="center">
  <a href="https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/"><b>Open the yearbook&nbsp;→</b></a>
  &nbsp;&nbsp;·&nbsp;&nbsp;<a href="#add-your-page">Add your page</a>
  &nbsp;&nbsp;·&nbsp;&nbsp;<a href="#for-the-owner">For the owner</a>
</p>

<p align="center">The yearbook of the IIT Bhubaneswar graduates of 2026: a 3D book to open, every student's own page, and a pile of photos you can grab and throw.</p>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/book-dark.webp">
  <img alt="A 3D yearbook that opens with a tap to the introduction, the rules and the contents" src="docs/readme/book-light.webp" width="100%">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/profiles-dark.webp">
  <img alt="On a phone, the misty portrait card morphs into the graphite reading view" src="docs/readme/profiles-light.webp" width="100%">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/desktop-dark.webp">
  <img alt="On a desktop, the portrait sits beside a bento grid of every answer and the branch object" src="docs/readme/desktop-light.webp" width="100%">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/search-dark.webp">
  <img alt="Press slash and search names, nicknames and every answer" src="docs/readme/search-light.webp" width="100%">
</picture>

## What's inside

- **The book.** A 3D yearbook on the home page. Tap it to open the introduction, the rules and the contents.
- **Every student.** Ordered by program and branch. Each page opens as a misty portrait card; tap *Read the page* on a phone, or see every answer at once on a desktop.
- **Search.** Press `/` anywhere to search names, nicknames and every answer.
- **The pile.** Student photos and branch objects float behind the page, upright and slow. Grab one and throw it; tap a photo to open that student.
- **Light and dark.** In light mode the pile settles to the floor, in dark mode it drifts up.
- **Phones first.** A floating tab bar on phones (Home, Students, Search, Add); the IIT Bhubaneswar emblem in the header.

## Add your page

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/live-dark.webp">
  <img alt="Google Form, then the response sheet, then a public tab, then the yearbook, within minutes" src="docs/readme/live-light.webp" width="100%">
</picture>

Open the class form from the site and sign in with your institute email. Once the owner approves your entry, it shows on the yearbook within a few minutes. Send the form again to fix a typo; the newest entry wins. Your phone number and personal Gmail stay in the private sheet and never reach the site.

## Under the hood

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/stack-dark.webp">
  <img alt="One owner, no backend, Rust physics, three.js objects, no framework" src="docs/readme/stack-light.webp" width="100%">
</picture>

| | |
| --- | --- |
| **Physics** | Photos and branch objects (gears, chips, keys, beams, coils, ingots, flasks) are real 3D models rendered with three.js, with hairline crease edges, then simulated by a dependency-free Rust engine compiled to WebAssembly. They never spin: rotation is locked and air drag keeps them drifting slowly, the same at 60 Hz and 120 Hz. Light mode settles them, dark mode lets them float up. |
| **Speed** | Only `transform` and `opacity` animate. Frame time is measured live and quality steps down before motion ever stutters. |
| **Safety** | Fully static. A strict Content Security Policy, every student field inserted as plain text, photos limited to Google Drive, actions pinned to exact commits, and CODEOWNERS on every file. |
| **Order** | B.Tech, Dual Degree, M.Tech, then M.Sc. Inside each, by branch, then by name. |

## For the owner

<details>
<summary><b>Run it locally</b></summary>

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # sheet parser and sanitizer tests
npm run build    # physics.wasm + dist/
```
You need Node 22 and Rust, plus `rustup target add wasm32-unknown-unknown`.
</details>

<details>
<summary><b>Connect the live form</b></summary>

Edit `src/config.ts`, the only file you need to touch:

| Key | Paste |
| --- | --- |
| `studentsCsv` | Response sheet → File → Share → Publish to web → CSV link |
| `testimonialsCsv` | The same, for the testimonials tab |
| `formUrl` | The form's public link |

An entry shows only after you type `yes` in its `approved` column. Every field is length-capped, cleaned and inserted as plain text, and photos must be Google Drive links. **Never publish the phone or email columns**: anything in a published tab is public.
</details>

<details>
<summary><b>Deploy to GitHub Pages</b></summary>

The site is served from the `gh-pages` branch. One-time setup: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `gh-pages`, folder `/ (root)` → Save.** It is live a minute later at the link above.

To publish a new version after changing anything:

```bash
./scripts/deploy-gh-pages.sh
```

Then lock the repository down, once:

```bash
OWNER=MSreeGaneshNaik REPO=2026-Yearbook-IITBBS ./scripts/lockdown.sh
```
This removes collaborators, allows only GitHub's own actions, makes the workflow token read-only, blocks force-pushes and deletion of `main`, and turns on secret scanning. Turn on two-factor sign-in for your account as well.

Prefer automatic deploys on every push? Add [`docs/deploy.yml`](docs/deploy.yml) as `.github/workflows/deploy.yml` (GitHub only lets you add workflow files yourself), set the Pages source to GitHub Actions, and run the lockdown script with `PAGES=workflow`.
</details>

<details>
<summary><b>Re-render these README images</b></summary>

Every image above is rendered from the real site at 2x, on your own GPU:

```bash
npx playwright install chromium   # once
npm run build && npm run readme
```
The script prints the GPU it used and writes `docs/readme/*.webp`. The layouts live in [`docs/readme/src/panels.mjs`](docs/readme/src/panels.mjs).
</details>

<details>
<summary><b>Content</b></summary>

- `public/data/students.json` holds every student, read from the yearbook PDF by OCR. Fix any typos here.
- `public/faces` holds the photo crops; `public/pages/001.webp` is the book's cover.
- `public/iitbbs.svg` is the IIT Bhubaneswar emblem as a vector (`iitbbs-watermark.svg` is the faint copy on the book's pages).
- The book's introduction and rules are in `src/book.ts`.
</details>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/footer-dark.webp">
  <img alt="Four years, one batch. Class of 2026, IIT Bhubaneswar" src="docs/readme/footer-light.webp" width="100%">
</picture>
