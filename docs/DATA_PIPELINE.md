# Data pipeline

The dashboard ships as a static site, so it never queries a live API at runtime.
Instead, a small Node script turns the original Our World in Data (OWID) snapshot
into one compact JSON file that the browser downloads directly.

```
owid-covid-data.json  ──►  scripts/prepare-data.mjs  ──►  public/data/covid-data.json  ──►  dist/data/covid-data.json
   (~40 MB, raw)              (buildCompactDataset)            (~16 MB, minified)              (copied by Vite)
```

## Input

`owid-covid-data.json` at the repository root is the untouched OWID snapshot from
October 2020:

| Property | Value |
| --- | --- |
| Size on disk | 40,310,902 bytes (about 38.4 MiB; roughly "40 MB") |
| Top-level shape | object mapping location codes (`USA`, `IND`, `OWID_WRL`, …) to country records |
| Locations | 212 (210 countries + `OWID_KOS` + `OWID_WRL`) |
| Daily rows in source | 51,290 |
| Date range | 2019-12-31 → 2020-10-21 |

Each raw country record carries `location`, `continent`, `population`,
`population_density` plus a varying set of demographic and health fields (`median_age`,
`aged_65_older`, `aged_70_older`, `gdp_per_capita`, `extreme_poverty`,
`cardiovasc_death_rate`, `diabetes_prevalence`, `female_smokers`, `male_smokers`,
`hospital_beds_per_thousand`, `handwashing_facilities`, `human_development_index`,
`life_expectancy`) and a `data` array. Raw daily rows mix the metrics we use with
testing and policy fields (`total_tests`, `new_tests_smoothed`, `positive_rate`,
`stringency_index`, …) that the dashboard does not chart.

## Output

`public/data/covid-data.json` is a single minified line of JSON (no pretty-printing):

| Property | Value |
| --- | --- |
| Size on disk | 16,641,320 bytes (about 15.9 MiB; roughly "16 MB", ~41% of the source) |
| Locations | 212 |
| Rows kept | 50,959 (331 raw rows dropped) |
| Locations with at least one row | 211 (`HKG` has 0 rows; its raw rows carry only testing/stringency fields) |
| Date range | 2019-12-31 → 2020-10-21 |
| Metric fields per row | 12 (plus `date`) |

The generated file is committed to the repository so a fresh clone can run
`npm run dev` and `npm test` without re-running the preparation step.

## What the script does

`scripts/prepare-data.mjs` exports everything it uses so tests can exercise each
step in isolation. The CLI entry point is guarded by comparing `import.meta.url`
with `pathToFileURL(process.argv[1]).href`, so importing the module never touches
the filesystem.

1. **Validate the raw shape** (`assertValidRaw`, internal). `raw` must be a
   non-empty plain object; every entry must be an object with a non-empty string
   `location` and an array `data`. Errors name the offending location code, e.g.
   `Invalid country entry "USA": missing a string location.`
2. **Extract country metadata** (`extractMeta`, internal). Only the fields in
   `COUNTRY_META_FIELDS` are copied, in that fixed order. Missing or non-numeric
   numbers become `null`; `continent` is kept only when it is a non-empty string.
   Finite numbers are rounded to three decimals.
3. **Clean each daily row** (`normalizeRow`, internal). A row is kept only when it
   has a non-empty string `date` **and** at least one of the 12 metric fields is a
   finite number. For each metric field independently:
   - finite numbers are kept and rounded to three decimals (`0` stays `0`);
   - missing, `null`, string or non-finite values are skipped, so the field is
     simply absent from that row (never written as `null` or `NaN`).
   Unknown fields are dropped.
4. **Sort each country's rows** (`normalizeCountry`, internal) by `date`
   ascending (plain string comparison, which is chronological for `YYYY-MM-DD`).
   Countries with no usable rows are kept with `data: []`.
5. **Compute the date range** (`computeDateRange`, internal): earliest and latest
   row dates across all countries. If no rows survive, both are `null`.
