# Design system

The original project was an unstyled HTML page (`font: 10px sans-serif`) with
three stacked SVGs. The rebuild gives the dashboard a small, token-driven design
system: an editorial "data journalism" look with a dark navy hero, an off-white
page, white cards, one red accent reserved for the United States, and a
categorical palette for everything else. Styles live in four plain CSS files
imported from `src/app.js` and bundled by Vite. Chart colours are also constants
in `src/charts/theme.js` (D3 and inline swatches need raw values); hex codes match
the CSS custom properties.

## Files

| File | Contains |
| --- | --- |
| `src/styles/base.css` | Design tokens (`:root`), reset, typography defaults, focus rings, skip link, `.visually-hidden`, motion and contrast preferences |
| `src/styles/layout.css` | Dashboard shell, `main` grid, KPI grid, secondary two-column row, hero layout, footer, print layout |
| `src/styles/components.css` | Cards, hero typography, KPI cards, buttons and form controls, controls panel, chips, stats table, chart-data `<details>`, status panels |
| `src/styles/charts.css` | Line chart frame, SVG axes/gridlines/series, legend, tooltip, ranking rows, responsive/coarse-pointer/print/forced-colors chart rules |

## Colour tokens

All tokens are defined once on `:root` in `base.css`.

| Group | Tokens |
| --- | --- |
| Neutrals | `--color-navy-950 #0b1220`, `--color-navy-900 #0f172a`, `--color-navy-800 #1e293b`, `--color-slate-700 #334155`, `--color-slate-600 #475569`, `--color-slate-500 #64748b`, `--color-slate-400 #94a3b8`, `--color-slate-300 #cbd5e1`, `--color-slate-200 #e2e8f0`, `--color-slate-100 #f1f5f9`, `--color-slate-50 #f8fafc` |
| Surfaces & text | `--color-page #f3f5f9`, `--color-surface #ffffff`, `--color-ink #0f172a`, `--color-ink-soft #334155`, `--color-ink-muted #526075`, `--color-border #dbe2ec`, `--color-border-strong #c3cddb` |
| Brand & accents | `--color-accent #1d4ed8`, `--color-accent-strong #1e40af`, `--color-accent-soft #dbeafe`, `--color-accent-tint #eff6ff`, `--color-usa #c8102e`, `--color-usa-dark #9f0c24`, `--color-usa-soft #fdecef`, `--color-teal #0f766e` |
| Feedback | `--color-success #15803d` / `--color-success-soft #dcfce7`, `--color-warning #92400e` / `--color-warning-soft #fef3c7`, `--color-danger #b91c1c` / `--color-danger-soft #fee2e2` |
| On dark | `--color-on-dark #f8fafc`, `--color-on-dark-muted #cbd5e1`, `--focus-ring #f59e0b` |
| Chart series | USA `#c8102e`; palette `#1d4ed8`, `#0f766e`, `#b45309`, `#7c3aed`, `#15803d`, `#9d174d`; neutral bar `#3b6fd4` |

Red (`--color-usa` / `USA_COLOR`) is used only for the United States, so it
reads as a highlight across KPI cards, chips, legend, lines, table rows and
ranking bars. Teal marks the World aggregate in KPI cards; slate marks the rank
card.

## Typography

- **Stacks:** `--font-sans` is `system-ui, -apple-system, 'Segoe UI', Roboto,
  'Helvetica Neue', Arial, 'Noto Sans', sans-serif`; `--font-mono` is
  `ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace`.
- **Scale:** `--text-xs 0.75rem`, `--text-sm 0.875rem`, `--text-base 1rem`,
  `--text-lg 1.125rem`, `--text-xl 1.375rem`, `--text-2xl 1.75rem` for card
  headings, and fluid `--text-3xl clamp(1.9rem, 1.3rem + 2.2vw, 2.85rem)` for the
  hero title; `--leading-tight 1.15` for headings, `--leading-normal 1.5` for body.
- **Voice:** heavy (800) tightly tracked hero title; uppercase letter-spaced
  accent eyebrows; muted subtitles and notes; `.num` (`tabular-nums`) for values.

## Spacing, radii and elevation

- Spacing steps: `--space-1 .25rem`, `--space-2 .5rem`, `--space-3 .75rem`,
  `--space-4 1rem`, `--space-5 1.25rem`, `--space-6 1.5rem`, `--space-8 2rem`,
  `--space-10 2.5rem`, `--space-12 3rem`.
- Radii `--radius-sm 8px`, `--radius-md 12px`, `--radius-lg 18px`,
  `--radius-pill 999px`; shadows `--shadow-sm/md/lg`; transitions
  `--transition-fast 140ms ease`, `--transition-base 220ms ease`.
- Container: `--container-max 1240px`, padding `--container-pad clamp(1rem, 3vw, 2rem)`.

## Component styling

- **Hero** — navy gradient (`#0b1220 → #0f172a → #172554`) with soft radial
  glows (cyan top-right, USA-red bottom-left), a subtle masked grid overlay and
  a 4 px USA-red bottom border. Contains a "COVID-19 dashboard" pill, the as-of
  badge with a green dot, the `h1`, subtitle, three coverage facts (countries,
  daily records, aggregates) and the source note.
- **Cards** — white surface, 1 px `--color-border`, `--radius-lg`,
  `--shadow-sm`; header padding `--space-6` with eyebrow, `h2` and subtitle.
