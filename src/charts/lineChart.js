/**
 * Multi-country comparison line chart built with D3 v7 on a responsive SVG
 * (`viewBox="0 0 860 420"`, width 100%). Supports two x-axis modes:
 *
 * - `timeline`: calendar dates (UTC time scale).
 * - `aligned`: days since each country reached the 100-case / 100-death
 *   threshold (numeric scale supplied by `alignSeriesByThreshold`).
 *
 * Log scale definition: on a `log` scale only strictly positive values (> 0)
 * are plotted and used to compute the y domain; zero and negative points are
 * omitted from paths and hover markers. When no selected series has a positive
 * value, the chart shows an explanatory empty state instead of an SVG.
 */

import * as d3 from 'd3';
import { getMetric } from '../lib/covidData.js';
import { clamp, formatDate } from '../lib/format.js';
import { createCountryColorScale, isUsa } from './theme.js';
import { formatAxisTick, formatMetricValue } from '../components/formatMetric.js';
import { createEmptyIcon } from '../components/states.js';

export const LINE_CHART_WIDTH = 860;
export const LINE_CHART_HEIGHT = 420;
export const LINE_CHART_MARGIN = { top: 26, right: 26, bottom: 58, left: 66 };

const INNER_WIDTH =
    LINE_CHART_WIDTH - LINE_CHART_MARGIN.left - LINE_CHART_MARGIN.right;
const INNER_HEIGHT =
    LINE_CHART_HEIGHT - LINE_CHART_MARGIN.top - LINE_CHART_MARGIN.bottom;
const DAY_MS = 86400000;
const SVG_NS = 'http://www.w3.org/2000/svg';

let chartSequence = 0;

/**
 * Parse an ISO calendar day into a UTC midnight Date.
 *
 * @param {string} iso - Date in `YYYY-MM-DD` form.
 * @returns {Date} UTC date (may be Invalid Date for malformed input).
 */
function parseIsoDay(iso) {
    return new Date(`${iso}T00:00:00Z`);
}

/**
 * Resolve the aligned-mode x value (days since anchor) for one point.
 *
 * @param {{ day?: number, date?: string }} point - Aligned data point.
 * @param {number} index - Fallback index when no day/date is available.
 * @param {string | null} anchorDate - Anchor ISO date when provided.
 * @returns {number} Day offset from the anchor.
 */
function toDayNumber(point, index, anchorDate) {
    if (typeof point.day === 'number' && Number.isFinite(point.day)) return point.day;
    if (anchorDate && point.date) {
        const diff = parseIsoDay(point.date).getTime() - parseIsoDay(anchorDate).getTime();
        if (Number.isFinite(diff)) return Math.round(diff / DAY_MS);
    }
    return index;
}

/**
 * Normalise incoming series into finite points with numeric x-values.
 *
 * @param {Array<object>} series - Raw comparison series.
 * @param {'timeline' | 'aligned'} mode - X-axis mode.
 * @returns {Array<{ code: string, label: string, anchorDate: string | null, threshold: number | null, points: Array<{ xv: Date | number, date: string | null, value: number }>, valueByKey: Map<string | number, number> }>} Normalised entries.
 */
function normalizeSeries(series, mode) {
    const normalized = [];
    for (const entry of Array.isArray(series) ? series : []) {
        if (!entry || typeof entry.code !== 'string' || !Array.isArray(entry.values)) continue;
        const points = [];
        const valueByKey = new Map();
        for (let index = 0; index < entry.values.length; index += 1) {
            const point = entry.values[index];
            if (!point || typeof point.value !== 'number' || !Number.isFinite(point.value)) {
                continue;
            }
            if (mode === 'aligned') {
                const day = toDayNumber(point, index, entry.anchorDate || null);
                const date = typeof point.date === 'string' ? point.date : null;
                points.push({ xv: day, date, value: point.value });
                valueByKey.set(day, point.value);
            } else {
                if (typeof point.date !== 'string') continue;
                const day = parseIsoDay(point.date);
                if (Number.isNaN(day.getTime())) continue;
                points.push({ xv: day, date: point.date, value: point.value });
                valueByKey.set(point.date, point.value);
            }
        }
        if (points.length === 0) continue;
        if (mode === 'aligned') points.sort((a, b) => a.xv - b.xv);
        normalized.push({
            code: entry.code,
            label:
                typeof entry.label === 'string' && entry.label.trim() !== ''
                    ? entry.label
                    : entry.code,
            anchorDate: typeof entry.anchorDate === 'string' ? entry.anchorDate : null,
            threshold: typeof entry.threshold === 'number' ? entry.threshold : null,
            points,
            valueByKey,
        });
    }
    return normalized;
}

