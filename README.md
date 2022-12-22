# USA COVID-19 Data Visualisation

> This is a d3.js project where I use the COVID-19 world data and observe how the
> USA is handling the global pandemic compared to other countries. — original README, 2020

That one-line idea started as a single D3 v3 `index.html` in October 2020. This
repository is the rebuilt version: an interactive **Vite 6 + D3 v7** dashboard
comparing the United States with countries around the world, backed by a
reproducible data-preparation step, a pure tested data library, accessible charts
and full documentation. **Snapshot in one line:** the data is a fixed Our World
in Data export ending **2020-10-21**, when it records **8,273,304 cases and
221,066 deaths in the USA** and **40,856,197 cases and 1,125,756 deaths
worldwide**. It is not a live feed.

## Original → rebuilt

| | Original (2020) | Rebuilt |
| --- | --- | --- |
| Code | One `index.html` with inline CSS/JS, D3 v3 from a CDN | Vite 6 + D3 v7 ES modules: `src/lib`, `src/charts`, `src/components`, `src/styles` |
| Data | Page fetches the 40 MB `owid-covid-data.json` directly | `scripts/prepare-data.mjs` writes compact `public/data/covid-data.json` (~16 MB) which the page fetches |
| Views | Three fixed 860 px charts (new cases, total deaths, new deaths); country select replaces the comparison | One line chart with 12 metrics, timeline/aligned modes and linear/log scales; top-10 ranking; stats table; KPI cards |
| Countries | USA + one selected country (default Nepal, India, Italy) | Up to 6 freely chosen countries (default USA, India, Italy) with removable chips and Reset |
| Quality | Broken `=== NaN` filters, no states, no tests | Loading/error/empty states, validation, formatting helpers, 464 tests, docs |

## Features

- **Header & KPI cards** — the question, an "As of Oct 21, 2020" badge, coverage
  facts, USA totals, 7-day average new cases, cases/deaths per million, World
  totals and the USA's rank by total cases (#1 of 209).
- **12 metrics in three groups** — cases, deaths and per-million rates: new,
  7-day average and cumulative totals for each. Default: 7-day average new cases.
- **Comparison line chart** — multi-country D3 chart with legend (latest value +
  highlight), hover/touch tooltip, keyboard navigation, end markers and a
  responsive viewBox. *Over time* uses calendar dates; *Since 100 cases* starts
  each country on the day it reached 100 cases (or 100 deaths for death metrics)
  and notes countries that never crossed. A log scale plots only strictly
  positive values and explains when nothing positive remains.
- **Ranking, stats table and data table** — top 10 countries by the latest value
  of the selected metric (click a row to add it to the comparison), a
  side-by-side table of latest totals, 7-day averages, per-million rates and
  population, and a collapsible "View chart data as table".
- **Accessible, responsive, static** — semantic landmarks, labelled controls,
  polite live announcements (including keyboard-read chart values), focus-visible
  styles, reduced-motion/high-contrast/print support, layouts from small phones
  to desktop, and no backend: `dist/` is plain static files.

## Data snapshot and metrics

- **Source:** Our World in Data COVID-19 dataset snapshot, `owid-covid-data.json`
  at the repository root (~40 MB, kept untouched as the pipeline input).
- **Coverage:** 212 locations (210 countries plus the aggregates `OWID_WRL` World
  and `OWID_KOS` Kosovo), daily rows from **2019-12-31 to 2020-10-21**.
- **Prepared data:** `public/data/covid-data.json` — minified, 16,641,320 bytes
  (~16 MB), 50,959 rows (down from 51,290 raw rows), 12 metric fields per row
  rounded to three decimals, 8 metadata fields per country. Hong Kong (`HKG`)
  has no rows with the dashboard's metrics in this snapshot; the 18 locations
  that never reach 100 cumulative cases are omitted from aligned mode, and
  rankings only include countries with a valid value for the chosen metric.

See [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md) and
[docs/METRICS.md](docs/METRICS.md) for the full reference.

## Quick start

Requires **Node.js 18 or newer** and npm.

```bash
npm install            # install D3, Vite, Vitest and jsdom
npm run data:prepare   # optional: rebuild public/data/covid-data.json from owid-covid-data.json
npm run dev            # dev server at http://localhost:5173
npm test               # core and UI suites (vitest run)
npm run build          # production bundle in dist/
npm run preview        # serve dist/ locally
./scripts/check.sh     # one-shot project checks (same as: npm run check)
npm run smoke          # optional browser smoke test of dist/ (needs Chrome/Chromium)
```

