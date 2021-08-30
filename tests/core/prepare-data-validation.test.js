import { describe, it, expect } from 'vitest';
import path from 'node:path';
import {
    buildCompactDataset,
    OUTPUT_FIELDS,
    COUNTRY_META_FIELDS,
    ROOT_DIR,
    SOURCE_PATH,
    OUTPUT_PATH,
} from '../../scripts/prepare-data.mjs';

describe('prepare-data constants and paths', () => {
    it('exports the ordered output field subset', () => {
        expect(OUTPUT_FIELDS).toEqual([
            'date',
            'new_cases',
            'new_deaths',
            'total_cases',
            'total_deaths',
            'new_cases_smoothed',
            'new_deaths_smoothed',
            'new_cases_per_million',
            'new_cases_smoothed_per_million',
            'new_deaths_per_million',
            'new_deaths_smoothed_per_million',
            'total_cases_per_million',
            'total_deaths_per_million',
        ]);
    });

    it('exports the ordered country metadata fields', () => {
        expect(COUNTRY_META_FIELDS).toEqual([
            'location',
            'continent',
            'population',
            'population_density',
            'median_age',
            'aged_65_older',
            'gdp_per_capita',
            'life_expectancy',
        ]);
    });

    it('resolves the snapshot and output paths relative to the repository root', () => {
        expect(ROOT_DIR).toBe(path.resolve(ROOT_DIR));
        expect(SOURCE_PATH).toBe(path.join(ROOT_DIR, 'owid-covid-data.json'));
        expect(OUTPUT_PATH).toBe(path.join(ROOT_DIR, 'public', 'data', 'covid-data.json'));
    });
});

describe('buildCompactDataset validation', () => {
    it.each([
        ['null', null],
        ['undefined', undefined],
        ['an array', []],
        ['a string', 'not a dataset'],
        ['a number', 42],
        ['a boolean', true],
    ])('throws when raw is %s', (_label, raw) => {
        expect(() => buildCompactDataset(raw)).toThrow(Error);
        expect(() => buildCompactDataset(raw)).toThrow(/Invalid COVID-19 dataset/);
    });

    it('throws when raw has no countries', () => {
        expect(() => buildCompactDataset({})).toThrow(/no countries found/);
    });

    it.each([
        ['null', null],
        ['an array', []],
        ['a string', 'USA'],
        ['a number', 7],
    ])('throws when a country entry is %s', (_label, entry) => {
        expect(() => buildCompactDataset({ USA: entry })).toThrow(/Invalid country entry "USA"/);
    });

    it.each([
        ['missing', { data: [] }],
        ['empty', { location: '', data: [] }],
        ['whitespace', { location: '   ', data: [] }],
        ['non-string', { location: 123, data: [] }],
        ['null', { location: null, data: [] }],
    ])('throws when a country location is %s', (_label, entry) => {
        expect(() => buildCompactDataset({ USA: entry })).toThrow(/missing a string location/);
    });

    it.each([
        ['missing', { location: 'United States' }],
        ['an object', { location: 'United States', data: {} }],
        ['a string', { location: 'United States', data: 'rows' }],
        ['null', { location: 'United States', data: null }],
    ])('throws when country data is %s', (_label, entry) => {
        expect(() => buildCompactDataset({ USA: entry })).toThrow(/data must be an array/);
    });

    it('reports the offending location code in validation errors', () => {
        expect(() => buildCompactDataset({ USA: { location: 'United States', data: [] }, IND: { location: 'India' } })).toThrow(
            /"IND"/
        );
    });
});
