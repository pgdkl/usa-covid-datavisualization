# Accessibility

The rebuild treats accessibility as part of the component design: semantic HTML
first, native controls where possible, D3 only for the SVG marks, and a tabular
fallback for every chart. This page describes what is implemented, how it is
tested, and where manual checks are still needed.

## Landmarks and document structure

- `header.hero` (banner), `main#main-content` (main) and `footer.site-footer`
  (contentinfo) wrap the page.
- A **"Skip to the charts"** link (`a.skip-link[href="#main-content"]`) is the
  first focusable element in `.dashboard`; it slides into view when focused.
- Headings are ordered: `h1.hero__title` for the page question, one `h2` per
  card (plus a visually hidden `h2#kpi-heading` "Key figures at a glance" for
  the KPI region), and `h3` for each KPI card label.
- Each major card is a `<section>` labelled by its heading through
  `aria-labelledby` (`chart-heading`, `ranking-heading`, `table-heading`,
  `kpi-heading`); the controls section has `aria-label="Chart controls"`.
- `<html lang="en">`, viewport meta, descriptive `<title>` and a `<noscript>`
  message live in `index.html`.

## Labelled, keyboard-operable controls

| Control | Markup and labelling |
| --- | --- |
| Metric | `<label for="metric-select">Metric</label>`, grouped `<optgroup>`s, current metric description tied via `aria-describedby="metric-description"` |
| Add a country | `<label for="country-select">Add a country</label>` + `<button id="add-country-btn">Add country</button>`, limit hint tied via `aria-describedby="country-limit-hint"`; both are disabled at the 6-country limit with an explanatory option and hint |
| Time axis | `<fieldset>` with `<legend>Time axis</legend>` containing native radio inputs (`#mode-timeline`, `#mode-aligned`) whose labels are the visible segmented buttons |
| Log scale | Native checkbox `#log-toggle` with `role="switch"` inside a `<label>` that includes the visible text "Log scale" |
| Reset | `<button id="reset-btn">` with a descriptive `title` |
| Country chips | `<ul aria-labelledby="chips-label">`; each remove button is `×` with `aria-label="Remove <Location> from the comparison"` and a matching `title` |
| Ranking rows | Real `<button class="rank-row">` elements with `aria-label` such as "Rank 1: United States, 8,273,304 Total cases. Already in the comparison." and `disabled` when already selected |

All controls are native buttons, selects, radios and checkboxes, so Tab, Shift+Tab,
Enter, Space and arrow-key behaviour come from the browser. Focus is managed
deliberately when elements disappear: after a chip is removed, focus moves to
`#country-select` (or `#reset-btn` when the picker is disabled); after a country
is added from a ranking row (which becomes disabled and is re-rendered), focus
moves to that country's new chip remove button; adding through the **Add
country** button leaves focus on the button.

## Live announcements and status roles

