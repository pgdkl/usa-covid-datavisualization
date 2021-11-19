/**
 * Formatting helpers tailored to the metric catalog. Count metrics are shown
 * as whole numbers with grouping separators; per-million rates keep one or
 * two decimals depending on magnitude. Invalid values fall back to `—`.
 */

import { formatCompact, formatNumber } from '../lib/format.js';
import { getMetric } from '../lib/covidData.js';

/**
 * Check whether a value is a finite number.
 *
 * @param {unknown} value - Candidate value.
 * @returns {boolean} True for finite numbers.
 */
function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Check whether a metric is expressed per million people.
 *
 * @param {string} metricId - Metric id.
 * @returns {boolean} True for rate metrics.
 */
export function isRateMetric(metricId) {
    const metric = getMetric(metricId);
    if (metric) return metric.group === 'rates';
    return typeof metricId === 'string' && metricId.includes('per_million');
}

/**
 * Format a metric value for tooltips, tables, bars and cards.
 *
 * @param {string} metricId - Metric id used to pick the precision.
 * @param {unknown} value - Raw numeric value.
 * @returns {string} Formatted value, or `—` when the value is not finite.
 */
export function formatMetricValue(metricId, value) {
    if (!isFiniteNumber(value)) return '—';
    if (!isRateMetric(metricId)) return formatNumber(value);
    const magnitude = Math.abs(value);
    const decimals = magnitude > 0 && magnitude < 10 ? 2 : 1;
    return formatNumber(value, { decimals });
}

/**
 * Format a metric value compactly for axis ticks and secondary notes.
 *
 * @param {string} metricId - Metric id.
 * @param {unknown} value - Raw numeric value.
 * @returns {string} Compact value such as `8.27M`, or `—`.
 */
export function formatMetricCompact(metricId, value) {
    if (!isFiniteNumber(value)) return '—';
    if (!isRateMetric(metricId)) return formatCompact(value);
    const magnitude = Math.abs(value);
    if (magnitude >= 1000) return formatCompact(value);
    return formatMetricValue(metricId, value);
}

/**
 * Format an axis tick value: compact for large numbers, fixed decimals for
 * fractional rates.
 *
 * @param {unknown} value - Tick value.
 * @returns {string} Tick label.
 */
export function formatAxisTick(value) {
    if (!isFiniteNumber(value)) return '';
    const magnitude = Math.abs(value);
    if (magnitude >= 10000 || (magnitude > 0 && magnitude < 1)) return formatCompact(value);
    if (Number.isInteger(value)) return formatNumber(value);
    return formatNumber(value, { decimals: magnitude < 10 ? 1 : 0 });
}

/**
 * Describe the unit used by the aligned ("since 100") view for a metric.
 *
 * @param {string} metricId - Metric id.
 * @returns {{ baseMetric: 'total_deaths' | 'total_cases', unit: 'deaths' | 'cases' }} Alignment context.
 */
export function alignmentContext(metricId) {
    const isDeath = typeof metricId === 'string' && metricId.includes('deaths');
    return isDeath
        ? { baseMetric: 'total_deaths', unit: 'deaths' }
        : { baseMetric: 'total_cases', unit: 'cases' };
}
