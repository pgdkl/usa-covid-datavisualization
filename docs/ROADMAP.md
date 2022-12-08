# Roadmap

Ideas for future iterations, roughly in order of how much they would improve the
dashboard per unit of effort. Nothing here is committed or dated; they are
starting points for anyone picking the project up next.

## Data freshness

- **Snapshot update workflow.** Document a repeatable way to drop in a newer OWID
  export, re-run `npm run data:prepare`, review the integrity-test diffs and
  commit the result. The pipeline already supports this; it just needs a short
  checklist and a note in the UI showing the snapshot date (the "as of" badge
  already reads from `meta.endDate`).
- **Live OWID API or a scheduled refresh.** Fetch a current OWID file at build
  time (or from a small serverless function) so the page is not frozen at
  2020-10-21, while keeping the prepared static file as a fallback and keeping
  the snapshot tests meaningful. If this happens, the "demo snapshot" wording
  and the limitations page need updating together.
- **More OWID fields in the pipeline.** Testing (`new_tests_smoothed`,
  `positive_rate`), policy stringency (`stringency_index`) and vaccination
  metrics once they exist in the source. `OUTPUT_FIELDS` and `METRICS` are the
  only two places that need new entries, plus docs and tests.

## New views and interactions

- **Vaccination and context metrics.** Add vaccination doses per hundred and
  stringency as optional overlays or extra metric groups, with clear labels so
  they are not confused with cases and deaths.
- **Date-range brush.** A D3 brush under the main chart to zoom into a period
  (for example the spring 2020 wave) and have the ranking and stats update to the
  end of the selected window.
- **Per-capita toggle in more places.** Total and per-million variants already
  exist as separate metrics; a one-click toggle that swaps `total_cases` ↔
  `total_cases_per_million` (and equivalents) would make comparisons quicker.
- **CSV export.** A "Download selected data" button that exports the currently
  selected countries and metric as CSV, using the same `getComparisonSeries`
  output that feeds the chart.
- **Chart annotations.** Mark key dates (e.g. WHO pandemic declaration on
  2020-03-11, or the day a country crossed 1,000 deaths) and allow an annotation
  layer to be toggled off.
- **Custom thresholds in aligned mode.** Let the reader type a threshold other
  than 100 cases/deaths; `alignSeriesByThreshold` already accepts any numeric
  threshold and base metric.
- **Country search in the picker.** With 210 countries a type-ahead filter in
  the add-country control would be friendlier than a long `<select>`.

## Quality and accessibility

- **Accessibility audit.** Test with VoiceOver/NVDA and keyboard-only
  navigation, check contrast of every state against WCAG 2.1 AA, and consider a
  screen-reader-oriented summary of the current chart (trend direction,
  latest values) alongside the data table.
- **Performance for larger data.** The prepared dataset is ~16 MB and parsed on
  the main thread. Future options: split metadata from series, gzip/brotli at
  the host (already handled by most static hosts), lazily load series per
  location, or move parsing and series building into a Web Worker.
- **Incremental loading / code splitting.** Keep the initial bundle small as more
  chart types are added, for example dynamic imports for secondary views.
- **More unit and UI tests.** Add tests for edge cases uncovered by real use
  (very narrow viewports, negative values on log scale, multiple rapid metric
  changes), and a small end-to-end smoke test against the production build.

## Engineering hygiene

- **TypeScript (or JSDoc type checking).** The library is already pure and
  JSDoc-annotated; turning on `checkJs` with `// @ts-check` or migrating
  `src/lib` to TypeScript would catch shape mistakes earlier. A typed metric id
  union would be especially useful in the UI layer.
- **Linting and formatting.** Add ESLint/Prettier (or Biome) so indentation and
  import style are enforced automatically and match `.editorconfig`.
- **A small real screenshot or demo recording** in the README, once there is a
  stable hosted URL to link to.
- **License verification note.** Confirm and record OWID's dataset licence and
  preferred citation for the snapshot used here, and add a `LICENSE` file for
  the project's own code.
