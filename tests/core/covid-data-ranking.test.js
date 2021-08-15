import { describe, it, expect } from 'vitest';
import { rankCountries } from '../../src/lib/covidData.js';

function createRankingDataset() {
    return {
        countries: {
            USA: {
                location: 'United States',
                continent: 'North America',
                data: [
                    { date: '2020-01-01', total_cases: 400, new_cases_smoothed: 50 },
                    { date: '2020-01-02', total_cases: null, new_cases_smoothed: null },
                ],
            },
            IND: {
                location: 'India',
                continent: 'Asia',
                data: [{ date: '2020-01-02', total_cases: 400, new_cases_smoothed: 50 }],
            },
            ITA: {
                location: 'Italy',
                continent: 'Europe',
                data: [{ date: '2020-01-02', total_cases: 150, new_cases_smoothed: 20 }],
            },
            GBR: {
                location: 'United Kingdom',
                continent: 'Europe',
                data: [{ date: '2020-01-02', total_cases: 150, new_cases_smoothed: 20 }],
            },
            FRA: {
                location: 'France',
                continent: 'Europe',
                data: [{ date: '2020-01-02', total_cases: 50, new_cases_smoothed: 10 }],
            },
            ZAF: {
                location: 'South Africa',
                continent: 'Africa',
                data: [{ date: '2020-01-02', total_cases: 0, new_cases_smoothed: 0 }],
            },
            NOR: {
                location: 'Norway',
                continent: 'Europe',
                data: [{ date: '2020-01-02', total_cases: null, new_cases_smoothed: null }],
            },
            OWID_KOS: {
                location: 'Kosovo',
                continent: 'Europe',
                data: [{ date: '2020-01-02', total_cases: 99999, new_cases_smoothed: 999 }],
            },
            OWID_WRL: {
                location: 'World',
                continent: null,
                data: [{ date: '2020-01-02', total_cases: 999999, new_cases_smoothed: 9999 }],
            },
        },
    };
}

