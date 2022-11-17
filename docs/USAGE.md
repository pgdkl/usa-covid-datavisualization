# How to use the dashboard

This guide walks through what is on the page and how to read it. The dashboard
is frozen on the Our World in Data snapshot that ends **October 21, 2020**, so
every number below is "as of 2020-10-21" rather than today's figures.

## Opening the dashboard

- **Locally while developing:** `npm run dev`, then open
  `http://localhost:5173`. The page first shows a "Loading COVID-19 data…"
  panel while it downloads and validates `data/covid-data.json`.
- **From a production build:** deploy `dist/` (see [DEPLOYMENT.md](DEPLOYMENT.md))
  or run `npm run preview`.
- If loading fails, an error panel explains what went wrong and offers a
  **Retry** button.

## What is on the page

1. **Header / hero** — the question *"How is the USA handling COVID-19?"*, a
   short explanation, an **"As of Oct 21, 2020"** badge, coverage facts (210
   countries and territories, 50,959 daily records, 2 aggregates) and the source
   note: Our World in Data COVID-19 dataset — a fixed demo snapshot, not live
   data. A "Skip to the charts" link appears on keyboard focus.
2. **KPI cards** — six cards giving the USA snapshot at a glance:

   | Card | Snapshot value | Note under the value |
   | --- | --- | --- |
   | Total cases (USA) | 8,273,304 | Cumulative confirmed cases · as of Oct 21, 2020 · 8.27M |
   | Total deaths (USA) | 221,066 | Cumulative confirmed deaths · as of Oct 21, 2020 · 221.07K |
   | New cases, 7-day average (USA) | 59,513 | Average daily cases reported · Oct 21, 2020 |
   | Cases per million (USA) | 24,994.7 | Deaths per million: 667.9 · as of Oct 21, 2020 |
   | World total cases | 40,856,197 | World deaths: 1,125,756 · as of Oct 21, 2020 |
   | USA rank by total cases | #1 | of 209 countries and territories ranked by total cases |

   The KPI cards always describe the snapshot, so they stay the same when you
   change the metric or compare other countries.
3. **Compare countries card** — metric selector, country controls, mode and
   scale toggles, selected-country chips, the comparison line chart and a
   collapsible data table.
4. **Top 10 countries card** — ranking by the latest value of your selected
   metric. Click a row to add that country to your comparison.
5. **Latest statistics card** — a table of the selected countries' latest total
   cases, total deaths, 7-day averages, per-million totals and population.
6. **Footer** — about text, data notes and source credit.

## Controls, left to right

- **Metric** (`#metric-select`) — 12 metrics in three `<optgroup>` sections:
  *Cases* (new cases, 7-day average new cases, total cases), *Deaths* (new
  deaths, 7-day average new deaths, total deaths) and *Per million* (the six
  per-million variants). The description under the select updates with your
  choice. Changing the metric updates the main chart, its data table, the chart
  headings and the Top 10 ranking. The default is **New cases, 7-day average**.
- **Add a country** (`#country-select` + **Add country**) — lists the 210
  non-aggregate countries alphabetically. Choosing one adds it immediately; the
  button adds whichever country is currently shown. The hint below counts your
  selection ("Up to 6 countries can be compared at once (3 of 6 selected).").
  At six countries the picker and button are disabled and the hint says the
  limit is reached.
- **Comparing chips** — one chip per selected country with its colour swatch
  and a `×` button labelled "Remove <country> from the comparison". Removing
  the last country is allowed; after a removal focus moves to the country
  picker (or Reset if the picker is disabled).
- **Time axis** — radio buttons in a labelled group:
  - **Over time** places every country on the real calendar dates
    (2019-12-31 → 2020-10-21 where data exists).
  - **Since 100 cases** starts every country at day 0 on the day it first
    reported 100 cumulative cases (or 100 cumulative deaths when the selected
    metric is a death metric). Countries that never reached the threshold are
    named in a note under the chips and left out of the chart; the card title
    changes to e.g. "New cases, 7-day average since 100 cases".