The prepared dataset is committed, so `npm run dev` and `npm test` work without
`npm run data:prepare` first; to deploy, upload `dist/` (see
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

## Project structure

| Path | What lives there |
| --- | --- |
| `scripts/prepare-data.mjs` | Raw OWID snapshot → compact browser dataset (validation, filtering, rounding, sorting) |
| `scripts/check.sh`, `scripts/smoke.mjs` | Check script (`npm run check`) and optional headless-browser smoke test (`npm run smoke`) |
| `public/data/covid-data.json` | Generated compact dataset (~16 MB) served at `./data/covid-data.json` |
| `public/favicon.ico` | Site icon |
| `owid-covid-data.json` | Original snapshot, untouched; build-time input only |
| `src/lib/` | Pure library: `covidData.js` (metrics, validation, series, stats, rankings, alignment) and `format.js` |
| `src/charts/` | `lineChart.js`, `barChart.js` and shared `theme.js` (palette, colours, `MAX_COUNTRIES`) |
| `src/components/` | Header, footer, KPI cards, controls, country chips, stats table, chart data table, states |
| `src/app.js`, `src/main.js` | State/controller, loading and error handling, render orchestration, bootstrap |
| `src/styles/` | `base.css`, `layout.css`, `components.css`, `charts.css` |
| `tests/core/`, `tests/ui/` | Vitest suites: 14 core files (221 tests) and 21 UI files (243 tests), plus `fixture.js` and `realFixture.js` helpers |
| `docs/` | Architecture, data, charts, usage, design, accessibility, testing, deployment, migration, ethics, roadmap, changelog |
| `.github/workflows/` | CI (`ci.yml`: `npm ci`, `npm test`, `npm run build`) and GitHub Pages deployment (`deploy.yml`) workflows |
| `.editorconfig` | Shared indentation, charset and line-ending rules |
| `index.html`, `vite.config.js`, `package.json` | Vite entry page, config (`base: './'`, jsdom tests) and scripts/dependencies |

## Controls and charts at a glance

| Control | What it does |
| --- | --- |
| **Metric** | Switches the line chart and the Top 10 ranking between the 12 metrics (grouped Cases / Deaths / Per million) |
| **Add a country** + **Add country** | Adds any non-aggregate country to the comparison; up to 6 at once; disabled at the limit |
| **Comparing chips** | Show the selected countries with their colours; `×` removes one |
| **Time axis** | *Over time* (calendar dates) or *Since 100 cases* (aligned to the 100-case/100-death threshold) |
| **Log scale** | Switches the y-axis to logarithmic; zero/negative values are not plotted |
| **Reset** | Restores USA, India, Italy; 7-day average new cases; Over time; linear scale |

The **Top 10 countries** card ranks non-aggregate countries by the latest value of
the current metric; clicking a row adds it. **Latest statistics** shows six
headline measures plus population for the selected countries regardless of the
selected metric. Hover or tap the chart for exact values, or focus it and use the
arrow keys (PageUp/PageDown for a week, Home/End, Esc to hide). See
[docs/USAGE.md](docs/USAGE.md) and [docs/CHARTS.md](docs/CHARTS.md).

## Key snapshot numbers (2020-10-21)

| Location | Total cases | Total deaths | New cases, 7-day avg | New deaths, 7-day avg | Cases / million | Deaths / million |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| United States | 8,273,304 | 221,066 | 59,513 | 738 | 24,994.7 | 667.9 |
| India | 7,651,107 | 115,914 | 58,817 | 761 | 5,544.3 | 84.0 |
| Italy | 434,449 | 36,705 | 9,855 | 66 | 7,185.5 | 607.1 |
| World (`OWID_WRL`) | 40,856,197 | 1,125,756 | 372,275 | 5,493 | 5,241.5 | 144.4 |

USA ranks: #1 total cases (of 209 ranked), #1 total deaths (of 189), #1 7-day
average new cases (of 208), #2 7-day average new deaths (of 208), #12 total
cases per million (of 209), #11 total deaths per million (of 189).

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — layout, module map, data flow, controller; [docs/MIGRATION.md](docs/MIGRATION.md) — original D3 v3 page vs rebuild
- [docs/DATA_PIPELINE.md](docs/DATA_PIPELINE.md) — prepare script, output schema, updating the snapshot; [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md) — fields, metadata, aggregates, snapshot numbers
- [docs/METRICS.md](docs/METRICS.md) — the 12-metric catalog, selection behaviour and formatting; [docs/CHARTS.md](docs/CHARTS.md) — line chart, ranking, tables, caveats
- [docs/USAGE.md](docs/USAGE.md) — how to read and operate the dashboard; [docs/DESIGN.md](docs/DESIGN.md) — palette, typography, components, layout, print and states
- [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) — semantics, keyboard, ARIA, contrast, forced colours; [docs/TESTING.md](docs/TESTING.md) — Vitest + jsdom suites, fixtures and adding tests
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — static hosting, caching, payload sizes, rebuild steps; [docs/LIMITATIONS_AND_ETHICS.md](docs/LIMITATIONS_AND_ETHICS.md) — snapshot limits and responsible reading
- [docs/ROADMAP.md](docs/ROADMAP.md) — future ideas; [docs/CHANGELOG.md](docs/CHANGELOG.md) — release history; [CONTRIBUTING.md](CONTRIBUTING.md) — conventions and commits; [NOTICE](NOTICE) — credits and licences

## Credits and attribution

- **Data:** Our World in Data (OWID) COVID-19 dataset, October 2020 snapshot.
  OWID compiles figures from national agencies and other sources; verify OWID's
  licence, attribution and citation terms before redistributing or reusing the
  data. See [`NOTICE`](NOTICE), which also lists third-party licences (D3.js v7,
  Vite 6, Vitest, jsdom).
- **Original project:** `pgdkl/usa-covid-datavisualization` (2020), including the
  original `index.html`, `favicon.ico` and snapshot.

## Disclaimer

This is a student/early-career data-visualisation project, not medical, public
health or policy advice. The charts show reported cases and deaths from a frozen
2020 snapshot; reporting, testing and demographics differ between countries, so
they cannot by themselves show how well any country "handled" the pandemic. Read
[docs/LIMITATIONS_AND_ETHICS.md](docs/LIMITATIONS_AND_ETHICS.md) before drawing
conclusions.
