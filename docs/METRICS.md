# Metrics

The dashboard exposes **12 metrics** through a single catalog in
`src/lib/covidData.js`. Every metric id is also the row field name in
`public/data/covid-data.json`, so charts, rankings, KPI values and tables all
read from the same definitions.

## Catalog (`METRICS`)

Metrics are grouped by `METRIC_GROUPS`, in this order:

| Group id | Label | Purpose |
| --- | --- | --- |
| `cases` | Cases | Confirmed case counts |
| `deaths` | Deaths | Confirmed death counts |
| `rates` | Per million | Counts normalised by population |

| # | id | Label | Short label | Description | Group | Cumulative |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `new_cases` | New cases | New cases | Daily confirmed cases reported | `cases` | no |
| 2 | `new_cases_smoothed` | New cases, 7-day average | 7-day avg | Seven-day rolling average of daily confirmed cases | `cases` | no |
| 3 | `total_cases` | Total cases | Total cases | Cumulative confirmed cases since the start of the outbreak | `cases` | **yes** |
| 4 | `new_deaths` | New deaths | New deaths | Daily confirmed deaths reported | `deaths` | no |
| 5 | `new_deaths_smoothed` | New deaths, 7-day average | 7-day avg | Seven-day rolling average of daily confirmed deaths | `deaths` | no |
| 6 | `total_deaths` | Total deaths | Total deaths | Cumulative confirmed deaths since the start of the outbreak | `deaths` | **yes** |
| 7 | `new_cases_per_million` | New cases per million | New cases / M | Daily confirmed cases per million people | `rates` | no |
| 8 | `new_cases_smoothed_per_million` | New cases per million, 7-day average | 7-day avg / M | Seven-day rolling average of daily cases per million people | `rates` | no |
| 9 | `total_cases_per_million` | Total cases per million | Total cases / M | Cumulative confirmed cases per million people | `rates` | **yes** |
| 10 | `new_deaths_per_million` | New deaths per million | New deaths / M | Daily confirmed deaths per million people | `rates` | no |
| 11 | `new_deaths_smoothed_per_million` | New deaths per million, 7-day average | 7-day avg / M | Seven-day rolling average of daily deaths per million people | `rates` | no |
| 12 | `total_deaths_per_million` | Total deaths per million | Total deaths / M | Cumulative confirmed deaths per million people | `rates` | **yes** |

Each definition has exactly `{ id, label, shortLabel, description, group,
cumulative }`. `getMetric(id)` returns the matching definition or `undefined`.

## Defaults

| Constant | Value | Where it is used |
| --- | --- | --- |
| `DEFAULT_COUNTRIES` | `['USA', 'IND', 'ITA']` | Initial comparison and Reset |
| `DEFAULT_METRIC` | `new_cases_smoothed` | Initial main chart metric and Reset |

The default metric is the 7-day average of new cases because daily reporting in
the snapshot has strong day-of-week swings; the smoothed line is easier to read.

## How the selected metric drives the dashboard

- **Metric selector** — a `<select>` grouped with `<optgroup>` by
  `METRIC_GROUPS`. Changing it updates the app state and re-renders the
  comparison line chart and the ranking bar chart.
- **Comparison line chart** — plots the selected metric for the chosen
  countries via `getMetricSeries` / `getComparisonSeries` (or
  `alignSeriesByThreshold` in "Since 100 cases" mode).
- **Ranking bar chart** — ranks non-aggregate countries by their latest valid
  value of the selected metric (`rankCountries(dataset, metricId, { limit: 10 })`),
  so totals, daily values and per-million rates all work without special cases.
- **Aligned mode anchor** — thresholds always use cumulative counts, not the
  plotted metric: if the selected metric id contains `deaths` the anchor metric
  is `total_deaths`, otherwise `total_cases`, with `threshold: 100`. For
  per-million metrics this still means "day the country reached 100 total cases
  (or deaths)".
- **KPI cards and stats table** — fixed headline columns (total cases, total
  deaths, 7-day averages, per-million totals) from `getLatestStats`; they do not
  change with the metric selector.

## Missing values and zeros

- `getMetricSeries` and `latestPoint` keep only finite numbers. `0` is a valid
  data point and is plotted and ranked like any other value.
- Rows where a metric is missing are skipped rather than interpolated, so a
  line may start later than 2019-12-31 (for example smoothed series begin once
  the 7-day window is available, and `USA` has no `total_deaths` until
  2020-03-01).
- If a country has no valid value for a metric, it is omitted from the ranking
  (which is why total-deaths rankings cover 189 countries while total-cases
  rankings cover 209) and contributes an empty series to the chart.
- Negative values can occur in raw daily counts (reporting corrections); they
  are kept in the data. On a log scale only strictly positive values are
  plotted (see [CHARTS.md](CHARTS.md)).

## Formatting helpers (`src/lib/format.js`)

| Function | Behaviour | Examples |
| --- | --- | --- |
| `formatNumber(value, { decimals = 0 })` | `en-US` grouping, fixed fraction digits (0–20, truncated and clamped); numeric strings accepted; invalid → `—` | `8,273,304`; `59,513`; with `{ decimals: 1 }`: `59,512.9`; `formatNumber(null)` → `—` |
| `formatCompact(value)` | Compact notation, up to 2 fraction digits; invalid → `—` | `8.27M`; `221.07K`; `984`; `40.86M`; `-1.23K` |
| `formatDate(value, style = 'medium')` | UTC date formatting for ISO strings or `Date`; `medium` → `Oct 21, 2020`, `short` → `Oct 21`; invalid → `''` | `formatDate('2020-10-21')` → `Oct 21, 2020` |
| `clamp(value, min, max)` | Constrain to an inclusive range; bounds may be given in either order; non-numeric → lower bound | `clamp(5, 0, 3)` → `3`; `clamp(NaN, 2, 8)` → `2` |
| `titleCaseWords(text)` | Capitalises words, including after `-` and `/`; non-string → `''` | `new cases per million` → `New Cases Per Million` |

Formatters are pure, never return `NaN`, and cache their `Intl` formatter
instances. Charts use `formatCompact` for axis ticks and end labels, KPI cards
and tables use `formatNumber` (with decimals where useful), and tooltips and
date badges use `formatDate`.

## Adding or changing a metric

1. Make sure the field exists in the prepared data: add it to `OUTPUT_FIELDS`
   in `scripts/prepare-data.mjs`, re-run `npm run data:prepare`, and update
   `docs/DATA_PIPELINE.md` / `docs/DATA_DICTIONARY.md`.
2. Add a `METRICS` entry with a unique id, labels, one-line description, group
   and cumulative flag; append it in the order it should appear in the selector.
3. If it belongs to a new group, add that group to `METRIC_GROUPS` (the catalog
   tests assert every metric's group exists and that only the four cumulative
   totals are marked `cumulative: true`).
4. Update `tests/core/covid-data-catalog.test.js` and the integrity test
   expectations, then run `npm test`.
5. Mention the metric in this file and in the README summary.