- **KPI cards** — top accent bar via `::before` (red for USA cards, teal for
  World, slate for rank), small scope pill ("USA", "World", "Global"), large
  tabular value and a muted note line. Three per row on wide screens.
- **Controls** — a soft bordered panel containing labelled selects (custom arrow
  drawn with CSS gradients, 44 px tall), a primary **Add country** button, a
  segmented radio group for the time axis, a pill-shaped switch for log scale
  and a ghost **Reset** button. The metric description and limit hint sit under
  their controls in muted small text; the limit hint switches to a warning
  colour class when the 6-country cap is reached.
- **Chips** — rounded pills with a colour swatch, country name and circular `×`
  button; the USA chip uses the soft red background.
- **Stats table** — slate-50 header row, row headers with colour swatches,
  right-aligned `.num` cells, muted `—` for missing values, USA row tinted
  `--color-usa-soft`, wrapped in an `overflow-x: auto` `.table-scroll`.
- **Ranking rows** — CSS grid button rows: rank badge, country name, rounded
  track with coloured bar, value and "+ Add" / "In chart" hint; USA rows get the
  red tint and bar, selected rows are visibly marked.
- **Status panels** — loading and error panels match the card styling: a 4 px
  spinner ring (900 ms), and for errors a danger top border, circular `!` icon,
  monospace detail block and primary Retry button. Empty states use a tinted
  circle with a line-chart glyph; aligned-mode omission notes use the warning
  colours with a leading dot.

## Chart styling

- Axis text is 11.5 px slate-600, ticks use tabular numerals; axis labels are
  12 px bold slate-700. Gridlines are 1 px `--color-slate-200`; axis domains and
  ticks use `--color-slate-300`.
- Series lines are 2.4 px with round caps and joins (`curveMonotoneX`); the USA
  line is 3.1 px. End markers are white-stroked dots. Hover draw a dashed
  slate-500 guide and white-ringed dots; dimmed legend/series items drop to 22%
  opacity.
- Legend entries are pill buttons with a line swatch and a value chip. The
  tooltip is a white card with shadow, small swatch rows and a flipped variant
  for pointers near the right edge.
- The ranking uses CSS bars (not an SVG), so bar widths are percentages of the
  row track and animate with the same fast transition token.

## Layout and breakpoints

`.dashboard` is a flex column with `min-height: 100vh`; `main.dashboard__main`
is a centred grid (max 1240 px) with `--space-6` gaps. Inside it: KPI section,
the comparison card, then `.dashboard__secondary` with the ranking card
(1.08fr) and table card (0.92fr). The footer is pushed to the bottom with
`margin-top: auto`.

| Breakpoint | Changes |
| --- | --- |
| `max-width: 1024px` | KPI grid drops from 3 to 2 columns; secondary row becomes a single column |
| `max-width: 900px` / `560px` | Controls panel wraps its groups onto multiple rows (`components.css`) |
| `max-width: 760px` | Ranking rows switch to a two-line grid: rank, country and value on the first line, bar and action hint below |
| `max-width: 640px` | KPI grid becomes 1 column; tighter main padding and gaps; smaller hero spacing; control hints and chips resize; chart legend and tooltip compact |
| `max-width: 480px` | Legend items 40 px tall with smaller text; tooltip min-width reduced; ranking text smaller |
| `max-width: 520px` | Tooltip narrows (max 64% width) and its label column is constrained |
| `pointer: coarse` | Legend items grow to 44 px; chart overlay cursor resets to default |
| `hover: hover` | Card hover lift/shadow polish only applies on devices with real hover |
| `print` | Hero and footer flatten to white with ink text, controls/chips/tooltip/live status/chart-data details are hidden, cards avoid page breaks, table scroll wrappers expand and the line chart is capped at 92 mm tall |

The target range is roughly 320–1440 px wide with no page-level horizontal
scroll; wide tables scroll inside their own wrapper and the SVG scales with its
viewBox. Overflow guards (`min-width: 0`) on grid children keep long country
names from stretching cards.

## High-contrast and motion preferences

`@media (prefers-contrast: more)` darkens muted ink and borders in `base.css`.
`@media (forced-colors: active)` (Windows high contrast) keeps series colours on
lines and bars while switching strokes, outlines and tooltip borders to system
`Canvas`/`CanvasText`/`Highlight` colours and outlining bar tracks.
`@media (prefers-reduced-motion: reduce)` removes animations and transitions,
including the spinner rotation (see [ACCESSIBILITY.md](ACCESSIBILITY.md)).

## States

- **Loading** — full-panel status with spinner and "Loading COVID-19 data…".
- **Error** — full-panel alert with explanation, error detail and Retry.
- **Empty** — chart "No data to plot" (with a reset button when nothing is
  selected) or "No positive values for a log scale"; empty chips and stats-table
  notes while the ranking stays populated.
- **Info/notes** — aligned-mode omission note (`.chart-note`), ranking footnote,
  metric description and country limit hint.

## Moving away from the single-page original

The original `index.html` set `body { font: 10px sans-serif }` and a handful of
SVG rules, then stacked three fixed-width charts with default browser controls:
no spacing system, no visual hierarchy, no responsive behaviour, no
distinction between USA and other series beyond `category10` order. The rebuild
replaces that with tokens, reusable card/control/chart styles and explicit
responsive rules, while keeping the single static page and D3-only rendering —
no CSS framework was added. See [MIGRATION.md](MIGRATION.md) for the comparison.
