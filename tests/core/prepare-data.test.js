import { describe, it, expect } from 'vitest';
import {
    buildCompactDataset,
    OUTPUT_FIELDS,
    COUNTRY_META_FIELDS,
} from '../../scripts/prepare-data.mjs';

function createRawFixture() {
    return {
        USA: {
            location: 'United States',
            continent: 'North America',
            population: 331002651,
            population_density: 35.60812,
            median_age: 38.3,
            aged_65_older: undefined,
            gdp_per_capita: Number.NaN,
            life_expectancy: 'unknown',
            extra_meta: 'should be dropped',
            data: [
                {
                    date: '2020-01-02',
                    new_cases: 5,
                    new_deaths: 0,
                    total_cases: 8,
                    total_deaths: null,
                    new_cases_smoothed: 1.23456,
                    new_deaths_smoothed: undefined,
                    new_cases_per_million: 0.01515,
                    new_deaths_per_million: null,
                    total_cases_per_million: Number.NaN,
                    total_deaths_per_million: 'n/a',
                    stringency_index: 55,
                    extra: 'drop me',
                },
                {
                    date: '2020-01-01',
                    new_cases: 'oops',
                    new_deaths: null,
                    total_cases: 3.14159,
                    new_cases_per_million: Infinity,
                },
                { date: '2020-01-03' },
                { date: '2020-01-04', stringency_index: 12 },
                { new_cases: 10, total_cases: 50 },
                null,
                'not a row',
            ],
        },
        OWID_WRL: {
            location: 'World',
            continent: null,
            population: 7800000000,
            data: [
                {
                    date: '2020-01-01',
                    new_cases: 100,
                    new_deaths: 2,
                    total_cases: 1000.0004,
                    total_deaths: 20.55556,
                    new_cases_smoothed: 90.9996,
                    new_deaths_smoothed: 1.1111,
                },
                {
                    date: '2020-01-04',
                    new_cases: 150,
                    new_deaths: 0,
                    total_cases: 'bad',
                    total_deaths: -0.00004,
                    new_deaths_smoothed: Infinity,
                },
            ],
        },
    };
}

