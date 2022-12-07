# Limitations and ethics

This project is a data-visualisation exercise built on a fixed historical
snapshot. It is useful for exploring how the USA compared with other countries
up to late October 2020, but it cannot answer whether any country "handled"
COVID-19 well, and it must not be used as medical or policy advice.

## The data is a snapshot, not a live feed

- Every number comes from the Our World in Data snapshot `owid-covid-data.json`,
  which ends on **2020-10-21**. Nothing updates automatically; a newer OWID
  export has to be added and prepared deliberately (see
  [DATA_PIPELINE.md](DATA_PIPELINE.md)).
- Reporting itself lagged. Three locations stop slightly earlier than the rest
  (`BEL` on 2020-10-19, `ESP` and `SWE` on 2020-10-20), and `HKG` has no rows with
  any of the 12 dashboard metrics. "Latest" in the UI always means each
  location's own last valid value, so values on the same chart may refer to
  different dates by a day or two.
- This was an early period of the pandemic: testing was limited and uneven,
  treatments were still being studied, and vaccines were not yet part of the
  data. Conclusions from October 2020 do not generalise to later waves.

## Comparing countries is hard

- **Testing and case definitions differ.** Confirmed cases depend on how much a
  country tests and how it counts a case. A country with more testing can show
  more cases without having more infections. Death counts depend on whether
  deaths are attributed to COVID-19, where they occur (hospital vs care home) and
  how reporting is delayed or revised.
- **Population and age structure differ.** Per-million rates use OWID's
  population figures, which are estimates. Countries with older populations or
  different healthcare capacity are not directly comparable in outcomes.
- **Small numbers are noisy.** Tiny states and territories can top per-million
  rankings after a small outbreak (for example Andorra, Bahrain and Qatar led
  total cases per million on 2020-10-21), and a single backlog can swing daily
  figures. Rankings are among countries with at least one valid value for the
  metric (209 for total cases per million, 189 for total deaths per million), not
  a fixed list of 210.
- **Missing data is normal.** About 6.5% of metric cells in the source are
  empty, mostly early in the series (testing, deaths and smoothed averages appear
  later) or in locations that report irregularly. Lines skip gaps instead of
  interpolating, so apparent jumps may reflect missing days.

## Reading the metrics fairly

- **Raw daily counts vs 7-day averages.** Daily reporting has strong weekly
  rhythms (weekend dips, Monday spikes) and batch corrections. The default metric
  is `new_cases_smoothed`, a 7-day rolling average, because it is steadier; raw
  `new_cases` and `new_deaths` are still available and can look much more jagged.
  Neither is "the truth" — they answer different questions.
- **Cumulative totals vs daily flow.** Total cases and total deaths only rise (or
  stay flat) and reward whichever country had an outbreak first or has the
  largest population. Daily and per-million views tell a different story: on
  2020-10-21 the USA ranked #1 in total cases and total deaths, but #12 in total
  cases per million and #11 in total deaths per million, and #2 in 7-day average
  new deaths behind India.
- **Per-million rates still hide differences.** They adjust for population size,
  not for age, testing or reporting quality. They are a useful comparison tool,
  not a verdict.
- **"Since 100 cases" only aligns the clock.** It lines countries up at the day
  they first reported 100 cumulative cases (or deaths), which helps compare the
  shape of early growth. Countries that never reached the threshold are omitted,
  and the later calendar dates being compared still differ from country to
  country.
- **Log scale is for growth rates, not magnitudes.** On a log axis, equal
  vertical distances mean equal proportional changes; it makes small values
  visible but visually shrinks large differences. Non-positive values cannot be
  shown and are dropped from log plots.
- **Confirmed counts undercount.** Not every infection or death is tested or
  recorded; excess-deaths and seroprevalence analyses (not included here) give a
  different picture.

## Aggregates

`OWID_WRL` (World) and `OWID_KOS` (Kosovo) are OWID location codes starting with
`OWID_`. The app treats both as aggregates: they are excluded from the country
picker and from rankings, and `OWID_WRL` is used only for the global comparison
shown next to the USA KPIs. `OWID_KOS` holds country-level data despite its code
— that is how the snapshot encodes it, and the dashboard follows that rule
rather than special-casing it. World totals are sums across reporting countries,
so they inherit every reporting gap and definition difference mentioned above.

## No causal claims

The heading asks how the USA is "handling" the pandemic because that is the
question the original 2020 project posed. The charts show reported cases and
deaths; they do not measure policy quality, government competence or individual
behaviour, and they cannot show that any policy *caused* a change in a curve.
Differences between countries reflect a mix of epidemiology, demographics,
testing, reporting and timing. Please read the dashboard as a starting point
for questions, not as a scorecard.

## Not medical advice

Nothing here is medical advice. For health guidance consult official public
health authorities. For current figures consult the live Our World in Data
dashboard or national health agencies rather than this frozen snapshot.

## Licensing and attribution

- The snapshot is credited to **Our World in Data (OWID)** and is redistributed
  here for a non-commercial student/portfolio project; see `NOTICE` for the
  attribution note.
- OWID's dataset licensing, attribution and citation terms (and the terms of the
  upstream sources OWID compiles) should be verified against OWID's own
  published documentation **before** redistributing or reusing the data,
  especially commercially. This repository does not assert a licence for the
  data beyond what OWID itself states.
- If you update the snapshot or publish a derived dataset, keep the OWID credit
  and note which version/date you used.

## What would make the picture better

A live OWID feed, vaccination and testing metrics, excess-deaths estimates and
stringency context would all add important nuance. They are listed in
[ROADMAP.md](ROADMAP.md); until then, the caveats above are part of the reading.
