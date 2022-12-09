# Changelog

All notable changes to this project are documented in this file.

The format is based on Keep a Changelog, and the project follows Semantic
Versioning for its release numbers. The project is a static dashboard, so the
version number describes the dashboard and its data pipeline rather than a
published package.

## [Unreleased]

### Planned

- See [ROADMAP.md](ROADMAP.md): live or refreshed OWID data, vaccination and
  stringency context, date-range brush, CSV export, chart annotations, PWA/offline
  support, TypeScript/JSDoc type checking, accessibility audit.
- Verify and record OWID's dataset licence and citation terms for the snapshot
  (see `NOTICE`).

## [0.2.0] - 2022

Rebuild of the single-page D3 v3 experiment into a tested, documented
Vite + D3 v7 dashboard. The snapshot (`owid-covid-data.json`, 2019-12-31 →
2020-10-21) is unchanged; the numbers shown are still the October 2020 ones
(USA 8,273,304 cases and 221,066 deaths as of 2020-10-21).

### Added

- **Data pipeline** (`scripts/prepare-data.mjs`): `buildCompactDataset(raw)` and
  helpers validate the raw OWID shape, keep 8 country metadata fields, keep 12
  metric fields per row, drop rows without usable metrics, round finite numbers
  to 3 decimals, sort rows by date and emit `{ meta, countries }`. The CLI
  (`npm run data:prepare`) writes minified JSON and prints a summary; it is
  guarded so tests can import the module safely.
- **Compact dataset** (`public/data/covid-data.json`): generated from the
  snapshot — 212 locations (210 countries + `OWID_KOS` + `OWID_WRL`), 50,959 rows
  (from 51,290 raw rows), 12 metrics, 16,641,320 bytes (~16 MB vs the ~40 MB
  snapshot; `HKG` has no usable rows).
- **Pure data library** (`src/lib/covidData.js`): `METRICS` catalog (12 metrics in
  3 groups), `METRIC_GROUPS`, `DEFAULT_COUNTRIES` (`USA`, `IND`, `ITA`),
  `DEFAULT_METRIC` (`new_cases_smoothed`), `getMetric`, `isAggregateCode`,
  `validateDataset`, `parseDataset`, `listCountries`, `getCountry`,
  `findDateRange`, `getMetricSeries`, `getComparisonSeries`, `latestPoint`,
  `getLatestStats`, `rankCountries`, `summarizeDataset`,
  `alignSeriesByThreshold`.
- **Formatting helpers** (`src/lib/format.js`): `formatNumber`, `formatCompact`,
  `formatDate` (UTC, medium/short), `clamp`, `titleCaseWords`; invalid values
  render as `—` or `''`, never `NaN`.
- **Dashboard shell** (`src/app.js`, `src/main.js`, `index.html`): `startDashboard`
  with loading, error (with Retry) and ready states; state/controller with
  `getState`, `setCountries`, `setMetric`, `setMode`, `setScale`, `destroy`;
  header/hero with "as of" date badge and OWID source note.
- **KPI cards**: USA total cases, total deaths, 7-day average new cases, cases
  and deaths per million; world totals and USA ranks from the snapshot.
- **Controls**: metric selector grouped by cases/deaths/per million; country
  add picker (non-aggregate countries) with up to 6 selected country chips and
  remove buttons; "Over time" / "Since 100 cases" mode toggle; log scale toggle;
  Reset.
- **Comparison line chart** (`src/charts/lineChart.js`): multi-country D3 v7 SVG
  with timeline and threshold-aligned modes, linear and log scales, interactive
  legend, pointer/touch tooltip, end markers, keyboard navigation with a polite
  screen-reader live region, a "Reset to default comparison" action in the empty
  selection state, and a collapsible data-table alternative.
- **Ranking bar chart** (`src/charts/barChart.js`): top-10 countries by the
  latest value of the selected metric, with USA highlighted and rows as buttons
  that add a country to the comparison (focus moves to the new chip).