- **`#live-region`** is a visually hidden `role="status"` with `aria-live="polite"`
  and `aria-atomic="true"`. Adding or removing a country, changing metric, mode
  or scale, hitting the 6-country limit and resetting all write a short sentence
  (e.g. "Italy removed from the comparison.", "Showing New deaths, 7-day average
  by days since 100 deaths."). The initial render announces nothing.
- **Chart live region**: inside `.chart-wrap`, a visually hidden
  `.chart-sr-status[data-chart-status]` (`role="status"`, `aria-live="polite"`,
  `aria-atomic="true"`) is updated only by keyboard navigation on the chart
  overlay. It reads a sentence such as "Oct 21, 2020. United States: 59,513.
  India: 58,817. Italy: 9,855." (or "Day 12 since 100 cases. …"), so screen
  reader users get the values without hovering; pointer movement does not
  produce live-region chatter.
- **Loading panel**: `role="status"`, `aria-live="polite"`, `aria-busy="true"`,
  with a decorative spinner marked `aria-hidden="true"`.
- **Error panel**: `role="alert"` with a heading, what failed, the error detail
  and a **Retry** button labelled "Retry loading the COVID-19 data".
- **Root state**: `root.dataset.status` mirrors `loading`, `ready` or `error`
  for hooks and debugging.
- **Empty states** use `role="status"` on chart empties and clear text plus a
  decorative, `aria-hidden` icon elsewhere. When the comparison is empty, the
  chart empty state includes a real **"Reset to default comparison"** button, so
  keyboard users do not have to hunt for the Reset control to recover.

## SVG charts

The line chart is one `<svg role="img">` with a dynamic `aria-label` (e.g. "Line
chart of New cases, 7-day average over time for United States, India, Italy",
adding ", log scale" when applicable and "by days since 100 cases" in aligned
mode), a `<title>` with the short chart title, a `<desc>` referenced with
`aria-describedby` (comparison, date range or day-0 rule, log scale), and
visible axis titles and tick labels formatted through the shared helpers.

The transparent hover overlay (`rect.chart-overlay`) is focusable
(`tabindex="0"`, `focusable="true"`, `role="img"`) with an `aria-label`
explaining how to read values. Keyboard controls on the overlay:

| Key | Action |
| --- | --- |
| `ArrowRight` / `ArrowLeft` | Next / previous point (first press from nothing opens the first or last point) |
| `PageUp` / `PageDown` | Move seven points back / forward |
| `Home` / `End` | First / last point |
| `Escape` | Hide the tooltip |
| `Tab` away / blur | Hides the tooltip |

The tooltip is a `role="tooltip"` element whose `aria-hidden` state and `hidden`
attribute are toggled with the data; it contains the date or day number and one
text row per country with the formatted value or "No data". When opened by
keyboard it also shows the hint "Use ← and → to move between dates; Esc to
close.", and each keyboard step updates the chart's polite live region described
above. Legend entries are
`<button>`s with visible text (country name and latest value), a `title` and a
decorative swatch; hovering or focusing them dims other series visually without
removing information. Ranking bars are CSS-drawn spans inside the row button, so
every number is also present as text and in the row's `aria-label`.

## Non-visual alternatives

- **Stats table** (`table.stats-table`) is the primary table alternative for the
  latest values: visually hidden `<caption>`, `scope="col"`/`scope="row"` headers
  and text values in every cell (`—` for missing).
- **Chart data table** (`details.chart-data-details`, summary "View chart data
  as table") exposes the plotted series itself, capped at 60 sampled rows (first
  and last kept, caption notes sampling); `<details>` gives keyboard toggle free.
- The **ranking** is an ordered list of text buttons, readable without the bars;
  **KPI cards** are `<article>` elements whose labels, values and notes are plain
  text (compact duplicates such as `8.27M` sit in the note text).

## Visual accessibility

- **Focus-visible**: a global `:focus-visible` rule draws a 3 px outline with
  2 px offset (`--color-accent` on light surfaces, `--focus-ring: #f59e0b` on
  the dark hero and footer). The chart overlay gets a dashed accent stroke and
  `.chart-wrap:focus-within` adds a soft outer ring; ranking rows and chips
  highlight borders/backgrounds on focus.
- **Contrast**: the tokens in `base.css` were picked to clear WCAG AA for normal
  text on their backgrounds — for example muted ink `#526075` is 6.39:1 on white
  and 5.85:1 on the page background, USA red `#c8102e` is 5.88:1 on white,
  accent blue `#1d4ed8` is 6.70:1 on white, footer links `#93c5fd` are 10.38:1
  on `#0b1220`, and the warning note uses `#92400e` on `#fef3c7` (6.37:1).
  `@media (prefers-contrast: more)` darkens muted ink and strengthens borders.
  `@media (forced-colors: active)` keeps the series colours on lines and bars
  while switching dots, gridlines, hover guides, focus outlines and tooltip
  borders to system colours (`Canvas`, `CanvasText`, `Highlight`), and outlines
  bar tracks so they stay visible when background fills are removed. Chart lines
  are distinguished by direct labels, legend text and tooltips as well as
  colour, since no two series share a colour.
- **Reduced motion**: `prefers-reduced-motion: reduce` collapses animations and
  transitions to 0.01 ms and turns the loading spinner into a static ring.
- **Touch targets**: primary buttons (`.btn`), selects, the log switch and
  ranking rows (`.rank-row`) have a 44 px minimum height. Legend buttons are
  36 px normally, 40 px on narrow screens and 44 px under `pointer: coarse`.
  Chip remove buttons are compact (32 px, 36 px under 640 px) — a deliberate
  space trade-off that is worth revisiting in the accessibility audit.
- **Reflow**: the layout is single-column below 640 px, the stats and chart data
  tables scroll horizontally inside `.table-scroll`, and the chart SVG scales
  with its viewBox, so the page works down to 320–360 px wide without page-level
  horizontal scrolling.

## How it is tested, and what jsdom cannot test

The UI suite in `tests/ui/` runs in jsdom and asserts the structural parts of
the above: landmark elements and the skip link, labels and input ids, ARIA
attributes (`role`, `aria-label`, `aria-live`, `aria-hidden`), live-region text
after actions, SVG `role`/`title`/`desc`/`aria-label`, overlay keyboard events
producing tooltip content, tooltip `hidden`/`aria-hidden` transitions, the
chart's screen-reader live region and keyboard hint (`chart-accessibility.test.js`,
`keyboard.test.js`), focus hand-off after chip removal and ranking activation,
the data-table fallback and disabled ranking rows.

jsdom has no layout engine, so it cannot measure rendered size, colour contrast,
visual focus rings or actual screen-reader speech. Before a release, check those
manually in a real browser (including one screen reader pass and a keyboard-only
pass). Known items for the audit are listed in [ROADMAP.md](ROADMAP.md).