describe('rankCountries', () => {
    it('ranks non-aggregate countries by latest value descending with location tie-breaks', () => {
        const ranking = rankCountries(createRankingDataset(), 'total_cases');

        expect(ranking).toEqual([
            {
                rank: 1,
                code: 'IND',
                location: 'India',
                continent: 'Asia',
                value: 400,
                date: '2020-01-02',
            },
            {
                rank: 2,
                code: 'USA',
                location: 'United States',
                continent: 'North America',
                value: 400,
                date: '2020-01-01',
            },
            {
                rank: 3,
                code: 'ITA',
                location: 'Italy',
                continent: 'Europe',
                value: 150,
                date: '2020-01-02',
            },
            {
                rank: 4,
                code: 'GBR',
                location: 'United Kingdom',
                continent: 'Europe',
                value: 150,
                date: '2020-01-02',
            },
            {
                rank: 5,
                code: 'FRA',
                location: 'France',
                continent: 'Europe',
                value: 50,
                date: '2020-01-02',
            },
            {
                rank: 6,
                code: 'ZAF',
                location: 'South Africa',
                continent: 'Africa',
                value: 0,
                date: '2020-01-02',
            },
        ]);
        expect(Object.keys(ranking[0])).toEqual(['rank', 'code', 'location', 'continent', 'value', 'date']);
    });

    it('uses the latest valid point of the requested metric', () => {
        const ranking = rankCountries(createRankingDataset(), 'new_cases_smoothed');
        expect(ranking.map((row) => [row.rank, row.code, row.value, row.date])).toEqual([
            [1, 'IND', 50, '2020-01-02'],
            [2, 'USA', 50, '2020-01-01'],
            [3, 'ITA', 20, '2020-01-02'],
            [4, 'GBR', 20, '2020-01-02'],
            [5, 'FRA', 10, '2020-01-02'],
            [6, 'ZAF', 0, '2020-01-02'],
        ]);
    });

    it('excludes aggregates even when they have the highest value', () => {
        const ranking = rankCountries(createRankingDataset(), 'total_cases', { limit: null });
        expect(ranking.map((row) => row.code)).not.toContain('OWID_WRL');
        expect(ranking.map((row) => row.code)).not.toContain('OWID_KOS');
    });

    it('skips countries without any valid value for the metric', () => {
        const ranking = rankCountries(createRankingDataset(), 'total_cases', { limit: null });
        expect(ranking.map((row) => row.code)).not.toContain('NOR');
    });

    it('treats zero as a valid ranking value', () => {
        const ranking = rankCountries(createRankingDataset(), 'total_cases', { limit: null });
        expect(ranking[ranking.length - 1]).toMatchObject({ rank: 6, code: 'ZAF', value: 0 });
    });

    it('respects limit values and returns everything for zero or null limits', () => {
        const dataset = createRankingDataset();
        expect(rankCountries(dataset, 'total_cases', { limit: 2 }).map((row) => [row.rank, row.code])).toEqual([
            [1, 'IND'],
            [2, 'USA'],
        ]);
        expect(rankCountries(dataset, 'total_cases', { limit: 1 })).toHaveLength(1);
        expect(rankCountries(dataset, 'total_cases', { limit: 3 })).toHaveLength(3);
        expect(rankCountries(dataset, 'total_cases', { limit: 0 })).toHaveLength(6);
        expect(rankCountries(dataset, 'total_cases', { limit: null })).toHaveLength(6);
        expect(rankCountries(dataset, 'total_cases', { limit: undefined })).toHaveLength(6);
        expect(rankCountries(dataset, 'total_cases', { limit: Infinity })).toHaveLength(6);
        expect(rankCountries(dataset, 'total_cases', { limit: -3 })).toHaveLength(6);
    });

    it('filters by exact continent and renumbers ranks from one', () => {
        const dataset = createRankingDataset();
        expect(
            rankCountries(dataset, 'total_cases', { continent: 'Europe', limit: null }).map((row) => [
                row.rank,
                row.code,
                row.value,
            ])
        ).toEqual([
            [1, 'ITA', 150],
            [2, 'GBR', 150],
            [3, 'FRA', 50],
        ]);
        expect(rankCountries(dataset, 'total_cases', { continent: 'North America' }).map((row) => row.code)).toEqual([
            'USA',
        ]);
        expect(rankCountries(dataset, 'total_cases', { continent: 'Asia' }).map((row) => row.code)).toEqual(['IND']);
        expect(rankCountries(dataset, 'total_cases', { continent: 'Africa' })).toEqual([
            {
                rank: 1,
                code: 'ZAF',
                location: 'South Africa',
                continent: 'Africa',
                value: 0,
                date: '2020-01-02',
            },
        ]);
        expect(rankCountries(dataset, 'total_cases', { continent: 'Nowhere' })).toEqual([]);
        expect(rankCountries(dataset, 'total_cases', { continent: 'Europe', limit: 2 }).map((row) => row.code)).toEqual([
            'ITA',
            'GBR',
        ]);
    });

    it('returns an empty ranking for invalid datasets or unknown metrics', () => {
        const dataset = createRankingDataset();
        expect(rankCountries(dataset, 'unknown_metric')).toEqual([]);
        expect(rankCountries(null, 'total_cases')).toEqual([]);
        expect(rankCountries({}, 'total_cases')).toEqual([]);
        expect(rankCountries({ countries: {} }, 'total_cases')).toEqual([]);
        expect(rankCountries({ countries: [] }, 'total_cases')).toEqual([]);
    });

    it('does not mutate the dataset', () => {
        const dataset = createRankingDataset();
        const snapshot = JSON.stringify(dataset);
        rankCountries(dataset, 'total_cases', { limit: null, continent: 'Europe' });
        expect(JSON.stringify(dataset)).toBe(snapshot);
    });
});
