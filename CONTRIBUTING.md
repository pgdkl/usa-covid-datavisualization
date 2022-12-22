# Contributing

Thanks for taking a look at this project! It started as a 2020 student exercise
and was rebuilt into a small Vite + D3 v7 dashboard, so the goal is to keep it
approachable, well tested and honest about what the data can say. Bug reports,
data corrections, accessibility fixes and small focused improvements are all
welcome.

## Getting set up

Requirements: Node.js 18 or newer and npm. No backend, database or environment
variables are needed.

```bash
npm install            # install D3, Vite, Vitest and jsdom
npm run data:prepare   # optional: regenerate public/data/covid-data.json from owid-covid-data.json
npm run dev            # start the dev server at http://localhost:5173
npm test               # run the core and UI test suites once (vitest run)
npm run test:watch     # re-run tests on change while developing
npm run build          # production build into dist/
npm run preview        # serve the built dist/ locally
npm run check          # or ./scripts/check.sh: run the project checks
npm run smoke          # optional browser smoke test of the built dist/ (needs Chrome/Chromium)
```

`public/data/covid-data.json` is committed, so `npm run dev` and `npm test`
work on a fresh clone without running `npm run data:prepare` first.

Formatting rules live in `.editorconfig`. Every push and pull request runs
`.github/workflows/ci.yml` (`npm ci`, `npm test`, `npm run build`), and pushes
to `master` can deploy `dist/` to GitHub Pages through `deploy.yml`.

## Ways to contribute

- **Report a bug** with the command or interaction, what you expected, what
  happened, and your browser/Node version if relevant.
- **Suggest a data or docs correction** with the file and, ideally, the number
  or sentence you believe is wrong.
- **Pick something from [docs/ROADMAP.md](docs/ROADMAP.md)** or open an issue to
  discuss an idea before writing a large change.

Please do not open public issues containing personal data or security-sensitive
details; for anything sensitive, contact the repository owner directly.

## Project conventions

### JavaScript and D3

- **Vanilla JavaScript ES modules and D3 v7.** No UI framework, no state library,
  no backend. Code runs in the browser and in Node (tests and the prepare script).
- **Pure data layer.** Functions in `src/lib/` must not touch the DOM, read
  globals or mutate their inputs. They are defensive: missing or malformed
  inputs return `[]`, `null` or an empty result rather than throwing, except
  `parseDataset`, which throws the first validation error. Keep JSDoc comments
  and `@param`/`@returns` annotations up to date.
- **Single source of truth.** Metric ids, labels, groups and cumulative flags
  live only in `METRICS` in `src/lib/covidData.js`; formatting lives only in
  `src/lib/format.js`. Components and charts should call those helpers rather
  than hardcoding labels or duplicating `Intl` calls.