6. **Assemble the dataset** (`buildCompactDataset`): `{ meta, countries }` where
   `meta` is `{ source, locations, startDate, endDate, fields }` and `fields`
   lists `OUTPUT_FIELDS` (`date` plus the 12 metric fields).

Rounding uses `Number(value.toFixed(3))` and maps `-0` to `0`. The transform is
pure and does not mutate `raw`.

## Exports

| Export | Kind | Purpose |
| --- | --- | --- |
| `ROOT_DIR`, `SOURCE_PATH`, `OUTPUT_PATH` | constants | Repository root, `owid-covid-data.json`, `public/data/covid-data.json` |
| `OUTPUT_FIELDS` | constant | Ordered 13 fields kept per row (`date` + 12 metrics) |
| `COUNTRY_META_FIELDS` | constant | Ordered 8 metadata fields kept per country |
| `roundTo(value, decimals = 3)` | function | Finite-number rounding; `null` for non-finite input |
| `formatKilobytes(bytes)` | function | `"16251.3 KB"` style size strings for the CLI summary |
| `buildCompactDataset(raw)` | function | Pure raw → compact transform |
| `summarizeCompactDataset(dataset, bytes = 0)` | function | Locations, rows, date bounds and size for logging |
| `writeCompactDataset({ sourcePath, outputPath })` | async function | Reads the snapshot, writes minified JSON, returns `{ dataset, json, bytes, outputPath }` |
| `main()` | async function | CLI entry point: prepare, write, log, return summary |

## Running the script

From the repository root (Node.js 18 or newer):

```bash
npm run data:prepare
# or directly
node scripts/prepare-data.mjs
```

It reads `owid-covid-data.json`, creates `public/data/` if needed and prints one
summary line:

```
Prepared COVID-19 dataset: 212 locations, 50959 rows, 2019-12-31 → 2020-10-21, 16251.3 KB written to public/data/covid-data.json
```

Failures (unreadable file, invalid JSON, invalid shape) print
`Failed to prepare COVID-19 dataset: <message>` to stderr and set exit code 1.

## Updating the snapshot

1. Replace `owid-covid-data.json` with a newer OWID export in the same
   per-location shape (or keep a dated copy and point the script at it).
2. Run `npm run data:prepare` and check the logged locations, rows, date range and size.
3. Run `npm test`. `tests/core/dataset-integrity.test.js` pins snapshot-specific
   facts (212 locations, 50,959 rows, 2019-12-31 → 2020-10-21, USA 8,273,304 cases
   and 221,066 deaths, `OWID_WRL` 40,856,197 cases and 1,125,756 deaths), so those
   expectations must be updated deliberately in the same change.
4. Note the update in `docs/CHANGELOG.md` and check `docs/LIMITATIONS_AND_ETHICS.md`
   still describes the snapshot honestly.

## Tests

- `tests/core/prepare-data.test.js` – transform rules on a small fixture (metadata,
  sorting, dropped fields, rounding, zeros, empty countries, date bounds).
- `tests/core/prepare-data-validation.test.js` – exported constants, paths and
  invalid-raw error messages.
- `tests/core/prepare-data-io.test.js` – `roundTo`, `formatKilobytes`,
  `summarizeCompactDataset`, temp-directory `writeCompactDataset`, import guard.
- `tests/core/dataset-integrity.test.js` – validates the committed
  `public/data/covid-data.json`: field order, sorted rows, ≤ 3 decimals, row and
  location counts, headline USA and world values.

## Performance notes

- The script is a single streaming pass per country after one `JSON.parse`; the
  parse of the 40 MB snapshot dominates runtime (well under a second on a laptop
  in our runs), and peak memory is roughly the raw object plus the compact copy.
- Minified output and dropping unused fields cut the payload to ~41% of the raw
  file. Rounding to three decimals removes long floating-point tails.
- The dataset is intentionally loaded once by the dashboard; no per-render
  parsing or network calls happen after startup.
