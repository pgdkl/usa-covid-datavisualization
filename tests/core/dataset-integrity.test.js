import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { OUTPUT_FIELDS, COUNTRY_META_FIELDS } from '../../scripts/prepare-data.mjs';
import {
    DEFAULT_COUNTRIES,
    DEFAULT_METRIC,
    METRICS,
    validateDataset,
    findDateRange,
    listCountries,
    getCountry,
    getLatestStats,
    getComparisonSeries,
    latestPoint,
    rankCountries,
    summarizeDataset,
    alignSeriesByThreshold,
} from '../../src/lib/covidData.js';
import { formatNumber, formatCompact, formatDate } from '../../src/lib/format.js';

const dataPath = path.resolve(process.cwd(), 'public', 'data', 'covid-data.json');
const dataset = JSON.parse(readFileSync(dataPath, 'utf8'));
const fileSize = statSync(dataPath).size;
const codes = Object.keys(dataset.countries);
const METRIC_FIELDS = OUTPUT_FIELDS.filter((field) => field !== 'date');

describe('prepared dataset file', () => {
    it('exists and is compact rather than a copy of the 40 MB snapshot', () => {
        expect(fileSize).toBeGreaterThan(1024 * 1024);
        expect(fileSize).toBeLessThan(20 * 1024 * 1024);
    });

    it('contains metadata describing the OWID snapshot', () => {
        expect(dataset.meta).toEqual({
            source: 'Our World in Data — owid-covid-data.json',
            locations: 212,
            startDate: '2019-12-31',
            endDate: '2020-10-21',
            fields: OUTPUT_FIELDS,
        });
        expect(dataset.meta.fields.slice(1)).toHaveLength(12);
    });

    it('passes dataset validation without errors', () => {
        expect(validateDataset(dataset)).toEqual({ valid: true, errors: [] });
    });

    it('includes all 212 locations with metadata and non-aggregate countries', () => {
        expect(codes).toHaveLength(212);
        expect(dataset.meta.locations).toBe(212);
        const list = listCountries(dataset);
        expect(list).toHaveLength(210);
        expect(list.every((entry) => !entry.code.startsWith('OWID_'))).toBe(true);
        expect(listCountries(dataset, { includeAggregates: true })).toHaveLength(212);
        expect(codes.filter((code) => code.startsWith('OWID_')).sort()).toEqual(['OWID_KOS', 'OWID_WRL']);
    });

    it('covers the full date range with sorted rows and only declared fields', () => {
        expect(findDateRange(dataset)).toEqual({ start: '2019-12-31', end: '2020-10-21' });
        const expectedCountryKeys = [...COUNTRY_META_FIELDS, 'data'];
        const problems = [];
        let totalRows = 0;
        let nonEmptyCountries = 0;
        let earliest = null;
        let latest = null;
        for (const [code, country] of Object.entries(dataset.countries)) {
            if (Object.keys(country).join(',') !== expectedCountryKeys.join(',')) {
                problems.push(`${code}: unexpected country keys`);
            }
            if (typeof country.location !== 'string') problems.push(`${code}: location is not a string`);
            if (!Array.isArray(country.data)) {
                problems.push(`${code}: data is not an array`);
                continue;
            }
            if (country.data.length > 0) nonEmptyCountries += 1;
            let previousDate = null;
            for (const row of country.data) {
                totalRows += 1;
                if (typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
                    problems.push(`${code}: invalid date ${row.date}`);
                    continue;
                }
                if (previousDate !== null && row.date < previousDate) {
                    problems.push(`${code}: rows out of order at ${row.date}`);
                }
                previousDate = row.date;
                if (earliest === null || row.date < earliest) earliest = row.date;
                if (latest === null || row.date > latest) latest = row.date;
                const keys = Object.keys(row);
                if (keys[0] !== 'date' || keys.length < 2) {
                    problems.push(`${code} ${row.date}: row must have date and at least one metric`);
                }
                for (const key of keys.slice(1)) {
                    if (!METRIC_FIELDS.includes(key)) problems.push(`${code} ${row.date}: unknown field ${key}`);
                    const value = row[key];
                    if (typeof value !== 'number' || !Number.isFinite(value)) {
                        problems.push(`${code} ${row.date}: ${key} is not finite`);
                    } else if (Number(value.toFixed(3)) !== value) {
                        problems.push(`${code} ${row.date}: ${key} has more than 3 decimals`);
                    }
                }
                if (problems.length > 10) break;
            }
            if (problems.length > 10) break;
        }
        expect(problems).toEqual([]);
        expect(totalRows).toBe(50959);
        expect(nonEmptyCountries).toBe(211);
        expect(dataset.countries.HKG.data).toEqual([]);
        expect(earliest).toBe('2019-12-31');
        expect(latest).toBe('2020-10-21');
    });

    it('keeps zero values and omits missing fields on early rows', () => {
        const usa = getCountry(dataset, 'USA');
        expect(usa.data[0].date).toBe('2019-12-31');
        expect(usa.data[0].new_cases).toBe(0);
        expect(usa.data[0].new_deaths).toBe(0);
        expect(usa.data[0]).not.toHaveProperty('total_cases');
        expect(usa.data).toHaveLength(296);
    });
});

