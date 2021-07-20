import { describe, it, expect } from 'vitest';
import {
    DEFAULT_COUNTRIES,
    DEFAULT_METRIC,
    METRIC_GROUPS,
    METRICS,
    getMetric,
    isAggregateCode,
    listCountries,
    getCountry,
} from '../../src/lib/covidData.js';

const EXPECTED_METRIC_IDS = [
    'new_cases',
    'new_cases_smoothed',
    'total_cases',
    'new_deaths',
    'new_deaths_smoothed',
    'total_deaths',
    'new_cases_per_million',
    'new_cases_smoothed_per_million',
    'total_cases_per_million',
    'new_deaths_per_million',
    'new_deaths_smoothed_per_million',
    'total_deaths_per_million',
];

const CUMULATIVE_IDS = ['total_cases', 'total_deaths', 'total_cases_per_million', 'total_deaths_per_million'];

function createCatalogDataset() {
    return {
        meta: { startDate: '2020-01-01', endDate: '2020-01-02' },
        countries: {
            USA: {
                location: 'United States',
                continent: 'North America',
                population: 331,
                data: [{ date: '2020-01-01', new_cases: 1 }],
            },
            IND: { location: 'India', continent: 'Asia', population: 1350, data: [] },
            ITA: { location: 'Italy', continent: 'Europe', data: [{ date: '2020-01-02', new_cases: 0 }] },
            ZZZ: { location: 'Atlantis', continent: null, population: null, data: [] },
            OWID_KOS: { location: 'Kosovo', continent: 'Europe', data: [] },
            OWID_WRL: { location: 'World', data: [] },
        },
    };
}

describe('defaults and metric catalog constants', () => {
    it('exports default countries and default metric', () => {
        expect(DEFAULT_COUNTRIES).toEqual(['USA', 'IND', 'ITA']);
        expect(DEFAULT_METRIC).toBe('new_cases_smoothed');
    });

    it('exports the metric groups in display order', () => {
        expect(METRIC_GROUPS).toEqual([
            { id: 'cases', label: 'Cases' },
            { id: 'deaths', label: 'Deaths' },
            { id: 'rates', label: 'Per million' },
        ]);
    });

    it('defines twelve metrics with unique ids in catalog order', () => {
        expect(METRICS).toHaveLength(12);
        expect(METRICS.map((metric) => metric.id)).toEqual(EXPECTED_METRIC_IDS);
        expect(new Set(METRICS.map((metric) => metric.id)).size).toBe(12);
    });

    it('gives every metric complete, concise metadata', () => {
        const groupIds = METRIC_GROUPS.map((group) => group.id);
        for (const metric of METRICS) {
            expect(Object.keys(metric).sort()).toEqual(
                ['cumulative', 'description', 'group', 'id', 'label', 'shortLabel'].sort()
            );
            expect(typeof metric.label).toBe('string');
            expect(metric.label.length).toBeGreaterThan(0);
            expect(typeof metric.shortLabel).toBe('string');
            expect(metric.shortLabel.length).toBeGreaterThan(0);
            expect(typeof metric.description).toBe('string');
            expect(metric.description.length).toBeGreaterThan(0);
            expect(metric.description).not.toContain('\n');
            expect(groupIds).toContain(metric.group);
            expect(typeof metric.cumulative).toBe('boolean');
        }
    });

    it('groups metrics into cases, deaths and per-million rates', () => {
        const byGroup = (group) => METRICS.filter((metric) => metric.group === group).map((metric) => metric.id);
        expect(byGroup('cases')).toEqual(['new_cases', 'new_cases_smoothed', 'total_cases']);
        expect(byGroup('deaths')).toEqual(['new_deaths', 'new_deaths_smoothed', 'total_deaths']);
        expect(byGroup('rates')).toEqual([
            'new_cases_per_million',
            'new_cases_smoothed_per_million',
            'total_cases_per_million',
            'new_deaths_per_million',
            'new_deaths_smoothed_per_million',
            'total_deaths_per_million',
        ]);
    });

    it('marks only cumulative totals as cumulative', () => {
        const cumulative = METRICS.filter((metric) => metric.cumulative).map((metric) => metric.id);
        expect(cumulative).toEqual(CUMULATIVE_IDS);
    });
});

