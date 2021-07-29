import { describe, it, expect } from 'vitest';
import { getLatestStats, summarizeDataset } from '../../src/lib/covidData.js';

function createDataset() {
    return {
        meta: { startDate: '2020-01-01', endDate: '2020-01-06' },
        countries: {
            USA: {
                location: 'United States',
                continent: 'North America',
                population: 331,
                data: [
                    {
                        date: '2020-01-01',
                        total_cases: 100,
                        total_deaths: 5,
                        new_cases_smoothed: 10,
                        new_deaths_smoothed: 1,
                        total_cases_per_million: 302.1,
                        total_deaths_per_million: 15.1,
                    },
                    {
                        date: '2020-01-02',
                        total_cases: 150,
                        total_deaths: null,
                        new_cases_smoothed: 0,
                        new_deaths_smoothed: 0,
                        total_cases_per_million: 453.2,
                    },
                    {
                        date: '2020-01-03',
                        total_cases: 160,
                        total_deaths: 8,
                        new_cases_smoothed: null,
                        new_deaths_smoothed: null,
                        total_cases_per_million: 483.4,
                        total_deaths_per_million: 24.2,
                    },
                    { date: '2020-01-04', new_cases: 5 },
                ],
            },
            IND: {
                location: 'India',
                data: [
                    { date: '2020-01-02', total_cases: 50 },
                    { date: '2020-01-05', total_cases: 60 },
                ],
            },
            EMPTY: { location: 'Empty', population: 10, data: [] },
            OWID_WRL: {
                location: 'World',
                data: [
                    { date: '2020-01-01', total_cases: 1000, total_deaths: 50 },
                    { date: '2020-01-06', total_cases: 5000, total_deaths: 200, new_cases_smoothed: 300 },
                ],
            },
        },
    };
}

describe('getLatestStats', () => {
    it('collects latest metric values, row date, population and location in input order', () => {
        const stats = getLatestStats(createDataset(), ['USA', 'XXX', 'IND']);

        expect(stats).toHaveLength(2);
        expect(stats[0]).toEqual({
            code: 'USA',
            location: 'United States',
            population: 331,
            date: '2020-01-04',
            totalCases: 160,
            totalDeaths: 8,
            newCasesSmoothed: 0,
            newDeathsSmoothed: 0,
            totalCasesPerMillion: 483.4,
            totalDeathsPerMillion: 24.2,
        });
        expect(Object.keys(stats[0])).toEqual([
            'code',
            'location',
            'population',
            'date',
            'totalCases',
            'totalDeaths',
            'newCasesSmoothed',
            'newDeathsSmoothed',
            'totalCasesPerMillion',
            'totalDeathsPerMillion',
        ]);
        expect(stats[1]).toEqual({
            code: 'IND',
            location: 'India',
            population: null,
            date: '2020-01-05',
            totalCases: 60,
            totalDeaths: null,
            newCasesSmoothed: null,
            newDeathsSmoothed: null,
            totalCasesPerMillion: null,
            totalDeathsPerMillion: null,
        });
    });

    it('returns null metrics and null date for a country with empty data', () => {
        expect(getLatestStats(createDataset(), ['EMPTY'])).toEqual([
            {
                code: 'EMPTY',
                location: 'Empty',
                population: 10,
                date: null,
                totalCases: null,
                totalDeaths: null,
                newCasesSmoothed: null,
                newDeathsSmoothed: null,
                totalCasesPerMillion: null,
                totalDeathsPerMillion: null,
            },
        ]);
    });

    it('includes aggregates when explicitly requested', () => {
        const [world] = getLatestStats(createDataset(), ['OWID_WRL']);
        expect(world).toMatchObject({
            code: 'OWID_WRL',
            location: 'World',
            date: '2020-01-06',
            totalCases: 5000,
            totalDeaths: 200,
            newCasesSmoothed: 300,
            newDeathsSmoothed: null,
        });
    });

    it('returns an empty array for invalid inputs', () => {
        const dataset = createDataset();
        expect(getLatestStats(dataset, [])).toEqual([]);
        expect(getLatestStats(dataset, ['XXX', 'YYY'])).toEqual([]);
        expect(getLatestStats(dataset, null)).toEqual([]);
        expect(getLatestStats(dataset, 'USA')).toEqual([]);
        expect(getLatestStats(null, ['USA'])).toEqual([]);
    });
});

describe('summarizeDataset', () => {
    it('counts countries, aggregates and rows and reports world totals', () => {
        const summary = summarizeDataset(createDataset());

        expect(summary).toEqual({
            countries: 3,
            aggregates: 1,
            startDate: '2020-01-01',
            endDate: '2020-01-06',
            rows: 8,
            world: {
                code: 'OWID_WRL',
                location: 'World',
                totalCases: 5000,
                totalDeaths: 200,
                date: '2020-01-06',
            },
        });
    });

    it('computes dates from data when meta is absent and returns null world without OWID_WRL', () => {
        const dataset = createDataset();
        delete dataset.meta;
        delete dataset.countries.OWID_WRL;

        const summary = summarizeDataset(dataset);
        expect(summary).toMatchObject({
            countries: 3,
            aggregates: 0,
            startDate: '2020-01-01',
            endDate: '2020-01-05',
            rows: 6,
            world: null,
        });
    });

    it('prefers metadata dates over row dates', () => {
        const dataset = createDataset();
        dataset.meta = { startDate: '2019-12-01', endDate: '2021-01-01' };
        const summary = summarizeDataset(dataset);
        expect(summary.startDate).toBe('2019-12-01');
        expect(summary.endDate).toBe('2021-01-01');
    });

    it('handles a world entry with missing totals or empty data', () => {
        const dataset = {
            countries: {
                OWID_WRL: { location: 'World', data: [{ date: '2020-01-01', new_cases: 5 }] },
            },
        };
        expect(summarizeDataset(dataset)).toEqual({
            countries: 0,
            aggregates: 1,
            startDate: '2020-01-01',
            endDate: '2020-01-01',
            rows: 1,
            world: {
                code: 'OWID_WRL',
                location: 'World',
                totalCases: null,
                totalDeaths: null,
                date: '2020-01-01',
            },
        });

        expect(summarizeDataset({ countries: { OWID_WRL: { location: 'World', data: [] } } }).world).toEqual({
            code: 'OWID_WRL',
            location: 'World',
            totalCases: null,
            totalDeaths: null,
            date: null,
        });
    });

    it('returns zeroed summary for malformed datasets', () => {
        const empty = { countries: 0, aggregates: 0, startDate: null, endDate: null, rows: 0, world: null };
        expect(summarizeDataset(null)).toEqual(empty);
        expect(summarizeDataset({})).toEqual(empty);
        expect(summarizeDataset({ countries: {} })).toEqual(empty);
        expect(summarizeDataset({ countries: [] })).toEqual(empty);
    });

    it('does not mutate the dataset', () => {
        const dataset = createDataset();
        const snapshot = JSON.stringify(dataset);
        summarizeDataset(dataset);
        expect(JSON.stringify(dataset)).toBe(snapshot);
    });
});
