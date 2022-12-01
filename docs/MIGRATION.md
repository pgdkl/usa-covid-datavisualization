# Migration: from one D3 v3 page to the rebuilt dashboard

The original project (October 2020) was a single `index.html` that loaded D3 v3
from a CDN and drew three charts straight from the 40 MB OWID snapshot. This
release rebuilds it as a Vite + D3 v7 static dashboard while keeping the original
question, data and spirit intact.

## What the original looked like

- `index.html` (~300 lines): inline `<style>`, one `<script src="https://d3js.org/d3.v3.js">`,
  and an inline script that fetched `owid-covid-data.json` with `d3.json`.
- `favicon.ico`, `owid-covid-data.json` (40,310,902 bytes) and a one-line
  README on the separate `main` branch: *"This is d3.js project where I use the
  COVID-19 world data and observe how well the USA is handling the global
  pandemic compared to other countries."*
- A `<select>` listing all 212 OWID locations (plus a "Please select a value"
  option). Choosing a country re-rendered the charts for `["USA", <country>]`;
  clearing the select fell back to `["NPL", "IND", "ITA"]` with USA prepended.
- Three stacked SVG charts drawn on every render: **Number of New Cases**,
  **Number of Total Deaths** and **Number of New Deaths**. Each was an
  860 × 400 chart built by a local `d3_xy_chart()` closure with D3 v3
  (`d3.scale.linear`, `d3.svg.axis`, `d3.svg.line` with `basis` interpolation,
  `d3.scale.category10`), gridlines, and end-of-line labels showing location
  codes.

## Problems with the original

| Issue | Effect |
| --- | --- |
| `date.getTime() === NaN` and `parseFloat(yval) === NaN` | Always `false` (nothing equals `NaN`), so the intended date guard never worked; only the `(yval !== 0 && !yval)` clause actually filtered missing values. |
| Hardcoded `allGroup = ["USA", "IND", "ITA", "LBN", "NPL"]` inside the JSON callback | Dead code that obscured which countries were really compared (the default was `NPL`, `IND`, `ITA` + USA). |
| Labels used raw location codes (`USA`, `NPL`) | Less readable than the dataset's `location` names. |
| `innerHTML = ""` on every change | Rebuilt all three SVGs from scratch, with no state, tooltip, legend or transition. |
| Fixed 860 px SVG width | Charts overflowed or shrank awkwardly on phones and narrow windows. |
| One copy of `d3_xy_chart()` but three near-identical render calls | Only three hardcoded metrics, no way to choose another metric or compare more than two countries. |
| Entire 40 MB snapshot downloaded and parsed in the browser | Slow first load, especially on mobile connections. |
| D3 v3 from a CDN | Required network access to a third-party script; v3's API was superseded in v4–v7. |
| No loading, error or empty states, no tests, no build step | A failed fetch left a blank page; regressions could not be caught automatically. |

## What the rebuild replaces

| Original | Rebuilt |
| --- | --- |
| Single `index.html` with inline CSS/JS | `index.html` + `src/main.js` + `src/app.js`, styles in `src/styles/*.css`, charts in `src/charts/`, components in `src/components/`, pure library in `src/lib/` |
| D3 v3 via CDN | D3 v7 (`^7.9.0`) installed from npm and bundled by Vite 6 |
| `owid-covid-data.json` fetched at runtime | `scripts/prepare-data.mjs` produces the compact `public/data/covid-data.json` (~16 MB, 50,959 rows) which the app fetches once |
| 3 hardcoded charts | One multi-line comparison chart with 12 selectable metrics, timeline and aligned modes, linear/log scales, legend, tooltip and end labels; plus a ranking bar chart and a stats table |
| `["NPL","IND","ITA"]` + USA, or USA + one selected country | Up to 6 freely chosen countries, default `USA`, `IND`, `ITA`, with removable chips, an add-country picker and Reset |
| Hand-rolled `=== NaN` filter | Prepared data contains only finite numbers; `getMetricSeries` skips missing metric values while keeping zeros |
| No feedback states | Loading panel, error panel with Retry, empty states when no country is selected |
| No tests, no docs | Vitest + jsdom suites for core logic and UI, plus this `docs/` set |

## What was preserved

- **The question**: how the USA compares with other countries during the
  pandemic, with the USA as the focus of the KPI cards and highlighted in charts
  and rankings.
- **The metrics**: "new cases", "total deaths" and "new deaths" from the original
  three charts are all still available (`new_cases`, `total_deaths`,
  `new_deaths`), alongside smoothed, total-cases and per-million variants. The
  default view now shows the 7-day average of new cases instead of raw daily
  counts, with the USA, India and Italy selected.
- **The data**: the original `owid-covid-data.json` snapshot is kept untouched at
  the repository root as the pipeline input and source of truth; the same
  2019-12-31 → 2020-10-21 range, 212 locations and headline values
  (USA 8,273,304 cases / 221,066 deaths on 2020-10-21) are covered by tests.
- **D3-rendered SVG charts**, static hosting with no backend, and the
  "USA vs others" comparison framing.
- **`favicon.ico`** (served from `public/`) and the original README sentence,
  which now opens the expanded README.

## What was kept, moved or removed

| Path | Status |
| --- | --- |
| `owid-covid-data.json` | Kept untouched at the repository root as the pipeline input (not fetched by the page, not copied into `dist/`). |
| `index.html` | Replaced with the Vite entry page (`#app`, module script, meta tags, `<noscript>` message). |
| `favicon.ico` | Kept; served via `public/favicon.ico`. |
| Inline `<style>` block | Removed; replaced by `src/styles/base.css`, `layout.css`, `components.css`, `charts.css`. |
| Inline script and `d3_xy_chart()` | Removed; replaced by the modular `src/app.js` + `src/charts/*` + `src/components/*` + `src/lib/*` code. |
| CDN D3 v3 `<script>` tag | Removed; D3 v7 is a local npm dependency. |
| `README.md` | Expanded from the one-line description (the old `main` branch README is left as it was). |
| New | `package.json`, `vite.config.js`, `public/data/covid-data.json`, `scripts/`, `src/`, `tests/`, `docs/`, `CONTRIBUTING.md`, `NOTICE`. |

## Behaviour differences to be aware of

- Selecting a country no longer replaces the current comparison; it **adds** a
  country (up to 6) and selected countries are removed with chip buttons.
- The default comparison is `USA`, `IND`, `ITA` (no Nepal by default, though it
  can be added from the picker).
- "Since 100 cases/deaths" aligns countries to the day each crossed the
  threshold, and log scale is available for metrics spanning several orders of
  magnitude.
- End labels use full location names and values, not codes, and the colors are a
  fixed country palette rather than `category10` by position.
