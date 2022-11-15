# Charts and tables

The dashboard has one comparison line chart, one ranking list, one statistics
table and a collapsible copy of the chart's data. All read from the pure library
in `src/lib/` and share the country colours from `src/charts/theme.js`. For
interaction see [USAGE.md](USAGE.md); for aligned-mode maths see
[METRICS.md](METRICS.md).

## Comparison line chart (`src/charts/lineChart.js`)

`renderLineChart(container, { series, metric, mode, scale, colorScale, unit,
threshold, emptyMessage, onReset, emptyActionLabel })` draws a responsive SVG
(`viewBox="0 0 860 420"`, `width: 100%`, `preserveAspectRatio="xMidYMid meet"`).
Margins are 26 top, 26 right, 58 bottom and 66 left (768 × 336 plot area). Lines
use `d3.curveMonotoneX`; each series ends in a filled dot at its last plotted
point (radius 4.5 px for the USA, 3.5 px for others).

### X axis: two modes

- **`timeline` ("Over time")** — `d3.scaleUtc` across the series' dates, about 6
  UTC ticks formatted like `Oct 21` (`formatDate(value, 'short')`), label `Date`.
- **`aligned` ("Since 100 cases")** — `d3.scaleLinear` over day offsets from each
  country's start day, up to 6 integer ticks, label `Days since 100 cases`
  or `Days since 100 deaths`.

In aligned mode the app calls `alignSeriesByThreshold(dataset, countries, metric,
{ baseMetric, threshold: 100 })`: the anchor metric is `total_deaths` when the
selected metric id contains `deaths`, otherwise `total_cases` (per-million
metrics still align to 100 total cases/deaths). Day 0 is the first date the anchor
metric is ≥ 100; values are the selected metric from that date onward as whole
UTC day offsets. Countries that never reach the threshold are omitted and named
in the note under the controls: *"Not shown: New Zealand has not reached 100
cases in this dataset, so it is left out of this view."* If none reach it, the
chart shows an empty state with a matching message.

### Y axis: linear and log scales

- **Linear** (default): domain `min(0, smallest value)` … `max(0, largest value)`,
  expanded with `.nice(5)`; six ticks formatted by `formatAxisTick` (compact
  notation for values ≥ 10,000 or below 1, else grouped integers or one decimal).
  Negative values from reporting corrections are plotted normally.
- **Log**: `d3.scaleLog` over the smallest to largest **strictly positive** value
  (widened to `[low / 2, high * 1.6]` if all positive values are equal). Zero and
  negative points are excluded from domain, paths, end markers, hover dots and
  tooltip values — never clamped to a floor. A country with no positive values
  is listed in the legend as `not on log scale`; if no series has one, the chart
  shows *"No positive values for a log scale"*. Ticks come from `scale.ticks(5)`
  and the y-axis label gains ` (log scale)`.

Flat or single-point series are handled by widening the domain (linear: +1;
aligned x: one extra day; timeline x: one day either side).

### Colours

The **USA is always `#c8102e`** (`USA_COLOR`) in the line, legend swatch, end
marker, chips, stats table and ranking bars, with a heavier line (3.1 vs 2.4 px)
via `.series--usa`. Other selected countries take colours from `SERIES_PALETTE`
(`#1d4ed8`, `#0f766e`, `#b45309`, `#7c3aed`, `#15803d`, `#9d174d`) through
`createColorRegistry()`, which remembers assignments while countries are added or
removed so each keeps its colour. Ranking-only rows use neutral blue `#3b6fd4`.

### Legend

