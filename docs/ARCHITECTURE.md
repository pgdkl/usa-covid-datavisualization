# Architecture

The dashboard is a static single-page app built with Vite 6 and D3 v7. A Node
script prepares one compact JSON file; the browser loads that file once and
renders every view from a pure data library. There is no backend, router or
client-side framework.

## Repository layout

```text
.
├── index.html                  Vite entry page (#app, meta tags, module script)
├── owid-covid-data.json        Original 40 MB OWID snapshot (build-time input, untouched)
├── public/
│   ├── favicon.ico
│   └── data/covid-data.json    Generated compact dataset (~16 MB, committed)
├── scripts/
│   ├── prepare-data.mjs        Raw snapshot → compact dataset
│   └── check.sh                One-shot project checks (npm run check)
├── src/
│   ├── main.js                 Calls startDashboard(document.getElementById('app'))
│   ├── app.js                  State, loading/error handling, controller, layout shell
│   ├── lib/                    Pure data + formatting layer (no DOM)
│   │   ├── covidData.js
│   │   └── format.js
│   ├── charts/                 D3 v7 renderers
│   │   ├── theme.js            Palette, country colours, MAX_COUNTRIES
│   │   ├── lineChart.js        Comparison line chart (timeline / aligned, linear / log)
│   │   └── barChart.js         Top-10 ranking list with click-to-add
│   ├── components/             DOM building blocks (plain DOM + textContent)
│   │   ├── header.js           Hero, "as of" badge, source note, coverage facts
│   │   ├── footer.js           About + data notes
│   │   ├── kpiCards.js         USA KPIs, World totals, USA rank
│   │   ├── controls.js         Metric, add-country, mode, log switch, reset
│   │   ├── countryChips.js     Selected countries with remove buttons
│   │   ├── statsTable.js       Latest statistics table for selected countries
│   │   ├── lineChartTable.js   Collapsible "View chart data as table"
│   │   ├── formatMetric.js     Metric-aware value/tick formatting
│   │   └── states.js           Loading, error and empty-state panels
│   └── styles/                 base.css, layout.css, components.css, charts.css
├── tests/
│   ├── setup.js                Clears document.body after each test
│   ├── core/                   Library, prepare-script, formatter, snapshot tests (14 files, 221 tests)
│   └── ui/                     Dashboard flows, keyboard/a11y, real-dataset and unit tests in jsdom
│                               (21 files, 243 tests) with fixture.js and realFixture.js helpers
└── docs/                       This documentation set
```

## Module map

| Module | Responsibility | Key exports |
| --- | --- | --- |
| `scripts/prepare-data.mjs` | Validate the raw OWID shape, keep 8 metadata and 12 metric fields, drop non-finite values, round to 3 decimals, sort rows, write minified JSON | `buildCompactDataset`, `writeCompactDataset`, `summarizeCompactDataset`, `roundTo`, `OUTPUT_FIELDS`, `COUNTRY_META_FIELDS`, `main` |
| `src/lib/covidData.js` | Single source of truth for metrics, defaults, validation and every data query used by the UI | `METRICS`, `METRIC_GROUPS`, `DEFAULT_COUNTRIES`, `DEFAULT_METRIC`, `validateDataset`, `parseDataset`, `getMetricSeries`, `getComparisonSeries`, `getLatestStats`, `rankCountries`, `summarizeDataset`, `alignSeriesByThreshold` |
| `src/lib/format.js` | Locale-aware, defensive formatting with `Intl` | `formatNumber`, `formatCompact`, `formatDate`, `clamp`, `titleCaseWords` |
| `src/charts/theme.js` | Shared visual constants and stateful country→colour registry so a country keeps its colour while others change | `MAX_COUNTRIES` (6), `USA_COLOR`, `SERIES_PALETTE`, `createCountryColorScale`, `createColorRegistry`, `barColorFor` |
| `src/charts/lineChart.js` | Responsive SVG comparison chart with legend, tooltip, keyboard navigation, screen-reader live region and empty states | `renderLineChart(container, options)` |
| `src/charts/barChart.js` | Ranked `<ol>` of top countries; each row is a button that adds the country to the comparison | `renderRankingChart(container, options)` |
| `src/components/*` | Build DOM sections with `textContent`, update copy and labels, call back into the controller | `renderHero`, `renderFooter`, `renderKpiCards`, `createControls`, `renderCountryChips`, `renderStatsTable` (accepts `rows` or `dataset` + `codes`), `renderLineChartTable`, `createEmptyState`, `renderLoadingState`, `renderErrorState` |
| `src/components/formatMetric.js` | Metric-aware formatting for UI values, ticks and alignment context | `formatMetricValue`, `formatMetricCompact`, `formatAxisTick`, `alignmentContext` |
| `src/app.js` | Import styles, own state, load/validate data, build the shell, re-render on every change, expose the controller | `startDashboard(root, options)` |
| `src/main.js` | Browser bootstrap: start the dashboard in `#app` and log unexpected startup errors | – |
| `src/styles/*.css` | Design tokens, responsive shell, component and chart styling | Imported by `app.js` |