- **Log scale** — switch to plot values on a logarithmic y-axis. Useful for
  metrics that span several orders of magnitude (for example total cases from
  early 2020). Zero and negative values cannot be shown on a log axis and are
  dropped from the lines; if nothing positive remains, the chart explains why it
  is empty.
- **Reset** — restores the defaults: United States, India and Italy; New cases,
  7-day average; Over time; linear scale.

Every change is announced to screen readers through a polite live region, for
example "France added to the comparison." or "Log scale enabled. Zero and
negative values are not plotted."

## Reading the comparison chart

- **Hover or tap** anywhere on the plot to show the tooltip for the nearest
  date (or day number). It lists every selected country with its colour and
  value, showing "No data" where a country has no value on that date. On
  aligned mode it reads "Day 12 since 100 cases" and adds a reminder that day 0
  is the day each country reached the threshold.
- **Keyboard:** press Tab until the chart area is focused, then use `←` / `→`
  to move one point, `PageUp` / `PageDown` for a week, `Home` / `End` for the
  first or last point, and `Esc` to hide the tooltip. A keyboard-opened tooltip
  shows the shortcut hint ("Use ← and → to move between dates; Esc to close."),
  and the same values are announced to screen readers through a polite live
  region.
- **Legend:** each country's button shows its latest value. Hover or focus a
  legend button to dim the other lines and labels; it is a reading aid, not a
  toggle.
- **End markers:** each line ends in a coloured dot at its latest plotted point.
- **Data table:** open **"View chart data as table"** under the chart for the
  same numbers as a table (up to 60 sampled rows, first and last always kept).

If no country is selected, the chart area and its data table show an empty
state with a **"Reset to default comparison"** button, while the Top 10 ranking
keeps working. If all selected countries are missing from an aligned view, the
chart says none of them have reached the threshold (there is no reset button in
that case because countries are still selected).

## Using the ranking and the table

- **Top 10 countries** ranks non-aggregate countries by their latest available
  value of the current metric (the World aggregate is never ranked). Row
  buttons that are already in your comparison are disabled and marked
  "In chart"; click any other row (or press Enter/Space on it) to add that
  country; keyboard focus then moves to the new country's chip. When six
  countries are already selected, activating a row announces that you must
  remove one first.
- **Latest statistics** always shows the six fixed headline measures plus
  population for the selected countries, regardless of the selected metric.
  Numbers are right-aligned, missing values appear as `—`, and the USA row is
  highlighted. On narrow screens the table scrolls horizontally.

## Worked examples

- **USA vs India and Italy over time:** keep the defaults and the 7-day average
  new-cases metric. Hover around mid-October to see the USA near 59,513 and
  India near 58,817 cases per day.
- **Per-capita view:** change Metric to *Total cases per million*. On
  2020-10-21 the USA is at 24,994.7 (rank 12 of 209) while Italy is at 7,185.5
  and India at 5,544.3 — a very different picture from the raw totals.
- **Early outbreak comparison:** switch Time axis to *Since 100 cases* and add
  the United Kingdom and Brazil to the default USA, India and Italy selection.
  Each line begins on the day that country reached 100 cases (Italy on
  2020-02-24, the USA on 2020-03-03, India on 2020-03-17 in the real snapshot).
- **Small daily counts with spikes:** choose *New deaths* and turn on *Log
  scale* to compare countries whose daily death counts range from single digits
  to hundreds. Switch back to linear to see magnitudes.

## Reporting gaps and testing differences

- Countries report differently: some count only hospital deaths, some revise
  history, and weekend reporting creates dips and Monday spikes. The 7-day
  average metrics smooth these out; raw daily metrics show the noise.
- Testing volumes differ, so confirmed cases reflect how much a country tests
  as well as how widely the virus spreads. Per-million rates adjust for
  population size, not for testing or age structure.
- Missing days are skipped, not interpolated, and "latest" means each
  location's own last valid value (a few locations end a day or two before
  2020-10-21).
- The numbers cannot tell you whether a country "handled" the pandemic well.
  See [LIMITATIONS_AND_ETHICS.md](LIMITATIONS_AND_ETHICS.md) for the full list
  of caveats.
