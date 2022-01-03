/**
 * Accessible data-table alternative for the comparison line chart, wrapped in
 * a collapsible `<details>` element ("View chart data as table").
 */

import { formatDate } from '../lib/format.js';
import { createCountryColorScale } from '../charts/theme.js';
import { formatMetricValue } from './formatMetric.js';

/** Maximum number of rows rendered in the data table. */
const MAX_ROWS = 60;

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
 * Collect the sorted unique x keys (ISO dates for timeline mode, day numbers
 * for aligned mode) across all series.
 *
 * @param {Array<{ values: Array<object> }>} series - Comparison series.
 * @param {'timeline' | 'aligned'} mode - Chart mode.
 * @returns {Array<string | number>} Sorted keys.
 */
function collectKeys(series, mode) {
    const keys = new Map();
    for (const entry of series) {
        for (const point of entry.values || []) {
            const key = mode === 'aligned' ? point.day : point.date;
            if (key === undefined || key === null) continue;
            keys.set(key, true);
        }
    }
    return [...keys.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Reduce the key list to at most {@link MAX_ROWS} entries while keeping the
 * first and last keys.
 *
 * @param {Array<string | number>} keys - Sorted keys.
 * @returns {{ keys: Array<string | number>, sampled: boolean }} Downsampled keys.
 */
function sampleKeys(keys) {
    if (keys.length <= MAX_ROWS) return { keys, sampled: false };
    const step = Math.ceil((keys.length - 1) / (MAX_ROWS - 1));
    const sampled = [];
    for (let index = 0; index < keys.length; index += step) {
        sampled.push(keys[index]);
    }
    const last = keys[keys.length - 1];
    if (sampled[sampled.length - 1] !== last) sampled.push(last);
    return { keys: sampled, sampled: true };
}

/**
 * Render the collapsible chart data table into a container.
 *
 * @param {HTMLElement} container - Mount point.
 * @param {{ series: Array<object>, metric: string, mode?: 'timeline' | 'aligned', colorScale?: Function, threshold?: number, unit?: 'cases' | 'deaths' }} options - Chart series and context.
 * @returns {HTMLElement | null} Rendered details element, or `null` when there is nothing to show.
 */
export function renderLineChartTable(container, options = {}) {
    const {
        series = [],
        metric,
        mode = 'timeline',
        colorScale = createCountryColorScale(series.map((entry) => entry.code)),
        threshold = 100,
        unit = 'cases',
    } = options;

    container.replaceChildren();
    const usable = (Array.isArray(series) ? series : []).filter(
        (entry) => entry && Array.isArray(entry.values) && entry.values.length > 0
    );
    if (usable.length === 0) return null;

    const allKeys = collectKeys(usable, mode);
    const { keys, sampled } = sampleKeys(allKeys);
    const lookups = new Map();
    for (const entry of usable) {
        const map = new Map();
        for (const point of entry.values) {
            const key = mode === 'aligned' ? point.day : point.date;
            map.set(key, point.value);
        }
        lookups.set(entry.code, map);
    }

    const details = element('details', 'chart-data-details');
    details.dataset.chartTable = 'true';
    const summary = element('summary', '', 'View chart data as table');
    const body = element('div', 'chart-data-details__body');
    const scroll = element('div', 'table-scroll');
    const table = element('table', 'chart-data-table');

    const caption = element(
        'caption',
        '',
        sampled
            ? `Sampled chart data (${keys.length} of ${allKeys.length} points) for ${usable
                  .map((entry) => entry.label)
                  .join(', ')}.`
            : `Chart data for ${usable.map((entry) => entry.label).join(', ')}.`
    );

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    const corner = element('th', '', mode === 'aligned' ? 'Day' : 'Date');
    corner.scope = 'col';
    headRow.append(corner);
    for (const entry of usable) {
        const th = element('th', 'num', entry.label);
        th.scope = 'col';
        th.dataset.code = entry.code;
        headRow.append(th);
    }
    thead.append(headRow);

    const tbody = document.createElement('tbody');
    for (const key of keys) {
        const tr = document.createElement('tr');
        let keyLabel;
        if (mode === 'aligned') {
            keyLabel = `Day ${key}`;
            const firstDate = usable
                .map((entry) => (entry.values || []).find((point) => point.day === key))
                .find(Boolean);
            if (firstDate && firstDate.date) {
                keyLabel = `Day ${key} (${formatDate(firstDate.date, 'short')})`;
            }
        } else {
            keyLabel = formatDate(key, 'medium');
        }
        const th = element('th', '', keyLabel);
        th.scope = 'row';
        tr.append(th);
        for (const entry of usable) {
            const lookup = lookups.get(entry.code);
            const hasValue = lookup.has(key) && typeof lookup.get(key) === 'number';
            const value = hasValue ? formatMetricValue(metric, lookup.get(key)) : '—';
            const td = element('td', `num${hasValue ? '' : ' is-muted'}`, value);
            td.dataset.code = entry.code;
            tr.append(td);
        }
        tbody.append(tr);
    }

    table.append(caption, thead, tbody);
    scroll.append(table);
    body.append(scroll);
    details.append(summary, body);
    container.append(details);
    return details;
}
