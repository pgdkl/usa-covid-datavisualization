/**
 * Ranking bar chart: horizontal bars for the top countries by the latest
 * value of the current metric. Rows are real `<button>` elements so they are
 * keyboard operable and announce their value; clicking a row adds that country
 * to the line-chart comparison (rows already in the comparison are disabled).
 */

import * as d3 from 'd3';
import { getMetric } from '../lib/covidData.js';
import { formatMetricValue } from '../components/formatMetric.js';
import {
    barColorFor,
    createCountryColorScale,
    isUsa,
} from './theme.js';

/**
 * Convert a value into a bar width percentage (0–100).
 *
 * @param {number} value - Row value.
 * @param {number} maxValue - Largest value in the ranking.
 * @returns {number} Width percentage.
 */
function barWidth(value, maxValue) {
    if (!(maxValue > 0) || !(value > 0)) return 0;
    return Math.max(2, Math.min(100, (value / maxValue) * 100));
}

/**
 * Render the ranking bar chart into a container.
 *
 * @param {HTMLElement} container - Mount point.
 * @param {{
 *   rows?: Array<{ rank: number, code: string, location: string, value: number }>,
 *   metric?: string,
 *   onAddCountry?: (code: string) => void,
 *   selectedCodes?: string[],
 *   colorScale?: Function,
 *   atLimit?: boolean
 * }} [options] - Ranking rows and interaction context.
 * @returns {HTMLOListElement | null} The rendered list, or `null` when empty.
 */
export function renderRankingChart(container, options = {}) {
    const {
        rows = [],
        metric: metricOption = '',
        onAddCountry = null,
        selectedCodes = [],
        colorScale: providedScale = null,
        atLimit = false,
    } = options;

    const metricDef = getMetric(metricOption);
    const metricId = metricDef ? metricDef.id : String(metricOption || '');
    const metricLabel = metricDef ? metricDef.label : metricId || 'value';
    const selected = Array.isArray(selectedCodes)
        ? selectedCodes.filter((code) => typeof code === 'string')
        : [];
    const colorScale =
        typeof providedScale === 'function'
            ? providedScale
            : createCountryColorScale(selected);

    const root = d3.select(container);
    root.selectAll('*').remove();
    container.classList.add('ranking-chart');
    container.dataset.metric = metricId;

    const list = (Array.isArray(rows) ? rows : []).filter(
        (row) =>
            row &&
            typeof row.code === 'string' &&
            typeof row.value === 'number' &&
            Number.isFinite(row.value)
    );

    if (list.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'ranking-empty';
        empty.dataset.empty = 'ranking-empty';
        empty.textContent = 'No ranking data is available for this metric in this dataset.';
        container.append(empty);
        return null;
    }

    const maxValue = d3.max(list, (row) => row.value) || 0;

    const ol = root
        .append('ol')
        .attr('class', 'rank-list')
        .attr('data-ranking-list', 'true')
        .attr(
            'aria-label',
            `Top ${list.length} countries ranked by ${metricLabel.toLowerCase()} (latest value)`
        );

    const items = ol
        .selectAll('li')
        .data(list, (row) => row.code)
        .join('li')
        .attr('class', 'rank-list__item');

    const buttons = items
        .append('button')
        .attr('type', 'button')
        .attr('class', (row) => {
            const classes = ['rank-row'];
            if (isUsa(row.code)) classes.push('rank-row--usa');
            if (selected.includes(row.code)) classes.push('is-selected');
            return classes.join(' ');
        })
        .attr('data-code', (row) => row.code)
        .attr('data-rank', (row) => row.rank)
        .attr('data-value', (row) => row.value)
        .attr('data-selected', (row) => (selected.includes(row.code) ? 'true' : 'false'))
        .attr('aria-label', (row) => {
            const formatted = formatMetricValue(metricId, row.value);
            const stateLabel = selected.includes(row.code)
                ? 'Already in the comparison.'
                : atLimit
                  ? 'Comparison is full with 6 countries.'
                  : 'Add to comparison.';
            return `Rank ${row.rank}: ${row.location}, ${formatted} ${metricLabel}. ${stateLabel}`;
        })
        .attr('title', (row) => {
            if (selected.includes(row.code)) return `${row.location} is already in the comparison`;
            if (atLimit) {
                return `Remove a country before adding ${row.location} (limit 6)`;
            }
            return `Add ${row.location} to the comparison`;
        })
        .property('disabled', (row) => selected.includes(row.code))
        .on('click', (event, row) => {
            if (selected.includes(row.code)) return;
            if (typeof onAddCountry === 'function') onAddCountry(row.code);
        });

    buttons
        .append('span')
        .attr('class', 'rank-row__rank')
        .text((row) => `#${row.rank}`);

    buttons
        .append('span')
        .attr('class', 'rank-row__label')
        .text((row) => row.location);

    const tracks = buttons
        .append('span')
        .attr('class', 'rank-row__track')
        .attr('aria-hidden', 'true');

    tracks
        .append('span')
        .attr('class', 'rank-row__bar')
        .attr('data-bar', 'true')
        .style('width', (row) => `${barWidth(row.value, maxValue)}%`)
        .style('background-color', (row) =>
            barColorFor(row.code, { colorScale, selectedCodes: selected })
        );

    buttons
        .append('span')
        .attr('class', 'rank-row__value')
        .text((row) => formatMetricValue(metricId, row.value));

    buttons
        .append('span')
        .attr('class', 'rank-row__action')
        .attr('aria-hidden', 'true')
        .text((row) => (selected.includes(row.code) ? 'In chart' : '+ Add'));

    const footnote = root
        .append('p')
        .attr('class', 'ranking-footnote')
        .attr('data-ranking-footnote', 'true')
        .text(
            'Latest available value per country. Select a row to add it to the comparison; the World aggregate is not ranked.'
        );

    void footnote;
    return ol.node();
}
