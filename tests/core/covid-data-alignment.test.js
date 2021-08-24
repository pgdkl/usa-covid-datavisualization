import { describe, it, expect } from 'vitest';
import { alignSeriesByThreshold } from '../../src/lib/covidData.js';

function createAlignmentDataset() {
    return {
        countries: {
            USA: {
                location: 'United States',
                data: [
                    { date: '2020-03-01', total_cases: 50, new_cases_smoothed: 5 },
                    { date: '2020-03-02', total_cases: 80, new_cases_smoothed: 8 },
                    { date: '2020-03-03', total_cases: 100, new_cases_smoothed: 10 },
                    { date: '2020-03-04', total_cases: 130, new_cases_smoothed: null },
                    { date: '2020-03-05', total_cases: 160, new_cases_smoothed: 15 },
                    { date: '2020-03-08', total_cases: 250, new_cases_smoothed: 20 },
                    { date: '2020-03-10', total_cases: 300, new_cases_smoothed: 0 },
                ],
            },
            IND: {
                location: 'India',
                data: [
                    { date: '2020-01-01', total_cases: 90, new_cases_smoothed: 4 },
                    { date: '2020-01-05', total_cases: 150 },
                    { date: '2020-01-07', total_cases: 200, new_cases_smoothed: 22 },
                ],
            },
            ITA: {
                location: 'Italy',
                data: [
                    { date: '2020-01-01', total_cases: 10, new_cases_smoothed: 1 },
                    { date: '2020-02-01', total_cases: 99, new_cases_smoothed: 9 },
                ],
            },
            FRA: {
                location: 'France',
                data: [
                    { date: '2020-03-15', total_cases: 200, total_deaths: 2, new_cases_smoothed: 30, new_deaths_smoothed: 1.5 },
                    { date: '2020-04-01', total_cases: 500, total_deaths: 4, new_cases_smoothed: 40, new_deaths_smoothed: 1.8 },
                    { date: '2020-04-03', total_cases: 900, total_deaths: 5, new_cases_smoothed: 50, new_deaths_smoothed: 2 },
                    { date: '2020-04-04', total_cases: 1200, total_deaths: 7, new_cases_smoothed: 55, new_deaths_smoothed: 2.5 },
                ],
            },
            LEAP: {
                location: 'Leap Land',
                data: [
                    { date: '2020-02-27', total_cases: 150, new_cases_smoothed: 1 },
                    { date: '2020-02-28', total_cases: 200, new_cases_smoothed: 2 },
                    { date: '2020-02-29', total_cases: 250, new_cases_smoothed: 3 },
                    { date: '2020-03-01', total_cases: 300, new_cases_smoothed: 4 },
                    { date: '2020-03-02', total_cases: 350, new_cases_smoothed: 5 },
                ],
            },
            OWID_WRL: {
                location: 'World',
                data: [
                    { date: '2020-01-01', total_cases: 500, new_cases_smoothed: 20 },
                    { date: '2020-01-03', total_cases: 900, new_cases_smoothed: 30 },
                ],
            },
        },
    };
}

