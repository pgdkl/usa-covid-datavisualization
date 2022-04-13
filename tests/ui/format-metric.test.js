import { describe, it, expect } from 'vitest';
import {
    alignmentContext,
    formatAxisTick,
    formatMetricCompact,
    formatMetricValue,
    isRateMetric,
} from '../../src/components/formatMetric.js';
import { METRICS } from '../../src/lib/covidData.js';

describe('formatMetricValue', () => {
    it('formats count metrics as whole numbers with separators', () => {
        expect(formatMetricValue('total_cases', 8273304)).toBe('8,273,304');
        expect(formatMetricValue('new_cases_smoothed', 59512.857)).toBe('59,513');
        expect(formatMetricValue('total_deaths', 221066)).toBe('221,066');
        expect(formatMetricValue('new_cases', 0)).toBe('0');
        expect(formatMetricValue('new_deaths', 933)).toBe('933');
    });

    it('formats per-million rates with one or two decimals by magnitude', () => {
        expect(formatMetricValue('total_cases_per_million', 24994.676)).toBe('24,994.7');
        expect(formatMetricValue('total_cases_per_million', 15.498)).toBe('15.5');
        expect(formatMetricValue('total_deaths_per_million', 667.868)).toBe('667.9');
        expect(formatMetricValue('total_deaths_per_million', 7.658)).toBe('7.66');
        expect(formatMetricValue('new_cases_smoothed_per_million', 0.802)).toBe('0.80');
        expect(formatMetricValue('new_deaths_per_million', 0.188)).toBe('0.19');
    });

    it('returns an em dash for invalid values', () => {
        expect(formatMetricValue('total_cases', null)).toBe('—');
        expect(formatMetricValue('total_cases', undefined)).toBe('—');
        expect(formatMetricValue('total_cases', Number.NaN)).toBe('—');
        expect(formatMetricValue('total_cases', Number.POSITIVE_INFINITY)).toBe('—');
        expect(formatMetricValue('total_cases', '123')).toBe('—');
        expect(formatMetricValue('total_cases', -0.5)).toBe('-1');
    });

    it('falls back to id heuristics for metrics outside the catalog', () => {
        expect(formatMetricValue('custom_per_million', 3.456)).toBe('3.46');
        expect(formatMetricValue('custom_count', 1234.6)).toBe('1,235');
    });
});

describe('formatMetricCompact', () => {
    it('uses compact notation for large counts and rates', () => {
        expect(formatMetricCompact('total_cases', 8273304)).toBe('8.27M');
        expect(formatMetricCompact('new_cases_smoothed', 59512.857)).toBe('59.51K');
        expect(formatMetricCompact('total_cases_per_million', 24994.676)).toBe('24.99K');
        expect(formatMetricCompact('new_cases', 984)).toBe('984');
    });

    it('keeps rate decimals under one thousand', () => {
        expect(formatMetricCompact('new_cases_smoothed_per_million', 179.796)).toBe('179.8');
        expect(formatMetricCompact('new_deaths_per_million', 2.229)).toBe('2.23');
    });

    it('returns an em dash for invalid values', () => {
        expect(formatMetricCompact('total_cases', null)).toBe('—');
        expect(formatMetricCompact('total_cases', Number.NaN)).toBe('—');
    });
});

describe('formatAxisTick', () => {
    it('formats integers, fractions and large values for axis ticks', () => {
        expect(formatAxisTick(0)).toBe('0');
        expect(formatAxisTick(500)).toBe('500');
        expect(formatAxisTick(2500)).toBe('2,500');
        expect(formatAxisTick(1000000)).toBe('1M');
        expect(formatAxisTick(12345678)).toBe('12.35M');
        expect(formatAxisTick(2.345)).toBe('2.3');
        expect(formatAxisTick(0.5)).toBe('0.5');
        expect(formatAxisTick(-5)).toBe('-5');
        expect(formatAxisTick(-0.5)).toBe('-0.5');
    });

    it('returns an empty string for non-numeric ticks', () => {
        expect(formatAxisTick('abc')).toBe('');
        expect(formatAxisTick(null)).toBe('');
        expect(formatAxisTick(Number.NaN)).toBe('');
    });
});

describe('isRateMetric and alignmentContext', () => {
    it('detects the per-million metric group from the catalog', () => {
        const rates = METRICS.filter((metric) => metric.group === 'rates');
        const counts = METRICS.filter((metric) => metric.group !== 'rates');
        expect(rates.length).toBeGreaterThan(0);
        for (const metric of rates) expect(isRateMetric(metric.id)).toBe(true);
        for (const metric of counts) expect(isRateMetric(metric.id)).toBe(false);
        expect(isRateMetric('anything_per_million')).toBe(true);
        expect(isRateMetric('new_cases')).toBe(false);
    });

    it('chooses deaths or cases as the aligned threshold base', () => {
        for (const metric of METRICS) {
            const context = alignmentContext(metric.id);
            if (metric.id.includes('deaths')) {
                expect(context).toEqual({ baseMetric: 'total_deaths', unit: 'deaths' });
            } else {
                expect(context).toEqual({ baseMetric: 'total_cases', unit: 'cases' });
            }
        }
    });
});
