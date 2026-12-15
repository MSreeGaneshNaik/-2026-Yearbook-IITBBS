# Yearbook 2026 · Class of 2022 · IIT Bhubaneswar

The B.Tech yearbook of IIT Bhubaneswar's Class of 2022, as a website: **https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/**

A photoreal leather-bound book rises out of a soft mist as you scroll. Click it and the cover swings open into a
book that fills the screen: page 1, the contents, then a chapter per branch (CSE, ECE, EE, SECS, ME, Civil, MME)
and a spread for every graduate, a portrait on the left and their answers on the right. Pages curl over a real fold:
drag a page or its corner, swipe on a phone, tap the edges, or use the arrow keys. A crowd of classmates walks along
the footer.

| | |
| --- | --- |
| **The book** | three.js, bundled and loaded after the page is usable. The leather, foil and page textures are baked by a Rust core compiled to WebAssembly, in a worker, so scrolling never waits for them. |
| **The reader** | Plain HTML pages. Only the pages on screen and the one turning are in the document; the spreads on either side are rendered ahead with their photos decoded. A turn changes transforms and opacity only (`src/flip.ts`), so it runs on the compositor. |
| **The footer** | Open Peeps (CC0, Pablo Stanley) walking past, stepped by the same Rust core and drawn on a canvas, only while it is on screen. |
| **Speed** | The 3D scene renders only while something moves and steps its resolution down if frames run long; it stops entirely while you read. Under the open book nothing else is drawn. |
| **Safety** | Fully static. A strict Content Security Policy, no outside requests (every file comes from this site), every student field escaped before it reaches the page, and CODEOWNERS on every file. |
| **Data** | B.Tech students only, straight from the printed yearbook (`public/data/students.json`). There is no form: to fix a page, edit that file. Passport photos and Moments photos are blank until they are added. |

## For the owner

<details>
<summary><b>Run it locally</b></summary>

```bash
npm install
npm run dev      # http://localhost:5173 (run `npm run wasm` once first)
npm test         # Rust core + data and book tests
npm run build    # physics.wasm + dist/
```
You need Node 22 and Rust, plus `rustup target add wasm32-unknown-unknown`.
</details>

<details>
<summary><b>Deploy to GitHub Pages</b></summary>

The site is served from the `gh-pages` branch. One-time setup: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `gh-pages`, folder `/ (root)` → Save.**

To publish a new version, commit and push, then:

```bash
./scripts/deploy-gh-pages.sh
```
It refuses uncommitted or unpushed work and failing tests, and adds a commit to `gh-pages` (no force-push), so an older build can always be restored.

Then lock the repository down, once:

```bash
OWNER=MSreeGaneshNaik REPO=2026-Yearbook-IITBBS ./scripts/lockdown.sh
```
This removes collaborators, allows only GitHub's own actions, makes the workflow token read-only, blocks force-pushes and deletion of `main`, and turns on secret scanning. Turn on two-factor sign-in for your account as well.

Prefer automatic deploys on every push? Add [`docs/deploy.yml`](docs/deploy.yml) as `.github/workflows/deploy.yml` (GitHub only lets you add workflow files yourself), set the Pages source to GitHub Actions, and run the lockdown script with `PAGES=workflow`.
</details>

<details>
<summary><b>Where things live</b></summary>

- `public/data/students.json`: every graduate, read from the yearbook PDF. Fix typos here.
- `public/faces/`: the portrait crops. `public/assets/`: the emblem, page 1's photo and the footer crowd's sprite sheet.
- `src/core/`: the data layer (see [docs/BACKEND.md](docs/BACKEND.md)). `src/pages.ts`: every page of the book. `src/reader.ts` and `src/flip.ts`: the page turns.
- `src/hero.ts` and `src/textures.ts`: the 3D book. `physics/src/lib.rs`: the Rust core (leather surfaces and the crowd).
</details>