An HTML `div.chart-legend[data-legend]` (`role="group"`, label "Legend: highlight
a country") sits above the SVG. Each series is a real `<button>` with a colour
swatch, location name and latest plotted value (or `not on log scale`); hovering
or focusing one dims the other lines and legend items (`.is-dimmed`), and
leaving restores them. The legend does not hide series — removal happens
through the country chips.

### Tooltip, hover layer and keyboard

A transparent `rect.chart-overlay[data-chart-overlay]` covers the plot and the
whole SVG also listens for pointer movement. On `mousemove`, `touchstart` or
`touchmove` the pointer is converted to viewBox coordinates using
`getBoundingClientRect()` when the browser reports a non-zero size and raw client
coordinates otherwise (so jsdom tests work), then snapped to the nearest x key
(date or day). A dashed guide line and one dot per available series are drawn,
and `div.chart-tooltip[role="tooltip"]` shows a title — `Oct 21, 2020` or
`Day 12 since 100 cases` — plus one row per country with its swatch, name and
formatted value, or `No data` when missing (zero/negative values on a log scale
are styled as missing too). Aligned mode adds *"Day 0 = the date each country
reached 100 cases."* The tooltip is positioned as a percentage of the viewBox
near the pointer and flips left (`.chart-tooltip--flip`) past 62% of the plot
width; `mouseleave`, blur and `Escape` hide it.

Crowded text at line ends is avoided: the legend carries each country's latest
value and each line ends in a coloured dot. The overlay is focusable
(`tabindex="0"`, `role="img"`, descriptive `aria-label`); focusing it shows the
current point (or the first), `ArrowLeft`/`ArrowRight` step one date,
`PageUp`/`PageDown` step seven, `Home`/`End` jump to the ends and `Escape` hides
the tooltip. Keyboard-opened tooltips add the hint "Use ← and → to move between
dates; Esc to close." (or "days" in aligned mode), and each keyboard move writes
the date/day and values into a visually hidden polite live region
(`.chart-sr-status[data-chart-status]`). The SVG has `role="img"`, an
`aria-label` naming metric, mode, countries and log scale, plus `<title>` and
`<desc>` referenced by `aria-describedby`.

### Empty states

- No usable series or no countries selected → `.chart-empty`
  (`data-empty="chart-empty"`, `role="status"`) titled "No data to plot". For an
  empty selection the app passes `onReset`, adding a **"Reset to default
  comparison"** button (`button.empty-action[data-empty-action="reset"]`).
- Log scale with no positive values → `data-empty="chart-log-empty"` ("No positive
  values for a log scale"); no country reaching the threshold in aligned mode →
  "No data to plot" with an explanation. Neither adds a reset button.

## Ranking bar chart (`src/charts/barChart.js`)

`renderRankingChart(container, { rows, metric, onAddCountry, selectedCodes,
colorScale, atLimit })` renders the top 10 rows from
`rankCountries(dataset, metricId, { limit: 10 })`: latest valid value per
non-aggregate country, descending, ties broken by location name.

- Rows form a semantic `<ol class="rank-list">` labelled e.g. "Top 10 countries
  ranked by new cases, 7-day average (latest value)"; each row is a
  `<button class="rank-row">` (`data-code`, `data-rank`, `data-value`,
  `data-selected`) showing rank (`#1`), country name, a bar, the formatted value
  and an action hint (`+ Add` or `In chart`).
- Bar widths are relative to the largest value: positive values get
  `max(2%, value / max × 100%)`; zero or negative values get no width. Bars are
  scaled CSS spans inside each row, not a separate SVG axis.
- Rows already in the comparison are `disabled`; at six selected countries rows
  stay visible but activating one announces the limit instead of adding.
- Activating an available row calls `onAddCountry(code)`. USA rows use the red
  accent, selected rows their series colour, others neutral blue. A footnote
  notes that the latest available value per country is shown and the World
  aggregate is not ranked; empty rankings show a `ranking-empty` message.

## Statistics table (`src/components/statsTable.js`)

`renderStatsTable(container, { rows, colorScale })` renders `getLatestStats`
rows in selection order (it can also resolve `dataset` + `codes` itself; the app
passes `rows`). Columns: **Country** (row header with swatch), **Total cases**,
**Total deaths**, **New cases (7-day avg)**, **New deaths (7-day avg)**, **Cases
/ million**, **Deaths / million**, **Population**. Numeric cells are
right-aligned and tabular (`.num`); values use `formatMetricValue` (whole counts,
one or two decimals for per-million rates) and missing values render as `—` with
`.is-missing`. The table has a visually hidden `<caption>`, `scope="col"`/`"row"`
headers, an `overflow-x: auto` wrapper, and a `.is-usa` row; an empty selection
shows an empty state.

## Chart data table (`src/components/lineChartTable.js`)

Below the line chart, `<details class="chart-data-details">` with summary
**"View chart data as table"** gives the series as a table: country columns with
swatches and a first column of full dates or `Day N (Mon D)` in aligned mode,
formatted like the chart with `—` for gaps. At most 60 rows are shown (evenly
spaced keys sampled, first and last kept; the caption says "Sampled chart data
(60 of 296 points) …" when sampled). The table is removed when nothing is plotted.

## Interpretation caveats

Aligned lines start at day 0 by definition, but the calendar date at day *N*
differs between countries. A straight-looking stretch on a cumulative metric does
not mean the outbreak stopped — check daily or 7-day-average views. Log charts
show proportional change and drop zero/negative values by design. Missing
reporting days create gaps, not interpolated values. The data is a fixed snapshot
ending 2020-10-21; see [LIMITATIONS_AND_ETHICS.md](LIMITATIONS_AND_ETHICS.md).