describe('real snapshot headline numbers', () => {
    it('matches USA latest values as of 2020-10-21', () => {
        const usa = getCountry(dataset, 'USA');
        expect(latestPoint(usa, 'total_cases')).toEqual({ date: '2020-10-21', value: 8273304 });
        expect(latestPoint(usa, 'total_deaths')).toEqual({ date: '2020-10-21', value: 221066 });
        expect(latestPoint(usa, 'new_cases_smoothed')).toEqual({ date: '2020-10-21', value: 59512.857 });

        const [stats] = getLatestStats(dataset, ['USA']);
        expect(stats).toEqual({
            code: 'USA',
            location: 'United States',
            population: 331002647,
            date: '2020-10-21',
            totalCases: 8273304,
            totalDeaths: 221066,
            newCasesSmoothed: 59512.857,
            newDeathsSmoothed: 737.714,
            totalCasesPerMillion: 24994.676,
            totalDeathsPerMillion: 667.868,
        });
    });

    it('matches OWID_WRL latest values as of 2020-10-21', () => {
        const world = getCountry(dataset, 'OWID_WRL');
        expect(latestPoint(world, 'total_cases')).toEqual({ date: '2020-10-21', value: 40856197 });
        expect(latestPoint(world, 'total_deaths')).toEqual({ date: '2020-10-21', value: 1125756 });
        expect(world.location).toBe('World');
    });

    it('summarizes locations, aggregates, rows and world totals', () => {
        expect(summarizeDataset(dataset)).toEqual({
            countries: 210,
            aggregates: 2,
            startDate: '2019-12-31',
            endDate: '2020-10-21',
            rows: 50959,
            world: {
                code: 'OWID_WRL',
                location: 'World',
                totalCases: 40856197,
                totalDeaths: 1125756,
                date: '2020-10-21',
            },
        });
    });

    it('includes the default countries with non-empty default metric series', () => {
        for (const code of DEFAULT_COUNTRIES) {
            const country = getCountry(dataset, code);
            expect(country).not.toBeNull();
            expect(code.startsWith('OWID_')).toBe(false);
            const series = getComparisonSeries(dataset, [code], DEFAULT_METRIC);
            expect(series).toHaveLength(1);
            expect(series[0].values.length).toBeGreaterThan(100);
            expect(series[0].values[0].date).toBe('2020-01-06');
            expect(series[0].values[series[0].values.length - 1].date).toBe('2020-10-21');
        }
        expect(getLatestStats(dataset, DEFAULT_COUNTRIES).map((row) => row.code)).toEqual(DEFAULT_COUNTRIES);
    });

    it('ranks the USA first for total cases with India and Brazil next', () => {
        const top = rankCountries(dataset, 'total_cases', { limit: 3 });
        expect(top.map((row) => [row.rank, row.code, row.value])).toEqual([
            [1, 'USA', 8273304],
            [2, 'IND', 7651107],
            [3, 'BRA', 5273954],
        ]);
    });

    it('aligns the default countries to the day they reached 100 cases', () => {
        const aligned = alignSeriesByThreshold(dataset, DEFAULT_COUNTRIES, DEFAULT_METRIC, {
            baseMetric: 'total_cases',
            threshold: 100,
        });
        expect(aligned.map((entry) => [entry.code, entry.anchorDate, entry.threshold])).toEqual([
            ['USA', '2020-03-03', 100],
            ['IND', '2020-03-17', 100],
            ['ITA', '2020-02-24', 100],
        ]);
        for (const entry of aligned) {
            expect(entry.values.length).toBeGreaterThan(100);
            expect(entry.values[0].day).toBe(0);
            expect(entry.values[0].date).toBe(entry.anchorDate);
            expect(entry.values[entry.values.length - 1].date).toBe('2020-10-21');
        }
    });

    it('exposes every catalog metric and formats headline values for display', () => {
        expect(METRICS).toHaveLength(12);
        for (const metric of METRICS) {
            if (!METRIC_FIELDS.includes(metric.id)) continue;
            const [series] = getComparisonSeries(dataset, ['USA'], metric.id);
            expect(series.values.length).toBeGreaterThan(0);
        }
        expect(formatNumber(8273304)).toBe('8,273,304');
        expect(formatCompact(8273304)).toBe('8.27M');
        expect(formatDate(dataset.meta.endDate)).toBe('Oct 21, 2020');
    });
});
