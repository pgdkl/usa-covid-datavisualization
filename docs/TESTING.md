# Testing

The project uses **Vitest** with **jsdom** for both the pure library and the
rendered dashboard. Tests live in `tests/core/` (data pipeline, library,
formatters, snapshot integrity) and `tests/ui/` (dashboard flows, accessibility,
real-dataset checks, chart/component units and stylesheet contract). At the time
of writing the suites contain **221 core tests in 14 files** and **243 UI tests
in 21 files — 464 tests in 35 files**, all passing. The core suite finishes in
about a second; the full run takes roughly 20–50 seconds depending on machine
load because several UI files load the real prepared dataset.

## Setup

`vite.config.js` configures Vitest inline:

```js
test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.js'],
    css: false,
}
```

- `environment: 'jsdom'` gives every test file a DOM (`document`, events, SVG
  elements); Node APIs such as `node:fs` still work for prepare-script and
  snapshot tests.
- `tests/setup.js` registers an `afterEach` that clears `document.body`, so
  mounted roots never leak between tests.
- `css: false` means stylesheet imports are not processed during tests; CSS is
  checked as text by `tests/ui/styles-contract.test.js` and `a11y.test.js`.

## Commands

| Command | What it runs |
| --- | --- |
| `npm test` | `vitest run` — both suites once |
| `npm run test:watch` | `vitest` in watch mode while developing |
| `npx vitest run tests/core` | Core suite only |
| `npx vitest run tests/ui` | UI suite only |
| `npx vitest run tests/ui/line-chart.test.js` | A single file |
| `npm run build` | Production build check (not part of `npm test`) |
| `npm run check` / `./scripts/check.sh` | Project check script |
| `npm run smoke` | Optional headless-browser smoke test of `dist/` (see below) |

## Core suite (`tests/core/`, 14 files, 221 tests)

| File | Tests | Covers |
| --- | ---: | --- |
| `prepare-data.test.js` | 9 | `buildCompactDataset`: metadata, dropped fields, non-numeric filtering, 3-decimal rounding and `-0`, sorting, empty countries, date bounds, no input mutation |
| `prepare-data-validation.test.js` | 24 | Exported field lists and paths; invalid raw shapes throw clear, code-named errors |
| `prepare-data-io.test.js` | 22 | `roundTo`, `formatKilobytes`, `summarizeCompactDataset`, temp-dir `writeCompactDataset`, import guard for `main` |
| `format-number.test.js` | 15 | Grouping, fixed decimals, decimals clamping, numeric strings, invalid → `—` |
| `format-compact.test.js` | 12 | `8.27M`, `221.07K`, `984`, negatives, numeric strings, invalid → `—` |
| `format-date.test.js` | 16 | UTC medium/short styles, `Date` and timestamp inputs, invalid → `''`, no local-time drift |
| `format-utils.test.js` | 5 | `clamp` (reversed bounds, `NaN`) and `titleCaseWords` |
| `covid-data-catalog.test.js` | 16 | Defaults, `METRIC_GROUPS`, 12 unique metrics, cumulative flags, `getMetric`, `isAggregateCode`, `listCountries`, `getCountry` |
| `covid-data-validation.test.js` | 46 | `validateDataset` / `parseDataset` (row shape, real dates, ordering, optional meta), `findDateRange` fallbacks |
| `covid-data-series.test.js` | 14 | `getMetricSeries` (finite values, zeros kept, inclusive `from`/`to`, unsorted input), `getComparisonSeries`, `latestPoint` |
| `covid-data-stats.test.js` | 10 | `getLatestStats` (nulls, empty data, aggregates), `summarizeDataset` (counts, world, dates, malformed input) |
| `covid-data-ranking.test.js` | 9 | `rankCountries`: ordering, tie-breaks, latest valid point, aggregate exclusion, zeros, limits, continent filter |
| `covid-data-alignment.test.js` | 10 | `alignSeriesByThreshold`: anchors, 0-based UTC day math across leap day, skipped countries, custom thresholds/base metrics |
| `dataset-integrity.test.js` | 13 | Committed `public/data/covid-data.json`: size < 20 MB, meta, validation, 212 locations (210 + `OWID_KOS` + `OWID_WRL`), 50,959 rows, key order, sorted rows, ≤ 3 decimals, `HKG` empty, USA/World values, USA ranks, defaults, threshold anchors |