## Data flow

```text
owid-covid-data.json (repo root, ~40 MB)
        │  scripts/prepare-data.mjs  (buildCompactDataset, roundTo, sort)
        ▼
public/data/covid-data.json (~16 MB, { meta, countries })
        │  Vite copies public/ → dist/ unchanged
        ▼
startDashboard(root, { dataUrl = './data/covid-data.json' })
        │  loading panel → fetch(url) → response.json() → parseDataset()
        ▼
app state { status, data, countries, metric, mode, scale }
        │  applyState()
        ├── controls.update(state)                → metric, add-country, mode, log switch, reset
        ├── renderCountryChips()                  → chips with remove buttons
        ├── getComparisonSeries() / alignSeriesByThreshold()
        │     └── renderLineChart() + renderLineChartTable()
        ├── rankCountries(dataset, metric, 10)    → renderRankingChart()
        └── getLatestStats(dataset, countries)    → renderStatsTable()
```

Static sections (hero, KPI cards, footer) are rendered once per successful load.
`applyState()` re-renders only the state-dependent parts and writes an
announcement into the visually hidden `#live-region` when a change needs to be
spoken. Data is fetched with the global `fetch` API and validated by
`parseDataset` before anything is drawn.

## State and controller

`startDashboard(root, options = {})` accepts `data`, `dataUrl`,
`initialCountries`, `initialMetric`, `initialMode` (`'timeline' | 'aligned'`)
and `initialScale` (`'linear' | 'log'`). It renders the loading panel
synchronously, then resolves to a controller:

| Method | Behaviour |
| --- | --- |
| `getState()` | `{ status, countries, metric, mode, scale }` — a copy, safe to read at any time |
| `setCountries(codes)` | Sanitises input: drops non-strings, duplicates, unknown codes and anything past 6; empty array is allowed |
| `setMetric(id)` | Ignores unknown ids and no-op changes; updates chart and ranking |
| `setMode(mode)` | Switches between `timeline` and `aligned`; re-renders chart, note and data table |
| `setScale(scale)` | Switches between `linear` and `log` |
| `addCountry(code)` / `removeCountry(code)` | Used by controls, chips and ranking rows; enforces the 6-country limit and returns focus after chip removal |
| `reset()` | Restores default countries (`USA`, `IND`, `ITA`), `new_cases_smoothed`, `timeline`, `linear` |
| `destroy()` | Marks the controller destroyed, invalidates in-flight loads, deletes `root.dataset.status` and empties `root` |

State is in memory only — nothing is persisted to storage or the URL. Load
failures re-render the root with an error panel whose Retry button calls the
loader again; a `loadToken` guards against stale async responses after Retry or
`destroy()`. Empty country selection is valid: the chart, its data table and the
stats table show empty states while the ranking keeps showing the global top 10.

## Key DOM hooks

`#app` (mount) → `.dashboard` with `data-status="ready"`, `a.skip-link`,
`header.hero`, `main#main-content`, `footer.site-footer`, `#live-region`.
Inside `main`: KPI section, `#line-chart` card (with `#controls-mount`,
`#chips-mount`, `#chart-note`, `#line-chart-table`), `#ranking-chart` card and
`#stats-table` card. Controls use stable ids `#metric-select`,
`#country-select`, `#add-country-btn`, `#mode-timeline`, `#mode-aligned`,
`#log-toggle`, `#reset-btn`. Tests and styles rely on these hooks.

## Design principles

- **Pure data layer.** `src/lib/` never touches the DOM and has no side effects.
  Every number shown on screen comes from those functions, which is why the
  same logic can be tested in Node without a browser.
- **Single source of truth.** Metric ids, labels, groups and the defaults live
  in `METRICS` / `METRIC_GROUPS`; formatting lives in `format.js`; colours and
  `MAX_COUNTRIES` live in `charts/theme.js`. Nothing else hardcodes them.
- **Static, no backend.** The build output is HTML + hashed assets + one JSON
  file. No API keys, environment variables or runtime server processes.
- **Safe DOM construction.** Elements are created with `createElement` or D3
  and filled with `textContent`; dataset strings are never parsed as HTML.
- **Graceful degradation.** Missing metrics, empty selections, unreached
  thresholds, all-non-positive log series and failed fetches each have an
  explicit state or message instead of `NaN` or a blank area.
- **Accessible by default.** Semantic landmarks, labelled controls, polite live
  regions (page-level and per-chart), a focusable chart overlay with keyboard
  navigation and tabular alternatives are part of the components, not add-ons.
  The 21-file UI suite mixes full-dashboard flow tests with unit tests for
  charts, components and the stylesheet contract (464 tests in total with core).
