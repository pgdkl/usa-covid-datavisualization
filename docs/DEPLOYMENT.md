# Deployment

The dashboard is a fully static site. `npm run build` produces a `dist/` folder
that can be served by any static host; there is no backend, database, server
runtime, environment variable or secret involved.

## Build

```bash
npm install
npm run build     # Vite production build → dist/
npm run preview   # serve dist/ locally to check the result
```

Node.js 18 or newer is required at build/test time only. `vite.config.js` sets
`base: './'`, so every asset URL in `dist/index.html` is relative. The same
build works at a domain root or under a sub-path such as a GitHub Pages project
site (`https://<user>.github.io/<repo>/`).

## What ends up in `dist/`

| Path | Contents |
| --- | --- |
| `dist/index.html` | Entry page with `#app`, meta description/theme-color, favicon link and the hashed module script |
| `dist/assets/` | Content-hashed JavaScript bundle (D3 + app code) and CSS |
| `dist/favicon.ico` | Copied from `public/favicon.ico` |
| `dist/data/covid-data.json` | Copied from `public/data/covid-data.json` (~16.6 MB, minified) |

`owid-covid-data.json` lives at the repository root, not in `public/`, so the
40 MB source snapshot is **not** copied into `dist/` and is never requested by
the browser. The app fetches its data at runtime from `./data/covid-data.json`
(configurable through the `dataUrl` option of `startDashboard`).

## Hosting options

- **GitHub Pages.** The repository includes `.github/workflows/deploy.yml`,
  which runs `npm ci` and `npm run build` and deploys `dist/` with
  `actions/deploy-pages` on every push to `master` (or manual dispatch). Enable
  Pages with "GitHub Actions" as the source; relative URLs mean no extra
  `base` configuration is needed for a project page.
- **Netlify.** Build command `npm run build`, publish directory `dist`. No
  redirects or functions are required.
- **Any other static host** (Cloudflare Pages, Vercel static, S3 + CDN, nginx,
  GitHub-backed school hosting): upload the contents of `dist/`. Make sure
  `.json` files are served with `application/json` (the default on mainstream
  hosts) and that the host does not block the data file with a Content Security
  Policy.
- **Local check.** `npm run preview` serves the production build on Vite's
  preview port (4173 by default). Use it rather than opening `dist/index.html`
  via `file://`, because module scripts and `fetch` need HTTP(S).
- **CI.** `.github/workflows/ci.yml` runs `npm ci`, `npm test` and `npm run
  build` on Node 22 for pushes to `master` and for pull requests. The optional
  `npm run smoke` check can be run locally after building `dist/`.

## Caching and payload size

- Hashed files under `assets/` can be cached aggressively (`Cache-Control:
  public, max-age=31536000, immutable`).
- `data/covid-data.json` keeps a fixed name, so after a data refresh give it a
  short cache lifetime or purge it at the CDN, otherwise returning visitors may
  keep the old snapshot.
- Enable gzip or Brotli compression at the host (mainstream static hosts do this
  automatically). The data file is 16,641,320 bytes raw and about 1.4 MB with
  `gzip -9` (1,403,445 bytes measured locally; Brotli does better still), so
  compression makes a large difference to first load. The app shows a loading
  state while the file downloads and parses.
- If the payload becomes a problem as more metrics or snapshots are added, see
  the ideas in [ROADMAP.md](ROADMAP.md) (splitting metadata from series, lazy
  loading, a Web Worker) and [ARCHITECTURE.md](ARCHITECTURE.md) for the
  constraints.

## Rebuilding after a data or code change

1. If the snapshot changed: replace `owid-covid-data.json`, run
   `npm run data:prepare`, run `npm test`, and update snapshot-specific
   expectations and docs (see [DATA_PIPELINE.md](DATA_PIPELINE.md)).
2. Run `npm test` and `npm run build`.
3. Optionally check the build with `npm run preview` (header date badge, KPI
   values, chart interaction, ranking click-to-add).
4. Deploy the new `dist/`.

## Attribution on the deployed site

- Keep the footer credit to Our World in Data intact; it is rendered from the
  app template rather than injected from data.
- Before publishing a public or commercial deployment, verify OWID's current
  licence and attribution terms for the dataset snapshot; see `NOTICE` and
  [LIMITATIONS_AND_ETHICS.md](LIMITATIONS_AND_ETHICS.md).
- Do not present the deployment as live data. The header "as of" badge and the
  source note identify the snapshot date (2020-10-21 for this release), and the
  UI should continue to make the snapshot nature clear.