## UI suite (`tests/ui/`, 21 files, 243 tests)

Helpers: `fixture.js` builds a fresh deterministic 8-location dataset (7
countries — `USA`, `IND`, `ITA`, `GBR`, `FRA`, `BRA`, `NZL` — plus the `OWID_WRL`
aggregate; 12 daily rows, 2020-03-01 → 2020-03-12; some `null` values; New
Zealand never reaches 100 cases or deaths). `realFixture.js` reads and caches the
real `public/data/covid-data.json` for integration-style tests.

| File | Tests | Covers |
| --- | ---: | --- |
| `dashboard-load.test.js` | 8 | Loading panel first (also with `options.data`), fetch from `dataUrl` vs direct data, skip link and landmarks, hero/as-of badge/source, footer, initial options and sanitising |
| `kpi-cards.test.js` | 6 | Six cards, formatted USA figures, World totals, USA rank excluding World, missing USA/World fallbacks, metric independence |
| `line-chart.test.js` | 21 | SVG role/title/desc/axes/viewBox, lines and USA emphasis, legend latest values and dimming, tooltip hover/blur/No data/flip, keyboard navigation, metric change, aligned mode and death anchoring, omitted-country note and empty states, log scale filtering and empty state, chart data table |
| `ranking.test.js` | 12 | Ordering, bar widths, click-to-add, selected rows ignored, colour consistency, metric changes, per-million formatting, zeros, top 10 with empty selection, six-country limit, empty message |
| `countries.test.js` | 17 | Metric optgroups and changes, unknown ids ignored, mode and log controls, labels, add-country picker, add via button and select change, duplicates/unknowns rejected, chip removal and focus, USA chip, six-country limit, `setCountries` sanitising, Reset |
| `stats-table.test.js` | 7 | Columns/caption/headers, precision per metric, add/remove updates, em dashes for missing values, empty state, independence from chart metric, fallback to earlier valid value |
| `states.test.js` | 11 | Fetch rejection → error panel → Retry recovery, HTTP errors, invalid dataset, repeated failure, invalid `options.data`, JSON parse failure, `dataUrl` passed through, `destroy()` cleanup, no render after destroy, missing root, restart on same root |
| `a11y.test.js` | 9 | Landmarks and single `h1`, control labels, SVG/overlay/legend descriptions, ranking/chips/table semantics, live region, loading/error roles and Retry label, empty-selection states and recovery, CSS token/reduced-motion guards |
| `dashboard-flows.test.js` | 21 | Multi-step flows combining controller calls and UI: controller no-ops and announcements, six-country limit paths, chart re-render invariants, legend colour stability, metric/aligned omission sync, aligned/log empty states |
| `keyboard.test.js` | 5 | Focus moves to the new chip after ranking activation, focus stays on Add country, controls driven by change events, Escape/Home/End in the chart, programmatic overlay focus |
| `edge-datasets.test.js` | 5 | Minimal, aggregate-only, zero-value and single-country datasets: singular phrasing, disabled pickers, safe empty states |
| `chart-accessibility.test.js` | 6 | Chart live region names values on keyboard moves only, aligned-day wording, keyboard hint visibility, empty-selection reset button and its limits |
| `real-dataset-kpis.test.js` | 6 | Real snapshot: documented defaults, KPI figures, stats table, top-10 ranking, country picker options, sampled chart data table |
| `real-dataset-modes.test.js` | 5 | Real snapshot: metric changes, aligned thresholds and omitted countries, log scale, per-million display |
| `all-metrics.test.js` | 14 | Every one of the 12 metrics renders in chart, legend, ranking and table with consistent values |
| `per-million.test.js` | 4 | Per-million precision in ranking, tooltip, aligned mode and table |
| `theme.test.js` | 8 | `MAX_COUNTRIES`, USA colour, palette, `createCountryColorScale`, registry stability, `barColorFor` |
| `format-metric.test.js` | 11 | `formatMetricValue`, `formatMetricCompact`, `formatAxisTick`, `alignmentContext`, invalid inputs |
| `charts-unit.test.js` | 36 | `renderLineChart` and `renderLineChartTable` directly: empty/single-point/negative/log/pointer/flip/label edge cases, legend and live region, sampling and gaps, `renderRankingChart` zero/limit/colour/empty cases |
| `components-unit.test.js` | 24 | Controls sync/callbacks/disabled states, header/footer text, KPI helpers, stats-table fallback, chips, loading/error/empty panels |
| `styles-contract.test.js` | 7 | CSS source guards: tokens, breakpoints, focus/reduced-motion/print/forced-colors rules, overflow guards, stylesheet imports |

