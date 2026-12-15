<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.webp">
  <img alt="Class of 2026, IIT Bhubaneswar yearbook" src="docs/readme/hero-light.webp" width="100%">
</picture>

<p align="center">
  <a href="https://msreeganeshnaik.github.io/-2026-Yearbook-IITBBS/"><b>Open the yearbook</b></a>
  &nbsp;·&nbsp; <a href="#add-your-page">Add your page</a>
  &nbsp;·&nbsp; <a href="#for-the-owner">For the owner</a>
</p>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/inside-dark.webp">
  <img alt="What is inside: a 3D book, throwable physics, phone and desktop profiles, instant search" src="docs/readme/inside-light.webp" width="100%">
</picture>

## What's inside

| | |
| --- | --- |
| **The book** | A 3D yearbook in the middle of the page. Tap it to open the cover, the introduction, the rules and the contents. |
| **The pile** | Classmates' photos and an object for every stream (gears for mechanical, chips for ECE, keys for CSE, beams for civil), thrown around by a Rust physics engine compiled to WebAssembly. Light mode drops them; dark mode lets them float. |
| **Profiles** | On a phone, the misty portrait card turns into the graphite reading view. On a desktop, every answer is visible at once, next to the printed page. |
| **Search** | Press <kbd>/</kbd> and type a name, a nickname or any word from an answer. |
| **Order** | B.Tech, Dual Degree, M.Tech, then M.Sc. Inside each, by branch, then by name. |

## Add your page

Fill in the class form (link on the site). Once your entry is approved, it shows on the site within about five minutes. You never need GitHub for this.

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
<summary><b>Deploy and lock down</b></summary>

One-time setup: on GitHub, choose Add file → Create new file, name it `.github/workflows/deploy.yml`, and paste in the contents of [`docs/deploy.yml`](docs/deploy.yml). GitHub only lets you add workflow files yourself. Then set Settings → Pages → Source to GitHub Actions. From then on, every push to `main` builds and publishes the site. Then run, once:

```bash
OWNER=MSreeGaneshNaik REPO=-2026-Yearbook-IITBBS ./scripts/lockdown.sh
```
This removes collaborators, allows only GitHub's own actions, makes the workflow token read-only, blocks force-pushes and deletion of `main`, and turns on secret scanning. Turn on two-factor sign-in for your account as well.
</details>

<details>
<summary><b>Content</b></summary>

- `public/data/students.json` holds 199 students, read from the printed PDF by OCR. The printed page image is the source of truth, so fix any typos here.
- `public/pages`, `thumbs` and `faces` hold the page renders and photo crops.
- The book's introduction and rules are in `src/book.ts`.
</details>

<br>

<p align="center"><sub>IIT Bhubaneswar · Class of 2026 · Built with Rust, TypeScript and too many late nights</sub></p>