describe('alignSeriesByThreshold', () => {
    it('anchors at the first threshold crossing and maps values to 0-based days', () => {
        const aligned = alignSeriesByThreshold(
            createAlignmentDataset(),
            ['USA', 'ITA', 'IND', 'XXX'],
            'new_cases_smoothed'
        );

        expect(aligned).toEqual([
            {
                code: 'USA',
                label: 'United States',
                anchorDate: '2020-03-03',
                threshold: 100,
                values: [
                    { day: 0, date: '2020-03-03', value: 10 },
                    { day: 2, date: '2020-03-05', value: 15 },
                    { day: 5, date: '2020-03-08', value: 20 },
                    { day: 7, date: '2020-03-10', value: 0 },
                ],
            },
            {
                code: 'IND',
                label: 'India',
                anchorDate: '2020-01-05',
                threshold: 100,
                values: [{ day: 2, date: '2020-01-07', value: 22 }],
            },
        ]);
    });

    it('omits countries that never reach the threshold and unknown codes', () => {
        const aligned = alignSeriesByThreshold(createAlignmentDataset(), ['ITA', 'XXX'], 'new_cases_smoothed');
        expect(aligned).toEqual([]);
    });

    it('handles anchors that jump past the threshold and missing metric values on the anchor date', () => {
        const aligned = alignSeriesByThreshold(createAlignmentDataset(), ['IND'], 'new_cases_smoothed');
        expect(aligned[0].anchorDate).toBe('2020-01-05');
        expect(aligned[0].values).toEqual([{ day: 2, date: '2020-01-07', value: 22 }]);
    });

    it('honours a custom threshold', () => {
        const aligned = alignSeriesByThreshold(createAlignmentDataset(), ['USA', 'FRA'], 'new_cases_smoothed', {
            threshold: 500,
        });
        expect(aligned).toHaveLength(1);
        expect(aligned[0]).toEqual({
            code: 'FRA',
            label: 'France',
            anchorDate: '2020-04-01',
            threshold: 500,
            values: [
                { day: 0, date: '2020-04-01', value: 40 },
                { day: 2, date: '2020-04-03', value: 50 },
                { day: 3, date: '2020-04-04', value: 55 },
            ],
        });
    });

    it('uses a custom base metric for the threshold anchor', () => {
        const aligned = alignSeriesByThreshold(createAlignmentDataset(), ['USA', 'FRA'], 'new_deaths_smoothed', {
            baseMetric: 'total_deaths',
            threshold: 5,
        });
        expect(aligned).toEqual([
            {
                code: 'FRA',
                label: 'France',
                anchorDate: '2020-04-03',
                threshold: 5,
                values: [
                    { day: 0, date: '2020-04-03', value: 2 },
                    { day: 1, date: '2020-04-04', value: 2.5 },
                ],
            },
        ]);
    });

    it('computes day offsets in UTC across leap day and month boundaries', () => {
        const aligned = alignSeriesByThreshold(createAlignmentDataset(), ['LEAP'], 'new_cases_smoothed', {
            threshold: 100,
        });
        expect(aligned[0].anchorDate).toBe('2020-02-27');
        expect(aligned[0].values.map((point) => [point.day, point.date, point.value])).toEqual([
            [0, '2020-02-27', 1],
            [1, '2020-02-28', 2],
            [2, '2020-02-29', 3],
            [3, '2020-03-01', 4],
            [4, '2020-03-02', 5],
        ]);
    });

    it('supports a zero threshold so the first available point becomes the anchor', () => {
        const dataset = {
            countries: {
                EARLY: {
                    location: 'Early',
                    data: [
                        { date: '2020-01-01', total_cases: 0, new_cases_smoothed: 0 },
                        { date: '2020-01-02', total_cases: 5, new_cases_smoothed: 1 },
                    ],
                },
            },
        };
        expect(alignSeriesByThreshold(dataset, ['EARLY'], 'new_cases_smoothed', { threshold: 0 })).toEqual([
            {
                code: 'EARLY',
                label: 'Early',
                anchorDate: '2020-01-01',
                threshold: 0,
                values: [
                    { day: 0, date: '2020-01-01', value: 0 },
                    { day: 1, date: '2020-01-02', value: 1 },
                ],
            },
        ]);
    });

    it('includes aggregate locations when requested and keeps anchors with empty target series', () => {
        const dataset = createAlignmentDataset();
        const aligned = alignSeriesByThreshold(dataset, ['OWID_WRL'], 'new_cases_smoothed');
        expect(aligned).toEqual([
            {
                code: 'OWID_WRL',
                label: 'World',
                anchorDate: '2020-01-01',
                threshold: 100,
                values: [
                    { day: 0, date: '2020-01-01', value: 20 },
                    { day: 2, date: '2020-01-03', value: 30 },
                ],
            },
        ]);

        const missingMetric = alignSeriesByThreshold(dataset, ['USA'], 'nonexistent_metric');
        expect(missingMetric).toEqual([
            {
                code: 'USA',
                label: 'United States',
                anchorDate: '2020-03-03',
                threshold: 100,
                values: [],
            },
        ]);
    });

    it('applies default options when options are null or threshold is invalid', () => {
        const dataset = createAlignmentDataset();
        const fromNull = alignSeriesByThreshold(dataset, ['USA'], 'new_cases_smoothed', null);
        expect(fromNull).toHaveLength(1);
        expect(fromNull[0].anchorDate).toBe('2020-03-03');
        expect(fromNull[0].threshold).toBe(100);

        const invalidThreshold = alignSeriesByThreshold(dataset, ['USA'], 'new_cases_smoothed', {
            threshold: Number.NaN,
        });
        expect(invalidThreshold[0].anchorDate).toBe('2020-03-03');
        expect(invalidThreshold[0].threshold).toBe(100);
    });

    it('returns an empty array for invalid inputs and does not mutate the dataset', () => {
        const dataset = createAlignmentDataset();
        const snapshot = JSON.stringify(dataset);
        expect(alignSeriesByThreshold(dataset, [], 'new_cases_smoothed')).toEqual([]);
        expect(alignSeriesByThreshold(dataset, null, 'new_cases_smoothed')).toEqual([]);
        expect(alignSeriesByThreshold(dataset, 'USA', 'new_cases_smoothed')).toEqual([]);
        expect(alignSeriesByThreshold(null, ['USA'], 'new_cases_smoothed')).toEqual([]);
        expect(JSON.stringify(dataset)).toBe(snapshot);
    });
});