/**
 * Render an inline empty state inside the chart container.
 *
 * @param {HTMLElement} container - Chart mount point.
 * @param {{ title: string, message: string, testId: string }} options - Copy.
 * @returns {HTMLElement} The empty state element.
 */
function buildEmptyChart(container, { title, message, testId }) {
    const wrapper = document.createElement('div');
    wrapper.className = 'chart-empty';
    wrapper.dataset.empty = testId;
    wrapper.setAttribute('role', 'status');

    const icon = document.createElement('span');
    icon.className = 'chart-empty__icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.append(createEmptyIcon());

    const heading = document.createElement('p');
    heading.className = 'chart-empty__title';
    heading.textContent = title;

    const text = document.createElement('p');
    text.className = 'chart-empty__text';
    text.textContent = message;

    wrapper.append(icon, heading, text);
    container.append(wrapper);
    return wrapper;
}

/**
 * Render the comparison line chart.
 *
 * @param {HTMLElement} container - Chart mount point.
 * @param {{
 *   series?: Array<object>,
 *   metric?: string,
 *   mode?: 'timeline' | 'aligned',
 *   scale?: 'linear' | 'log',
 *   colorScale?: Function,
 *   unit?: 'cases' | 'deaths',
 *   threshold?: number,
 *   emptyMessage?: string
 * }} [options] - Chart configuration.
 * @returns {SVGElement | null} The rendered SVG, or `null` for empty states.
 */