describe('getMetric', () => {
    it('returns the matching metric definition', () => {
        expect(getMetric('total_cases')).toMatchObject({
            id: 'total_cases',
            group: 'cases',
            cumulative: true,
        });
        expect(getMetric('new_cases_smoothed')).toMatchObject({
            id: 'new_cases_smoothed',
            group: 'cases',
            cumulative: false,
        });
        expect(getMetric('total_deaths_per_million')).toMatchObject({
            id: 'total_deaths_per_million',
            group: 'rates',
            cumulative: true,
        });
    });

    it('returns undefined for unknown or invalid ids', () => {
        expect(getMetric('does_not_exist')).toBeUndefined();
        expect(getMetric('')).toBeUndefined();
        expect(getMetric(null)).toBeUndefined();
        expect(getMetric(undefined)).toBeUndefined();
        expect(getMetric(42)).toBeUndefined();
    });
});

describe('isAggregateCode', () => {
    it('recognizes OWID aggregate codes only', () => {
        expect(isAggregateCode('OWID_WRL')).toBe(true);
        expect(isAggregateCode('OWID_KOS')).toBe(true);
        expect(isAggregateCode('USA')).toBe(false);
        expect(isAggregateCode('owid_wrl')).toBe(false);
        expect(isAggregateCode('OWID_')).toBe(true);
    });

    it('returns false for non-string values', () => {
        expect(isAggregateCode(null)).toBe(false);
        expect(isAggregateCode(undefined)).toBe(false);
        expect(isAggregateCode(123)).toBe(false);
        expect(isAggregateCode(['OWID_WRL'])).toBe(false);
        expect(isAggregateCode({ code: 'OWID_WRL' })).toBe(false);
    });
});

describe('listCountries', () => {
    it('lists non-aggregate countries sorted by location with summary fields', () => {
        const dataset = createCatalogDataset();
        const list = listCountries(dataset);

        expect(list).toEqual([
            { code: 'ZZZ', location: 'Atlantis', continent: null, population: null },
            { code: 'IND', location: 'India', continent: 'Asia', population: 1350 },
            { code: 'ITA', location: 'Italy', continent: 'Europe', population: null },
            { code: 'USA', location: 'United States', continent: 'North America', population: 331 },
        ]);
        expect(list.every((entry) => !entry.code.startsWith('OWID_'))).toBe(true);
    });

    it('includes aggregates when requested', () => {
        const list = listCountries(createCatalogDataset(), { includeAggregates: true });
        expect(list.map((entry) => entry.code)).toEqual(['ZZZ', 'IND', 'ITA', 'OWID_KOS', 'USA', 'OWID_WRL']);
        expect(list.find((entry) => entry.code === 'OWID_WRL')).toEqual({
            code: 'OWID_WRL',
            location: 'World',
            continent: null,
            population: null,
        });
    });

    it('returns an empty array for missing or malformed datasets', () => {
        expect(listCountries(null)).toEqual([]);
        expect(listCountries(undefined)).toEqual([]);
        expect(listCountries({})).toEqual([]);
        expect(listCountries({ countries: [] })).toEqual([]);
        expect(listCountries({ countries: {} }, { includeAggregates: true })).toEqual([]);
        expect(listCountries(null, null)).toEqual([]);
    });

    it('does not mutate the dataset', () => {
        const dataset = createCatalogDataset();
        const snapshot = JSON.stringify(dataset);
        listCountries(dataset, { includeAggregates: true });
        expect(JSON.stringify(dataset)).toBe(snapshot);
    });
});

describe('getCountry', () => {
    it('returns the country record for known codes including aggregates', () => {
        const dataset = createCatalogDataset();
        expect(getCountry(dataset, 'USA')).toBe(dataset.countries.USA);
        expect(getCountry(dataset, 'OWID_WRL')).toBe(dataset.countries.OWID_WRL);
    });

    it('returns null for unknown or invalid codes and datasets', () => {
        const dataset = createCatalogDataset();
        expect(getCountry(dataset, 'XXX')).toBeNull();
        expect(getCountry(dataset, '')).toBeNull();
        expect(getCountry(dataset, 'toString')).toBeNull();
        expect(getCountry(dataset, '__proto__')).toBeNull();
        expect(getCountry(dataset, 'constructor')).toBeNull();
        expect(getCountry(dataset, null)).toBeNull();
        expect(getCountry(dataset, 123)).toBeNull();
        expect(getCountry(null, 'USA')).toBeNull();
        expect(getCountry({}, 'USA')).toBeNull();
        expect(getCountry({ countries: [] }, 'USA')).toBeNull();
    });
});
