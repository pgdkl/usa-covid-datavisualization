import { describe, it, expect } from 'vitest';
import {
    getMetricSeries,
    getComparisonSeries,
    latestPoint,
} from '../../src/lib/covidData.js';

function createCountry() {
    return {
        location: 'United States',
        data: [
            { date: '2020-01-01', new_cases: 10, total_cases: 100, new_cases_smoothed: 0, note: 'x' },
            { date: '2020-01-02', new_cases: null, total_cases: 120, new_cases_smoothed: 5 },
            { date: '2020-01-03', new_cases: Number.NaN, total_cases: 130, new_cases_smoothed: 7.5 },
            { date: '2020-01-04', total_cases: 140, new_cases_smoothed: '12' },
            { date: '2020-01-05', new_cases: 0, total_cases: 0, new_cases_smoothed: Infinity },
            { date: '2020-01-06', new_cases: 4, total_cases: 150, new_cases_smoothed: 0 },
        ],
    };
}

function createDataset() {
    const usa = createCountry();
    return {
        countries: {
            USA: usa,
            IND: {
                location: 'India',
                data: [
                    { date: '2020-01-01', new_cases: 2, total_cases: 20 },
                    { date: '2020-01-03', new_cases: 6, total_cases: 60 },
                ],
            },
            EMPTY: { location: 'Empty', data: [] },
            OWID_WRL: {
                location: 'World',
                data: [
                    { date: '2020-01-02', new_cases: 100 },
                    { date: '2020-01-04', new_cases: 200 },
                ],
            },
        },
    };
}

describe('getMetricSeries', () => {
    it('returns finite values in ascending date order and keeps zeros', () => {
        const country = createCountry();
        expect(getMetricSeries(country, 'new_cases')).toEqual([
            { date: '2020-01-01', value: 10 },
            { date: '2020-01-05', value: 0 },
            { date: '2020-01-06', value: 4 },
        ]);
        expect(getMetricSeries(country, 'new_cases_smoothed')).toEqual([
            { date: '2020-01-01', value: 0 },
            { date: '2020-01-02', value: 5 },
            { date: '2020-01-03', value: 7.5 },
            { date: '2020-01-06', value: 0 },
        ]);
        expect(getMetricSeries(country, 'total_cases')).toEqual([
            { date: '2020-01-01', value: 100 },
            { date: '2020-01-02', value: 120 },
            { date: '2020-01-03', value: 130 },
            { date: '2020-01-04', value: 140 },
            { date: '2020-01-05', value: 0 },
            { date: '2020-01-06', value: 150 },
        ]);
    });

    it('does not include fields other than date and value', () => {
        const [point] = getMetricSeries(createCountry(), 'total_cases');
        expect(Object.keys(point).sort()).toEqual(['date', 'value']);
    });

    it('applies inclusive from and to filters', () => {
        const country = createCountry();
        expect(getMetricSeries(country, 'total_cases', { from: '2020-01-02', to: '2020-01-05' })).toEqual([
            { date: '2020-01-02', value: 120 },
            { date: '2020-01-03', value: 130 },
            { date: '2020-01-04', value: 140 },
            { date: '2020-01-05', value: 0 },
        ]);
        expect(getMetricSeries(country, 'total_cases', { from: '2020-01-04' })).toEqual([
            { date: '2020-01-04', value: 140 },
            { date: '2020-01-05', value: 0 },
            { date: '2020-01-06', value: 150 },
        ]);
        expect(getMetricSeries(country, 'total_cases', { to: '2020-01-02' })).toEqual([
            { date: '2020-01-01', value: 100 },
            { date: '2020-01-02', value: 120 },
        ]);
    });

    it('returns an empty series for empty or inverted ranges', () => {
        const country = createCountry();
        expect(getMetricSeries(country, 'total_cases', { from: '2021-01-01' })).toEqual([]);
        expect(getMetricSeries(country, 'total_cases', { to: '2019-01-01' })).toEqual([]);
        expect(getMetricSeries(country, 'total_cases', { from: '2020-01-05', to: '2020-01-02' })).toEqual([]);
        expect(getMetricSeries(country, 'total_cases', { from: '2020-01-10', to: '2020-01-20' })).toEqual([]);
    });

    it('sorts unsorted rows defensively without mutating the input', () => {
        const country = {
            data: [
                { date: '2020-01-03', new_cases: 3 },
                { date: '2020-01-01', new_cases: 1 },
                { date: '2020-01-02', new_cases: 2 },
            ],
        };
        expect(getMetricSeries(country, 'new_cases')).toEqual([
            { date: '2020-01-01', value: 1 },
            { date: '2020-01-02', value: 2 },
            { date: '2020-01-03', value: 3 },
        ]);
        expect(country.data.map((row) => row.date)).toEqual(['2020-01-03', '2020-01-01', '2020-01-02']);
    });

    it('skips rows without a usable date', () => {
        const country = {
            data: [
                null,
                'row',
                { new_cases: 5 },
                { date: 20200101, new_cases: 5 },
                { date: '2020-01-02', new_cases: 7 },
            ],
        };
        expect(getMetricSeries(country, 'new_cases')).toEqual([{ date: '2020-01-02', value: 7 }]);
    });

    it('returns an empty series for unknown metrics or malformed countries', () => {
        const country = createCountry();
        expect(getMetricSeries(country, 'unknown_metric')).toEqual([]);
        expect(getMetricSeries(country, 'note')).toEqual([]);
        expect(getMetricSeries(country, null)).toEqual([]);
        expect(getMetricSeries(country, 42)).toEqual([]);
        expect(getMetricSeries(null, 'new_cases')).toEqual([]);
        expect(getMetricSeries({}, 'new_cases')).toEqual([]);
        expect(getMetricSeries({ data: 'nope' }, 'new_cases')).toEqual([]);
        expect(getMetricSeries(createCountry(), 'new_cases', null)).toEqual(
            getMetricSeries(createCountry(), 'new_cases')
        );
    });
});