export function renderLineChart(container, options = {}) {
    container.replaceChildren();
    container.classList.add('line-chart');

    const {
        series = [],
        metric: metricOption = '',
        mode: modeOption = 'timeline',
        scale: scaleOption = 'linear',
        colorScale: providedScale = null,
        emptyMessage = '',
    } = options;
    const mode = modeOption === 'aligned' ? 'aligned' : 'timeline';
    const scaleType = scaleOption === 'log' ? 'log' : 'linear';
    const metricDef = getMetric(metricOption);
    const metricId = metricDef ? metricDef.id : String(metricOption || '');
    const metricLabel = metricDef ? metricDef.label : metricId || 'Value';
    const unit = options.unit || (metricId.includes('deaths') ? 'deaths' : 'cases');
    const threshold = typeof options.threshold === 'number' ? options.threshold : 100;

    const entries = normalizeSeries(series, mode);
    if (entries.length === 0) {
        buildEmptyChart(container, {
            title: 'No data to plot',
            message:
                emptyMessage ||
                `No ${metricLabel.toLowerCase()} values are available for the selected countries.`,
            testId: 'chart-empty',
        });
        return null;
    }

    const colorScale =
        typeof providedScale === 'function'
            ? providedScale
            : createCountryColorScale(entries.map((entry) => entry.code));

    const allValues = entries.flatMap((entry) => entry.points.map((point) => point.value));
    let plottedValues = allValues;
    if (scaleType === 'log') {
        plottedValues = allValues.filter((value) => value > 0);
        if (plottedValues.length === 0) {
            buildEmptyChart(container, {
                title: 'No positive values for a log scale',
                message:
                    'Every value in the selected series is zero or negative. Turn off log scale or choose another metric to see this comparison.',
                testId: 'chart-log-empty',
            });
            return null;
        }
    }

    /* X keys: unique ISO dates (timeline) or day numbers (aligned) ---------- */
    const keySet = new Map();
    for (const entry of entries) {
        for (const point of entry.points) {
            const key = mode === 'aligned' ? point.xv : point.date;
            keySet.set(key, true);
        }
    }
    const keys = [...keySet.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const keyPositions = keys.map((key) =>
        mode === 'aligned' ? key : parseIsoDay(key).getTime()
    );
    const keyToPlotX = new Map();

    /* Scales ---------------------------------------------------------------- */
    let xDomain;
    if (mode === 'aligned') {
        const minKey = keys[0];
        const maxKey = keys[keys.length - 1];
        xDomain = minKey === maxKey ? [minKey, minKey + 1] : [minKey, maxKey];
    } else {
        const minTime = keyPositions[0];
        const maxTime = keyPositions[keyPositions.length - 1];
        xDomain =
            minTime === maxTime
                ? [new Date(minTime - DAY_MS), new Date(maxTime + DAY_MS)]
                : [new Date(minTime), new Date(maxTime)];
    }
    const x =
        mode === 'aligned'
            ? d3.scaleLinear().domain(xDomain).range([0, INNER_WIDTH])
            : d3.scaleUtc().domain(xDomain).range([0, INNER_WIDTH]);

    let y;
    if (scaleType === 'log') {
        let low = d3.min(plottedValues);
        let high = d3.max(plottedValues);
        if (low === high) {
            low = low / 2;
            high = high * 1.6;
        }
        y = d3.scaleLog().domain([low, high]).range([INNER_HEIGHT, 0]);
    } else {
        const minValue = d3.min(plottedValues);
        const maxValue = d3.max(plottedValues);
        let low = Math.min(0, minValue);
        let high = Math.max(0, maxValue);
        if (low === high) high = low + 1;
        y = d3.scaleLinear().domain([low, high]).nice(5).range([INNER_HEIGHT, 0]);
    }

    /* Ticks ------------------------------------------------------------------ */
    let xTickValues;
    let xTickFormat;
    let xAxisTitle;
    if (mode === 'aligned') {
        xTickFormat = (value) => d3.format('d')(Number(value));
        xAxisTitle = `Days since ${threshold} ${unit}`;
        const integerTicks = x.ticks(6).filter((value) => Number.isInteger(value));
        xTickValues = integerTicks.length > 0 ? integerTicks : xDomain.slice();
    } else {
        xTickFormat = (value) => formatDate(value, 'short');
        xAxisTitle = 'Date';
        xTickValues = x.ticks(6);
    }
    let yTickValues;
    if (scaleType === 'log') {
        const generated = y.ticks(5);
        yTickValues = generated.length > 0 ? generated : y.domain().slice();
    } else {
        yTickValues = y.ticks(6);
    }

    /* SVG scaffold ----------------------------------------------------------- */
    const uid = ++chartSequence;
    const plotCode = entries.map((entry) => entry.label).join(', ');
    const titleText =
        mode === 'aligned'
            ? `${metricLabel} since ${threshold} ${unit}`
            : `${metricLabel} over time`;
    const ariaLabel = `Line chart of ${metricLabel} ${
        mode === 'aligned' ? `by days since ${threshold} ${unit}` : 'over time'
    } for ${plotCode}${scaleType === 'log' ? ', log scale' : ''}`;
    const firstDate = mode === 'timeline' ? formatDate(keys[0], 'medium') : '';
    const lastDate =
        mode === 'timeline' ? formatDate(keys[keys.length - 1], 'medium') : '';
    const descText =
        mode === 'aligned'
            ? `Line chart comparing ${metricLabel.toLowerCase()} for ${plotCode}. Day 0 is the date each country reached ${threshold} ${unit}.`
            : `Line chart comparing ${metricLabel.toLowerCase()} for ${plotCode} from ${firstDate} to ${lastDate}${scaleType === 'log' ? ', plotted on a logarithmic scale' : ''}.`;

    const wrap = document.createElement('div');
    wrap.className = 'chart-wrap';

    const svg = d3
        .select(wrap)
        .append('svg')
        .attr('class', 'line-chart__svg')
        .attr('viewBox', `0 0 ${LINE_CHART_WIDTH} ${LINE_CHART_HEIGHT}`)
        .attr('preserveAspectRatio', 'xMidYMid meet')
        .attr('role', 'img')
        .attr('aria-label', ariaLabel)
        .attr('data-mode', mode)
        .attr('data-scale', scaleType);

    svg.append('title').attr('id', `line-chart-title-${uid}`).text(titleText);
    svg.append('desc').attr('id', `line-chart-desc-${uid}`).text(descText);
    svg.attr('aria-describedby', `line-chart-desc-${uid}`);

    const plot = svg
        .append('g')
        .attr('class', 'plot')
        .attr('transform', `translate(${LINE_CHART_MARGIN.left},${LINE_CHART_MARGIN.top})`);

    plot.append('g')
        .attr('class', 'grid grid--y')
        .call(
            d3
                .axisLeft(y)
                .tickValues(yTickValues)
                .tickSize(-INNER_WIDTH)
                .tickFormat(() => '')
        );
    plot.append('g')
        .attr('class', 'grid grid--x')
        .attr('transform', `translate(0,${INNER_HEIGHT})`)
        .call(
            d3
                .axisBottom(x)
                .tickValues(xTickValues)
                .tickSize(-INNER_HEIGHT)
                .tickFormat(() => '')
        );

    const seriesLayer = plot.append('g').attr('class', 'series-layer');

    /* Series paths and end markers ------------------------------------------ */
    const plottedByCode = new Map();
    const lineGenerator = d3
        .line()
        .x((point) => x(point.xv))
        .y((point) => y(point.value))
        .curve(d3.curveMonotoneX);

    for (const entry of entries) {
        const plotted = entry.points.filter(
            (point) => scaleType !== 'log' || point.value > 0
        );
        plottedByCode.set(entry.code, plotted);
        const color = colorScale(entry.code);
        const group = seriesLayer
            .append('g')
            .attr('class', `series${isUsa(entry.code) ? ' series--usa' : ''}`)
            .attr('data-series-code', entry.code)
            .attr('data-point-count', plotted.length);
        if (plotted.length === 0) continue;

        group
            .append('path')
            .datum(plotted)
            .attr('class', 'series-line')
            .attr('data-code', entry.code)
            .attr('d', lineGenerator)
            .attr('stroke', color);

        const lastPoint = plotted[plotted.length - 1];
        group
            .append('circle')
            .attr('class', 'series-end')
            .attr('data-code', entry.code)
            .attr('cx', x(lastPoint.xv))
            .attr('cy', y(lastPoint.value))
            .attr('r', isUsa(entry.code) ? 4.5 : 3.5)
            .attr('fill', color);
    }

    plot.append('g')
        .attr('class', 'axis axis--x')
        .attr('transform', `translate(0,${INNER_HEIGHT})`)
        .call(
            d3
                .axisBottom(x)
                .tickValues(xTickValues)
                .tickFormat(xTickFormat)
                .tickSizeOuter(0)
                .tickPadding(9)
        );
    plot.append('g')
        .attr('class', 'axis axis--y')
        .call(
            d3
                .axisLeft(y)
                .tickValues(yTickValues)
                .tickFormat((value) => formatAxisTick(value))
                .tickSizeOuter(0)
                .tickPadding(9)
        );

    plot.append('text')
        .attr('class', 'axis-label axis-label--x')
        .attr('x', INNER_WIDTH / 2)
        .attr('y', INNER_HEIGHT + 44)
        .attr('text-anchor', 'middle')
        .text(xAxisTitle);
    plot.append('text')
        .attr('class', 'axis-label axis-label--y')
        .attr('transform', `translate(-46,${INNER_HEIGHT / 2}) rotate(-90)`)
        .attr('text-anchor', 'middle')
        .text(`${metricLabel}${scaleType === 'log' ? ' (log scale)' : ''}`);

    keyToPlotX.clear();
    for (const key of keys) {
        keyToPlotX.set(key, x(mode === 'aligned' ? key : parseIsoDay(key)));
    }

    /* Legend with highlight-on-hover/focus -------------------------------- */
    const legend = document.createElement('div');
    legend.className = 'chart-legend';
    legend.dataset.legend = 'true';
    legend.setAttribute('role', 'group');
    legend.setAttribute('aria-label', 'Legend: highlight a country');

    const clearHighlight = () => {
        seriesLayer.selectAll('g.series').classed('is-dimmed', false);
        for (const item of legend.querySelectorAll('.legend-item')) {
            item.classList.remove('is-dimmed');
        }
    };
    const highlight = (code) => {
        for (const group of seriesLayer.selectAll('g.series').nodes()) {
            group.classList.toggle('is-dimmed', group.getAttribute('data-series-code') !== code);
        }
        for (const item of legend.querySelectorAll('.legend-item')) {
            item.classList.toggle('is-dimmed', item.dataset.code !== code);
        }
    };

    for (const entry of entries) {
        const color = colorScale(entry.code);
        const plotted = plottedByCode.get(entry.code) || [];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `legend-item legend-item--button${
            plotted.length === 0 ? ' is-muted' : ''
        }`;
        button.dataset.code = entry.code;
        button.dataset.legendCode = entry.code;
        button.title = `Highlight ${entry.label} in the chart`;

        const swatch = document.createElement('span');
        swatch.className = 'legend-swatch legend-swatch--line';
        swatch.style.backgroundColor = color;
        swatch.setAttribute('aria-hidden', 'true');

        const label = document.createElement('span');
        label.className = 'legend-item__label';
        label.textContent = entry.label;

        const meta = document.createElement('span');
        meta.className = 'legend-item__meta';
        if (plotted.length === 0) {
            meta.textContent = 'not on log scale';
        } else {
            const lastPoint = plotted[plotted.length - 1];
            meta.textContent = formatMetricValue(metricId, lastPoint.value);
            meta.title =
                mode === 'aligned'
                    ? `Latest value, day ${lastPoint.xv}`
                    : `Latest value on ${formatDate(lastPoint.date, 'medium')}`;
        }

        button.append(swatch, label, meta);
        button.addEventListener('mouseenter', () => highlight(entry.code));
        button.addEventListener('focus', () => highlight(entry.code));
        button.addEventListener('mouseleave', clearHighlight);
        button.addEventListener('blur', clearHighlight);
        legend.append(button);
    }

    container.append(legend, wrap);
    return svg.node();
}