- **No `innerHTML` for data.** Build elements with D3 selections or
  `document.createElement` and set text with `textContent` (or D3's `.text()`).
  Never interpolate dataset values, country names or tooltip content into HTML
  strings. Keep static template markup out of data paths.
- **Charts are SVG through D3.** Use the viewBox-based responsive pattern, keep
  colors from the shared country palette so a country keeps its color across
  charts, and label non-decimal scales clearly.
- **App wiring.** `startDashboard(root, options)` in `src/app.js` owns state and
  returns the controller (`getState`, `setCountries`, `setMetric`, `setMode`,
  `setScale`, `destroy`). `destroy()` must remove listeners and clear `root`.
  Components render into containers passed to them; they do not reach for global
  selectors.

### Formatting and style

- `.editorconfig` sets UTF-8, LF line endings, a final newline, trimmed trailing
  whitespace and an indent size of 2. In practice, several existing modules are
  indented with 4 spaces: match the file you are editing and avoid reformatting
  unrelated lines. Keep markdown lines reasonably short and wrap prose at a
  similar width.
- Single quotes in JS, semicolons, trailing commas in multiline literals.
- Keep CSS in the existing files (`base.css`, `layout.css`, `components.css`,
  `charts.css`) and use the custom properties in `base.css` instead of new
  hardcoded colors or spacing values. Mobile-first, no horizontal overflow down
  to small phone widths.

### Accessibility

Accessibility is part of the definition of done, not a follow-up task. New
controls need visible labels, keyboard operation, focus-visible styling and
adequate contrast; charts need accessible names and a non-visual fallback (the
stats table or chart data table). See [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

## Tests

- Tests live in `tests/core/` (pure library, prepare script and dataset
  integrity) and `tests/ui/` (dashboard flows, accessibility, chart/component
  units and stylesheet contract, run in jsdom). Vitest uses
  `environment: 'jsdom'` for both and a setup file that clears `document.body`
  after each test. The counts and file map are in [docs/TESTING.md](docs/TESTING.md).
- **Fixtures first.** Most UI tests and most core tests use small hand-written
  datasets (`tests/ui/fixture.js` or inline fixtures) so they stay fast and edge
  cases stay obvious: sparse rows plus rounding, missing metrics, zero values,
  aggregate codes and threshold crossings belong in the fixture. Only the
  integrity and `real-dataset-*` tests read `public/data/covid-data.json` (via
  `tests/ui/realFixture.js`).
- **Deterministic tests.** No network access, no reliance on the current date or
  timezone (format dates in UTC), and no `setTimeout` races. Wait for rendered
  state with the helpers the UI suite already uses rather than fixed delays.
- **jsdom has no layout engine.** `getBBox`, `getComputedTextLength` and real
  sizes are unavailable; charts should rely on viewBox coordinates and guard
  optional browser APIs such as `ResizeObserver` with `typeof` checks.
- If you change the prepared dataset or `OWID` snapshot, update
  `tests/core/dataset-integrity.test.js` and the numbers quoted in
  `docs/DATA_DICTIONARY.md`, `README.md` and the changelog together.
- Before opening a pull request, run `npm test` (and `npm run build` to make sure
  the production bundle still compiles).

## Data-preparation workflow

1. Never edit `public/data/covid-data.json` by hand. It is generated output.
2. Change `scripts/prepare-data.mjs` (or the raw snapshot, rarely), then run:

   ```bash
   npm run data:prepare
   npm test
   ```

3. Commit the script change, the regenerated `public/data/covid-data.json` and any
   test/doc updates in the same pull request so the committed data always matches
   the script.
4. Leave `owid-covid-data.json` untouched. If a newer snapshot is needed, replace
   it deliberately in its own commit and follow the checklist in
   [docs/DATA_PIPELINE.md](docs/DATA_PIPELINE.md).

## Commit messages

Use Conventional Commits: `type(scope): short summary` in the imperative mood.

- Types: `feat`, `fix`, `test`, `docs`, `style`, `refactor`, `perf`, `build`,
  `ci`, `chore`.
- Scopes in use: `data`, `lib`, `charts`, `components`, `app`, `styles`, `tests`,
  `docs`, `a11y`, `config`.
- Examples: `feat(lib): add threshold aligned comparison series`,
  `test(ui): cover metric change updating ranking`, `docs: expand README with
  data pipeline notes`.

Keep commits small and focused, one logical change per commit. Describe the
"why" in the body when it is not obvious.

## Pull request checklist

- [ ] `npm test` passes (core and UI suites).
- [ ] `npm run build` succeeds and the built page works with `npm run preview`.
- [ ] New behaviour has tests; changed data has regenerated output committed.
- [ ] Accessibility checked: labels, keyboard path, focus style, chart text
      alternatives.
- [ ] Docs updated where behaviour, metrics, commands or snapshot numbers changed
      (`README.md`, relevant `docs/*.md`, `docs/CHANGELOG.md` under
      `[Unreleased]`).
- [ ] No secrets, no new runtime dependencies without prior discussion, and
      `owid-covid-data.json` is untouched unless the PR is explicitly a snapshot
      update.
