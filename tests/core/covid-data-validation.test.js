import { describe, it, expect } from 'vitest';
import { validateDataset, parseDataset, findDateRange } from '../../src/lib/covidData.js';

function validDataset() {
    return {
        meta: {
            source: 'fixture',
            locations: 2,
            startDate: '2020-01-01',
            endDate: '2020-01-02',
            fields: ['date', 'total_cases'],
        },
        countries: {
            USA: {
                location: 'United States',
                continent: 'North America',
                population: 331,
                data: [
                    { date: '2020-01-01', total_cases: 1 },
                    { date: '2020-01-02', total_cases: 2 },
                ],
            },
            IND: { location: 'India', data: [] },
        },
    };
}

function mutated(change) {
    const dataset = validDataset();
    change(dataset);
    return dataset;
}

describe('validateDataset', () => {
    it('accepts a well-formed dataset', () => {
        expect(validateDataset(validDataset())).toEqual({ valid: true, errors: [] });
    });

    it('accepts fixtures without meta, metadata fields or dates', () => {
        const minimal = { countries: { USA: { location: 'United States', data: [] } } };
        expect(validateDataset(minimal)).toEqual({ valid: true, errors: [] });

        expect(validateDataset({ countries: minimal.countries, meta: null }).valid).toBe(true);
        expect(validateDataset({ countries: minimal.countries, meta: {} }).valid).toBe(true);
        expect(validateDataset({ countries: minimal.countries, meta: { startDate: '2020-01-01' } }).valid).toBe(true);
    });

    it('accepts equal consecutive dates as sorted', () => {
        const dataset = {
            countries: {
                USA: {
                    location: 'United States',
                    data: [
                        { date: '2020-01-01', total_cases: 1 },
                        { date: '2020-01-01', total_cases: 1 },
                        { date: '2020-01-02', total_cases: 2 },
                    ],
                },
            },
        };
        expect(validateDataset(dataset).valid).toBe(true);
    });

    it.each([
        ['null', null],
        ['undefined', undefined],
        ['an array', []],
        ['a string', 'dataset'],
        ['a number', 12],
    ])('rejects %s as the dataset', (_label, dataset) => {
        expect(validateDataset(dataset)).toEqual({ valid: false, errors: ['Dataset must be an object.'] });
    });

    it.each([
        ['missing', (dataset) => delete dataset.countries],
        ['null', (dataset) => (dataset.countries = null)],
        ['an array', (dataset) => (dataset.countries = [])],
        ['empty', (dataset) => (dataset.countries = {})],
    ])('rejects countries that are %s', (_label, change) => {
        const result = validateDataset(mutated(change));
        expect(result.valid).toBe(false);
        expect(result.errors).toEqual([
            'Dataset.countries must be a non-empty object mapping location codes to countries.',
        ]);
    });

    it.each([
        ['null', null],
        ['an array', []],
        ['a string', 'USA'],
        ['a number', 5],
    ])('rejects a country entry that is %s', (_label, entry) => {
        const result = validateDataset({ countries: { USA: entry } });
        expect(result).toEqual({ valid: false, errors: ['Countries.USA must be an object.'] });
    });

    it.each([
        ['missing', (country) => delete country.location],
        ['empty', (country) => (country.location = '')],
        ['whitespace', (country) => (country.location = '   ')],
        ['a number', (country) => (country.location = 42)],
        ['null', (country) => (country.location = null)],
    ])('rejects a country whose location is %s', (_label, change) => {
        const result = validateDataset(mutated((dataset) => change(dataset.countries.USA)));
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('Countries.USA.location must be a non-empty string.');
    });

    it.each([
        ['missing', (country) => delete country.data],
        ['null', (country) => (country.data = null)],
        ['an object', (country) => (country.data = {})],
        ['a string', (country) => (country.data = 'rows')],
    ])('rejects a country whose data is %s', (_label, change) => {
        const result = validateDataset(mutated((dataset) => change(dataset.countries.USA)));
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('Countries.USA.data must be an array.');
    });

    it('rejects non-object rows', () => {
        const result = validateDataset(
            mutated((dataset) => {
                dataset.countries.USA.data = [{ date: '2020-01-01' }, null, 'row'];
            })
        );
        expect(result.errors).toEqual([
            'Countries.USA.data[1] must be an object.',
            'Countries.USA.data[2] must be an object.',
        ]);
    });

    it.each([
        ['missing', undefined],
        ['not a string', 20200101],
        ['short parts', '2020-1-1'],
        ['slash format', '01/02/2020'],
        ['impossible day', '2020-02-30'],
        ['invalid month', '2020-13-01'],
        ['month zero', '2020-00-10'],
        ['day zero', '2020-01-00'],
        ['timestamp', '2020-01-01T00:00:00Z'],
    ])('rejects row dates that are %s', (_label, date) => {
        const result = validateDataset(
            mutated((dataset) => {
                dataset.countries.USA.data[0].date = date;
                if (date === undefined) delete dataset.countries.USA.data[0].date;
            })
        );
        expect(result.errors).toContain('Countries.USA.data[0].date must be an ISO date string (YYYY-MM-DD).');
    });

    it('rejects rows that are not sorted by date ascending', () => {
        const result = validateDataset(
            mutated((dataset) => {
                dataset.countries.USA.data = [
                    { date: '2020-01-03', total_cases: 3 },
                    { date: '2020-01-02', total_cases: 2 },
                    { date: '2020-01-01', total_cases: 1 },
                ];
            })
        );
        expect(result.valid).toBe(false);
        expect(result.errors).toEqual([
            'Countries.USA.data must be sorted by date ascending (index 1).',
            'Countries.USA.data must be sorted by date ascending (index 2).',
        ]);
    });

    it('validates optional meta types', () => {
        expect(validateDataset(mutated((dataset) => (dataset.meta = 'meta'))).errors).toEqual([
            'Dataset.meta must be an object when provided.',
        ]);
        expect(validateDataset(mutated((dataset) => (dataset.meta = []))).errors).toEqual([
            'Dataset.meta must be an object when provided.',
        ]);
        expect(validateDataset(mutated((dataset) => (dataset.meta.startDate = 20200101))).errors).toEqual([
            'Dataset.meta.startDate must be a string.',
        ]);
        expect(validateDataset(mutated((dataset) => (dataset.meta.endDate = null))).errors).toEqual([
            'Dataset.meta.endDate must be a string.',
        ]);
    });

    it('accumulates errors across countries and meta', () => {
        const dataset = {
            meta: { startDate: 1, endDate: 2 },
            countries: {
                USA: { location: '', data: [{ date: 'bad' }] },
                IND: { location: 'India', data: 'nope' },
            },
        };
        const result = validateDataset(dataset);
        expect(result.valid).toBe(false);
        expect(result.errors).toEqual([
            'Countries.USA.location must be a non-empty string.',
            'Countries.USA.data[0].date must be an ISO date string (YYYY-MM-DD).',
            'Countries.IND.data must be an array.',
            'Dataset.meta.startDate must be a string.',
            'Dataset.meta.endDate must be a string.',
        ]);
    });
});