- **Stats table** (`src/components/statsTable.js`): latest statistics for the
  selected countries with formatted numbers, right-aligned numeric columns and
  an empty state.
- **Design system and styles** (`src/styles/base.css`, `layout.css`,
  `components.css`, `charts.css`): CSS custom properties, responsive layout from
  small phones to desktop, card/control/chart components, focus-visible
  outlines, reduced-motion and high-contrast (`prefers-contrast`,
  `forced-colors`) support, print styles and an accessible color palette.
- **Tests**: Vitest + jsdom setup (`vite.config.js`, `tests/setup.js`).
  `tests/core/` covers the prepare script, formatters, every library function and
  the integrity of the committed snapshot (221 tests in 14 files); `tests/ui/`
  covers dashboard flows, keyboard/accessibility behaviour, chart and component
  units, stylesheet contract and real-dataset checks (243 tests in 21 files) —
  464 tests in total (see [TESTING.md](TESTING.md)).
- **Tooling and scripts**: `package.json` scripts (`dev`, `build`, `preview`,
  `test`, `test:watch`, `data:prepare`, `check`), Vite config with `base: './'`,
  `scripts/check.sh`, `.editorconfig`, and a GitHub Actions workflow that runs
  tests and the production build.
- **Documentation**: expanded `README.md` (replacing the bare-bones README),
  `CONTRIBUTING.md`, `NOTICE`, and the `docs/` set — architecture, data
  pipeline, data dictionary, metrics, charts, usage, design, accessibility,
  testing, deployment, migration, limitations and ethics, roadmap and this
  changelog.

### Changed

- `index.html` is now the Vite entry page (`#app`, module script, meta
  description/theme-color, `<noscript>` message) instead of an inline D3 v3
  page loading D3 from a CDN.
- The page fetches `./data/covid-data.json` (compact, generated) instead of the
  40 MB `owid-covid-data.json`, which becomes a build-time input only.
- Default comparison is `USA`, `IND`, `ITA` (previously USA + Nepal, India and
  Italy via `["NPL", "IND", "ITA"]`).
- Choosing a country adds it to the comparison (up to 6) instead of replacing
  the current selection; countries are removed via chip buttons.
- `favicon.ico` is served through `public/` by Vite.
- The original README sentence now opens the expanded README.

### Fixed

- Replaced the broken `date.getTime() === NaN` / `parseFloat(yval) === NaN`
  filters with preparation-time filtering of non-finite values and
  `getMetricSeries` skipping missing metrics while preserving zeros.
- Missing metric values no longer produce `NaN` labels or paths: all formatters
  return `—` / `''` for invalid input and charts handle empty series.
- Charts are responsive (viewBox-based) instead of fixed 860 px SVGs, and use
  location names instead of raw codes in legends, labels and tooltips.
- Loading failures now show an error panel with a Retry action instead of a
  blank page.

### Removed

- Inline `<style>` and inline D3 v3 script in `index.html`.
- CDN dependency on `d3.v3.js`.
- Dead code (`allGroup = ["USA", "IND", "ITA", "LBN", "NPL"]`), the hand-rolled
  `d3_xy_chart()` closure and `innerHTML = ""` re-rendering of the chart area.

## [0.1.0] - 2020

Initial release of the original project (2020-10-24).

### Added

- Single-page `index.html` using D3 v3 from a CDN and an inline `d3_xy_chart()`
  helper drawing three 860 × 400 SVG line charts: Number of New Cases, Number of
  Total Deaths and Number of New Deaths.
- Country `<select>` populated from all 212 locations in `owid-covid-data.json`,
  comparing the USA with a selected country (default USA, Nepal, India, Italy).
- `favicon.ico` and the 40 MB Our World in Data snapshot `owid-covid-data.json`
  (212 locations, daily rows 2019-12-31 → 2020-10-21).
- One-line README on the `main` branch describing the project's question about
  how well the USA was handling the pandemic compared with other countries.