describe('buildCompactDataset', () => {
    it('builds metadata with source, location count, date bounds and fields', () => {
        const compact = buildCompactDataset(createRawFixture());

        expect(compact.meta).toEqual({
            source: 'Our World in Data — owid-covid-data.json',
            locations: 2,
            startDate: '2020-01-01',
            endDate: '2020-01-04',
            fields: OUTPUT_FIELDS,
        });
        expect(compact.meta.fields).not.toBe(OUTPUT_FIELDS);
        expect(compact.meta.fields).toHaveLength(11);
    });

    it('keeps countries in input order', () => {
        const compact = buildCompactDataset(createRawFixture());
        expect(Object.keys(compact.countries)).toEqual(['USA', 'OWID_WRL']);
    });

    it('keeps only the declared metadata fields and replaces gaps with null', () => {
        const compact = buildCompactDataset(createRawFixture());
        const usa = compact.countries.USA;

        expect(Object.keys(usa)).toEqual([...COUNTRY_META_FIELDS, 'data']);
        expect(usa).toMatchObject({
            location: 'United States',
            continent: 'North America',
            population: 331002651,
            population_density: 35.608,
            median_age: 38.3,
            aged_65_older: null,
            gdp_per_capita: null,
            life_expectancy: null,
        });
        expect(usa).not.toHaveProperty('extra_meta');

        const world = compact.countries.OWID_WRL;
        expect(world).toMatchObject({
            location: 'World',
            continent: null,
            population: 7800000000,
            population_density: null,
            median_age: null,
            aged_65_older: null,
            gdp_per_capita: null,
            life_expectancy: null,
        });
    });

    it('sorts rows by date ascending and keeps only valid rows', () => {
        const compact = buildCompactDataset(createRawFixture());
        const rows = compact.countries.USA.data;

        expect(rows.map((row) => row.date)).toEqual(['2020-01-01', '2020-01-02']);
        expect(rows[0]).toEqual({ date: '2020-01-01', total_cases: 3.142 });
    });

    it('drops unknown fields, missing values and non-numeric values per field', () => {
        const compact = buildCompactDataset(createRawFixture());
        const rows = compact.countries.USA.data;

        expect(rows[1]).toEqual({
            date: '2020-01-02',
            new_cases: 5,
            new_deaths: 0,
            total_cases: 8,
            new_cases_smoothed: 1.235,
            new_cases_per_million: 0.015,
        });
        expect(rows[1]).not.toHaveProperty('total_deaths');
        expect(rows[1]).not.toHaveProperty('new_deaths_smoothed');
        expect(rows[1]).not.toHaveProperty('stringency_index');
        expect(rows[1]).not.toHaveProperty('extra');
        expect(Object.keys(rows[1])).toEqual([
            'date',
            'new_cases',
            'new_deaths',
            'total_cases',
            'new_cases_smoothed',
            'new_cases_per_million',
        ]);
        for (const row of rows) {
            for (const field of Object.keys(row)) {
                expect(OUTPUT_FIELDS).toContain(field);
            }
        }
    });

    it('rounds finite values to three decimals and normalizes negative zero', () => {
        const compact = buildCompactDataset(createRawFixture());
        const worldRows = compact.countries.OWID_WRL.data;

        expect(worldRows[0]).toEqual({
            date: '2020-01-01',
            new_cases: 100,
            new_deaths: 2,
            total_cases: 1000,
            total_deaths: 20.556,
            new_cases_smoothed: 91,
            new_deaths_smoothed: 1.111,
        });
        expect(worldRows[1]).toEqual({
            date: '2020-01-04',
            new_cases: 150,
            new_deaths: 0,
            total_deaths: 0,
        });
        expect(Object.is(worldRows[1].total_deaths, -0)).toBe(false);
    });

    it('does not mutate the raw input', () => {
        const raw = createRawFixture();
        const firstDateBefore = raw.USA.data[0].date;
        const frozen = JSON.stringify({ ...raw, USA: { ...raw.USA, data: raw.USA.data.slice(0, 2) } });

        const compact = buildCompactDataset(raw);
        compact.countries.USA.data[0].new_cases = 999;

        expect(raw.USA.data[0].date).toBe(firstDateBefore);
        expect(raw.USA.data[0].new_cases).toBe(5);
        expect(JSON.stringify({ ...raw, USA: { ...raw.USA, data: raw.USA.data.slice(0, 2) } })).toBe(frozen);
    });

    it('keeps countries with empty data and reports null dates when no rows remain', () => {
        const compact = buildCompactDataset({
            ATA: { location: 'Antarctica', data: [] },
            ATG: { location: 'Antigua', data: [{ date: '2020-01-01' }] },
        });

        expect(compact.meta.locations).toBe(2);
        expect(compact.meta.startDate).toBeNull();
        expect(compact.meta.endDate).toBeNull();
        expect(compact.countries.ATA.data).toEqual([]);
        expect(compact.countries.ATG.data).toEqual([]);
    });

    it('uses earliest and latest dates across all countries', () => {
        const compact = buildCompactDataset({
            IND: {
                location: 'India',
                data: [
                    { date: '2020-02-10', new_cases: 1 },
                    { date: '2020-01-15', new_cases: 2 },
                ],
            },
            ITA: {
                location: 'Italy',
                data: [{ date: '2020-03-01', new_deaths: 3 }],
            },
        });

        expect(compact.countries.IND.data.map((row) => row.date)).toEqual(['2020-01-15', '2020-02-10']);
        expect(compact.meta.startDate).toBe('2020-01-15');
        expect(compact.meta.endDate).toBe('2020-03-01');
    });
});