describe('parseDataset', () => {
    it('returns the same dataset object when valid', () => {
        const dataset = validDataset();
        expect(parseDataset(dataset)).toBe(dataset);
    });

    it('throws an Error with the first validation error when invalid', () => {
        expect(() => parseDataset(null)).toThrow(Error);
        expect(() => parseDataset(null)).toThrow('Dataset must be an object.');

        const dataset = {
            countries: { IND: { location: '', data: 'nope' } },
            meta: { endDate: 5 },
        };
        const { errors } = validateDataset(dataset);
        expect(errors[0]).toBe('Countries.IND.location must be a non-empty string.');
        expect(() => parseDataset(dataset)).toThrow(errors[0]);
    });
});

describe('findDateRange', () => {
    it('prefers valid metadata start and end dates', () => {
        const dataset = validDataset();
        dataset.meta.startDate = '2019-12-01';
        dataset.meta.endDate = '2020-12-01';
        expect(findDateRange(dataset)).toEqual({ start: '2019-12-01', end: '2020-12-01' });
    });

    it('computes the range from data when meta is missing', () => {
        const dataset = validDataset();
        delete dataset.meta;
        expect(findDateRange(dataset)).toEqual({ start: '2020-01-01', end: '2020-01-02' });
    });

    it('computes the range across countries and ignores invalid rows', () => {
        const dataset = {
            countries: {
                USA: { location: 'United States', data: [{ date: '2020-03-05' }, { date: '2020-01-10' }] },
                IND: {
                    location: 'India',
                    data: [
                        { date: '2020-02-01' },
                        { date: 'not-a-date' },
                        { date: '2020-02-30' },
                        null,
                    ],
                },
            },
        };
        expect(findDateRange(dataset)).toEqual({ start: '2020-01-10', end: '2020-03-05' });
    });

    it('ignores invalid metadata dates and falls back to computed bounds', () => {
        const dataset = validDataset();
        dataset.meta.startDate = '01/01/2020';
        dataset.meta.endDate = '2020-12-31';
        expect(findDateRange(dataset)).toEqual({ start: '2020-01-01', end: '2020-12-31' });

        dataset.meta.startDate = 20200101;
        dataset.meta.endDate = '2020-02-30';
        expect(findDateRange(dataset)).toEqual({ start: '2020-01-01', end: '2020-01-02' });
    });

    it('keeps valid metadata bounds when data is empty', () => {
        const dataset = { meta: { startDate: '2020-01-01', endDate: '2020-01-05' }, countries: {} };
        expect(findDateRange(dataset)).toEqual({ start: '2020-01-01', end: '2020-01-05' });
    });

    it('returns null bounds for empty or malformed datasets', () => {
        expect(findDateRange(null)).toEqual({ start: null, end: null });
        expect(findDateRange({})).toEqual({ start: null, end: null });
        expect(findDateRange({ countries: { USA: { location: 'United States', data: [] } } })).toEqual({
            start: null,
            end: null,
        });
        expect(findDateRange({ meta: {}, countries: { USA: { data: 'bad' } } })).toEqual({
            start: null,
            end: null,
        });
    });
});