describe('getComparisonSeries', () => {
    it('returns labelled series for known codes in input order and skips unknown codes', () => {
        const dataset = createDataset();
        const series = getComparisonSeries(dataset, ['IND', 'XXX', 'USA'], 'new_cases');

        expect(series).toEqual([
            {
                code: 'IND',
                label: 'India',
                values: [
                    { date: '2020-01-01', value: 2 },
                    { date: '2020-01-03', value: 6 },
                ],
            },
            {
                code: 'USA',
                label: 'United States',
                values: [
                    { date: '2020-01-01', value: 10 },
                    { date: '2020-01-05', value: 0 },
                    { date: '2020-01-06', value: 4 },
                ],
            },
        ]);
    });

    it('forwards from and to filters to each series', () => {
        const series = getComparisonSeries(createDataset(), ['USA', 'IND'], 'new_cases', {
            from: '2020-01-02',
            to: '2020-01-05',
        });
        expect(series.map((entry) => entry.values)).toEqual([
            [{ date: '2020-01-05', value: 0 }],
            [{ date: '2020-01-03', value: 6 }],
        ]);
    });

    it('includes known countries with empty data and aggregates when requested', () => {
        const dataset = createDataset();
        const series = getComparisonSeries(dataset, ['EMPTY', 'OWID_WRL'], 'new_cases');
        expect(series).toEqual([
            { code: 'EMPTY', label: 'Empty', values: [] },
            {
                code: 'OWID_WRL',
                label: 'World',
                values: [
                    { date: '2020-01-02', value: 100 },
                    { date: '2020-01-04', value: 200 },
                ],
            },
        ]);
    });

    it('returns an empty array for invalid inputs', () => {
        const dataset = createDataset();
        expect(getComparisonSeries(dataset, [], 'new_cases')).toEqual([]);
        expect(getComparisonSeries(dataset, ['XXX', 'YYY'], 'new_cases')).toEqual([]);
        expect(getComparisonSeries(dataset, null, 'new_cases')).toEqual([]);
        expect(getComparisonSeries(dataset, 'USA', 'new_cases')).toEqual([]);
        expect(getComparisonSeries(null, ['USA'], 'new_cases')).toEqual([]);
    });
});

describe('latestPoint', () => {
    it('returns the last valid point even when trailing rows lack the metric', () => {
        const country = {
            data: [
                { date: '2020-01-01', total_cases: 10 },
                { date: '2020-01-02', total_cases: 20 },
                { date: '2020-01-03', total_cases: null },
                { date: '2020-01-04', new_cases: 3 },
            ],
        };
        expect(latestPoint(country, 'total_cases')).toEqual({ date: '2020-01-02', value: 20 });
    });

    it('treats zero as a valid latest value', () => {
        const country = createCountry();
        expect(latestPoint(country, 'new_cases_smoothed')).toEqual({ date: '2020-01-06', value: 0 });
    });

    it('returns null when no valid points exist', () => {
        expect(latestPoint(createCountry(), 'unknown_metric')).toBeNull();
        expect(latestPoint({ data: [{ date: '2020-01-01', total_cases: null }] }, 'total_cases')).toBeNull();
        expect(latestPoint({ data: [] }, 'total_cases')).toBeNull();
        expect(latestPoint(null, 'total_cases')).toBeNull();
        expect(latestPoint({}, 'total_cases')).toBeNull();
    });
});