## Fixture strategy and determinism

- **UI fixture** (`createFixture()` in `tests/ui/fixture.js`) returns a fresh
  `{ meta, countries }` object each call so tests cannot leak mutations. Profiles
  are hand-written arrays for total cases, total deaths, smoothed new cases and
  smoothed new deaths; daily and per-million fields are derived.
- **Real dataset** enters UI tests only through `loadRealDataset()`
  (`tests/ui/realFixture.js`), cached per test file; core integrity tests read the
  same file directly. **Core fixtures** are small inline objects built per test.
- No test touches the network: fetch-failure tests replace `fetch` with
  `vi.stubGlobal('fetch', vi.fn(...))` and restore it in `afterEach` with
  `vi.unstubAllGlobals()` / `vi.restoreAllMocks()`. Dates are formatted in UTC, so
  strings match in any timezone. There are no arbitrary sleeps: loading tests
  resolve controlled promises and rendering after `await startDashboard(...)` is
  synchronous. Tests mount their own root and call `controller.destroy()`.

## jsdom caveats

- **No layout engine.** `getBoundingClientRect()` returns zeros and `getBBox`,
  `getComputedTextLength` and `ResizeObserver` are unavailable. Charts position
  everything from viewBox coordinates; the line chart's pointer conversion falls
  back to raw client coordinates when the SVG reports zero size. Tests dispatch
  `new MouseEvent('mousemove', { clientX, clientY, bubbles: true })` on the
  overlay and assert tooltip DOM text/classes rather than pixels.
- **CSS is not applied** (`css: false`), so colours, focus rings and contrast
  cannot be verified by rendering tests; the stylesheet contract tests read the
  CSS source as text, and visual checks belong in a browser.
- **Re-renders replace DOM nodes.** After changing a control, re-query elements
  from `root`; chips and panels are recreated on each state change.
  `element.focus()` and `document.activeElement` work, which is how the
  post-removal and post-ranking focus hand-offs are tested.

## Adding tests

1. Put pure logic tests in `tests/core/<module>.test.js` and dashboard/chart
   tests in `tests/ui/<area>.test.js`; the `tests/**/*.test.js` glob picks them up.
2. For dashboard tests, `await startDashboard(root, { data: createFixture() })`,
   interact through the DOM, then call `controller.destroy()`.
3. Prefer user-visible queries and the stable hooks in
   [ARCHITECTURE.md](ARCHITECTURE.md) (`#metric-select`, `#add-country-btn`,
   `[data-chart-overlay]`, `[data-code]`, `[data-chart-tooltip]`). Dispatch real
   events (`change`, `click`, `mousemove`, `keydown`) when testing controls.
4. If you intentionally change the snapshot or prepared dataset, update
   `dataset-integrity.test.js`, the `real-dataset-*.test.js` files and the quoted
   numbers in the docs together.
5. Run `npm test` and `npm run build` before opening a pull request.

## Browser smoke test

`npm run smoke` (`scripts/smoke.mjs`) is an optional end-to-end check of the
production build. It serves `dist/` locally and drives a headless
Chrome/Chromium-based browser through the dashboard, verifying 15 checks:
snapshot loading and the "As of Oct 21, 2020" badge, six KPI cards, the default
USA/IND/ITA comparison lines, the labelled chart SVG, changing the metric,
adding a country, the "Since 100 cases" mode, log scale, reset, ten ranking
bars, three rows in the stats table, a chart tooltip on hover, no mobile
horizontal overflow at 390 px, and no uncaught page exceptions or console
errors. Run `npm run build` first. If no supported browser is found the script
prints a skip message and exits 0; set `CHROME_PATH` to point at a specific
browser binary.

## Continuous integration and deployment

- `.github/workflows/ci.yml` runs `npm ci`, `npm test` and `npm run build` on
  Node.js 22 for pushes to `master` and pull requests.
- `.github/workflows/deploy.yml` builds the dashboard and deploys `dist/` to
  GitHub Pages on pushes to `master` (or manual workflow dispatch).
