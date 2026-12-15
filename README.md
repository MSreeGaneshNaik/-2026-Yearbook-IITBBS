<a href="https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/"><img src="docs/readme/hero.svg" width="100%" alt="Yearbook 2026. Class 2022, the graduates of IIT Bhubaneswar"></a>

<p align="center">
  <b>The B.Tech and Dual Degree yearbook of IIT Bhubaneswar's Class of 2022, bound as a website.</b><br>
  <sub>A leather book that rises out of the mist, opens on a click, and turns its pages like paper.</sub>
</p>

<p align="center">
  <a href="https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/"><b>Open the yearbook&nbsp;&nbsp;↗</b></a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/#m-sree-ganesh">See a page</a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="#for-the-owner">For the owner</a>
</p>

<br>

<img src="docs/readme/contents.svg" width="100%" alt="Contents: the book, seven chapters, what's inside, under the hood, for the owner, colophon">

<br><br>

<img src="docs/readme/chapter-01.svg" width="100%" alt="Chapter 01: The book">

<p align="center">
  <a href="https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/"><img src="docs/readme/book-open.webp" width="88%" alt="The leather book rises out of the mist, opens on a click, and turns from page one to the contents and the CSE chapter"></a>
</p>

<p align="center"><sub>Recorded on the live site. The book rises as you scroll, the cover swings open on its spine, and every page curls over a real fold.</sub></p>

<br>

<img src="docs/readme/chapter-02.svg" width="100%" alt="Chapter 02: Seven chapters">

<img src="docs/readme/chapters.svg" width="100%" alt="The seven chapters: CSE, ECE, EE, SECS, ME, Civil, MME">

<p align="center">
  <img src="docs/readme/page1.webp" width="49%" alt="Page one: Class of 2022 on cream paper, beside the Yearbook 2026 endpaper">
  <img src="docs/readme/contents.webp" width="49%" alt="The contents page and Find a classmate search">
</p>

<p align="center">
  <img src="docs/readme/profile.webp" width="98%" alt="A graduate's spread: portrait on the left, their confession, details and answers on the right">
</p>

<p align="center">
  <img src="docs/readme/mobile.webp" width="62%" alt="On a phone: the hero, and a portrait card with Read the page">
</p>

<p align="center"><sub>Page one, the contents with a classmate search, a graduate's spread, and the same book on a phone.</sub></p>

<br>

<img src="docs/readme/chapter-03.svg" width="100%" alt="Chapter 03: What's inside">

<img src="docs/readme/inside.svg" width="100%" alt="The book, pages that curl, built for 60 fps, a link per page, static and sealed">

<br>

<img src="docs/readme/chapter-04.svg" width="100%" alt="Chapter 04: Under the hood">

<img src="docs/readme/sapling.svg" width="100%" alt="Sapling: the IITBBS emblem assembles while the book loads">

<img src="docs/readme/stack.svg" width="100%" alt="Rust WebAssembly core, TypeScript, three.js, Vite, Canvas, zero backend">

| | |
| --- | --- |
| **The book** | three.js, bundled and loaded after the page is usable. The leather, foil and page textures are baked by a Rust core compiled to WebAssembly, in a worker, so scrolling never waits for them. |
| **The reader** | Plain HTML pages. Only the pages on screen and the one turning are in the document; the spreads on either side are rendered ahead with their photos decoded. A turn changes transforms and opacity only (`src/flip.ts`), so it runs on the compositor. |
| **The loader** | Sapling: the official emblem assembles from vector paths while the book loads (`src/loader.ts`), and never holds the page longer than it must. |
| **The footer** | Open Peeps (CC0, Pablo Stanley) walking past, stepped by the same Rust core and drawn on a canvas, only while it is on screen. |
| **Speed** | The 3D scene renders only while something moves and steps its resolution down if frames run long; it stops entirely while you read. Under the open book nothing else is drawn. |
| **Safety** | Fully static. A strict Content Security Policy, no outside requests (every file comes from this site), every student field escaped before it reaches the page, and CODEOWNERS on every file. |
| **Data** | B.Tech and Dual Degree students, straight from the printed yearbook (`public/data/students.json`). There is no form: to fix a page, edit that file. |

<br>

<a id="for-the-owner"></a>
<img src="docs/readme/chapter-05.svg" width="100%" alt="Chapter 05: For the owner">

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

<details>
<summary><b>Redraw this README's art</b></summary>

Every animated card in `docs/readme/` is a plain SVG with CSS keyframes, so it plays on GitHub without a script. The words are vector paths cut from the site's own fonts.

```bash
pip install fonttools brotli
python3 docs/readme/tools/art.py <fonts dir> public/assets/emblem.svg <icons.json> <book.jpg> <emblem.png> docs/readme
```
The recordings (`book-open.webp`, `crowd.webp`) and screenshots are taken from the live site with Playwright.
</details>

<br>

<img src="docs/readme/chapter-06.svg" width="100%" alt="Chapter 06: Colophon">

<a href="https://github.com/MSreeGaneshNaik"><img src="docs/readme/maker.svg" width="100%" alt="Made by M Sree Ganesh, Ganni Bhai, 22CS01065, Computer Science and Engineering, Class of 2022"></a>

<p align="center">
  <img src="docs/readme/crowd.webp" width="100%" alt="A crowd of classmates walking past, the site's footer">
</p>

<p align="center">
  <b>Class of 2022 graduates</b>&nbsp;&nbsp;·&nbsp;&nbsp;IIT Bhubaneswar&nbsp;&nbsp;·&nbsp;&nbsp;Yearbook 2026<br>
  <sub>Designed and built by <a href="https://github.com/MSreeGaneshNaik">M Sree Ganesh</a> (“Ganni Bhai”). Portraits and words belong to the graduates.</sub>
</p>
