/**
 * Latest-statistics table for the selected countries, built from
 * `getLatestStats` rows.
 */

import { formatNumber } from '../lib/format.js';
import { getLatestStats } from '../lib/covidData.js';
import { createCountryColorScale, isUsa } from '../charts/theme.js';
import { formatMetricValue } from './formatMetric.js';
import { createEmptyState } from './states.js';

/** Column definitions: key, header label, formatter and metric id when applicable. */
const COLUMNS = [
    { key: 'totalCases', label: 'Total cases', metric: 'total_cases' },
    { key: 'totalDeaths', label: 'Total deaths', metric: 'total_deaths' },
    { key: 'newCasesSmoothed', label: 'New cases (7-day avg)', metric: 'new_cases_smoothed' },
    { key: 'newDeathsSmoothed', label: 'New deaths (7-day avg)', metric: 'new_deaths_smoothed' },
    { key: 'totalCasesPerMillion', label: 'Cases / million', metric: 'total_cases_per_million' },
    { key: 'totalDeathsPerMillion', label: 'Deaths / million', metric: 'total_deaths_per_million' },
    { key: 'population', label: 'Population', metric: null },
];

/**
 * Create an element with optional class name and text.
 *
 * @param {string} tag - Tag name.
 * @param {string} [className] - Class attribute.
 * @param {string} [text] - Text content.
 * @returns {HTMLElement} New element.
 */
function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

/**
 * Format one cell value for a column.
 *
 * @param {{ metric: string | null }} column - Column definition.
 * @param {unknown} value - Raw value.
 * @returns {string} Formatted cell text.
 */
function formatCell(column, value) {
    if (column.metric) return formatMetricValue(column.metric, value);
    return formatNumber(value);
}

/**
 * Render the stats table (or an empty state) into a container.
 *
 * Rows can be supplied directly (the preferred path, using `getLatestStats` in
 * the caller) or derived from `options.dataset` and `options.codes`.
 *
 * @param {HTMLElement} container - Mount point.
 * @param {{ rows?: Array<object>, dataset?: object, codes?: string[], colorScale?: Function, emptyTitle?: string, emptyMessage?: string }} options - Table data and options.
 * @returns {HTMLElement} Rendered table wrapper or empty state.
 */
export function renderStatsTable(container, options = {}) {
    const {
        colorScale: providedScale = null,
        emptyTitle = 'No countries selected',
        emptyMessage = 'Add a country to see its latest statistics side by side.',
    } = options;
    const rows = Array.isArray(options.rows)
        ? options.rows
        : options.dataset
          ? getLatestStats(
                options.dataset,
                Array.isArray(options.codes) ? options.codes : []
            )
          : [];
    const colorScale =
        typeof providedScale === 'function'
            ? providedScale
            : createCountryColorScale(rows.map((row) => row.code));

    container.replaceChildren();

    if (rows.length === 0) {
        const empty = createEmptyState({
            title: emptyTitle,
            message: emptyMessage,
            testId: 'stats-empty',
        });
        container.append(empty);
        return empty;
    }

    const wrapper = element('div', 'table-scroll');
    const table = element('table', 'stats-table');
    table.dataset.table = 'stats';
    const caption = element(
        'caption',
        'visually-hidden',
        'Latest available COVID-19 statistics for the selected countries'
    );

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    const countryHead = element('th', '', 'Country');
    countryHead.scope = 'col';
    headRow.append(countryHead);
    for (const column of COLUMNS) {
        const th = element('th', 'num', column.label);
        th.scope = 'col';
        th.dataset.col = column.key;
        headRow.append(th);
    }
    thead.append(headRow);

    const tbody = document.createElement('tbody');
    for (const row of rows) {
        const tr = document.createElement('tr');
        tr.dataset.code = row.code;
        if (isUsa(row.code)) tr.className = 'is-usa';

        const th = document.createElement('th');
        th.scope = 'row';
        const country = element('span', 'stats-table__country');
        const swatch = element('span', 'stats-table__swatch');
        swatch.style.backgroundColor = colorScale(row.code);
        swatch.setAttribute('aria-hidden', 'true');
        const name = element('span', 'stats-table__name', row.location || row.code);
        country.append(swatch, name);
        th.append(country);

        tr.append(th);
        for (const column of COLUMNS) {
            const td = element('td', 'num', formatCell(column, row[column.key]));
            td.dataset.col = column.key;
            if (row[column.key] === null || row[column.key] === undefined) {
                td.classList.add('is-missing');
            }
            tr.append(td);
        }
        tbody.append(tr);
    }

    table.append(caption, thead, tbody);
    wrapper.append(table);
    container.append(wrapper);
    return wrapper;
}
