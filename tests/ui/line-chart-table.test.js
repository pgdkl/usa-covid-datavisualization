import { describe, it, expect } from 'vitest';
import { renderLineChartTable } from '../../src/components/lineChartTable.js';

/**
 * Create a table container attached to the document.
 *
 * @returns {HTMLDivElement} Mount point.
 */
function mount() {
    const container = document.createElement('div');
    document.body.append(container);
    return container;
}

/**
 * Generate an ISO date string offset from 2020-01-01.
 *
 * @param {number} offsetDays - Days to add.
 * @returns {string} ISO date.
 */
function isoDate(offsetDays) {
    const date = new Date(Date.UTC(2020, 0, 1 + offsetDays));
    return date.toISOString().slice(0, 10);
}

describe('renderLineChartTable', () => {
    it('renders nothing when series are empty or contain no values', () => {
        const container = mount();
        expect(renderLineChartTable(container, { series: [], metric: 'total_cases' })).toBeNull();
        expect(container.children).toHaveLength(0);

        expect(
            renderLineChartTable(container, {
                series: [{ code: 'USA', label: 'United States', values: [] }],
                metric: 'total_cases',
            })
        ).toBeNull();
        expect(container.children).toHaveLength(0);
    });

    it('builds a labelled, collapsed details table for timeline series', () => {
        const container = mount();
        const details = renderLineChartTable(container, {
            series: [
                {
                    code: 'USA',
                    label: 'United States',
                    values: [
                        { date: '2020-03-01', value: 8 },
                        { date: '2020-03-03', value: 24 },
                    ],
                },
                {
                    code: 'ITA',
                    label: 'Italy',
                    values: [
                        { date: '2020-03-01', value: 210 },
                        { date: '2020-03-02', value: 280 },
                        { date: '2020-03-03', value: 360 },
                    ],
                },
            ],
            metric: 'new_cases_smoothed',
        });

        expect(details.tagName).toBe('DETAILS');
        expect(details.open).toBe(false);
        expect(details.querySelector('summary').textContent).toBe('View chart data as table');
        expect(details.querySelector('caption').textContent).toBe(
            'Chart data for United States, Italy.'
        );
        expect([...details.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual([
            'Date',
            'United States',
            'Italy',
        ]);
        const rows = [...details.querySelectorAll('tbody tr')];
        expect(rows).toHaveLength(3);
        expect(rows[0].querySelector('th').textContent).toBe('Mar 1, 2020');
        expect(rows[0].querySelector('td[data-code="USA"]').textContent).toBe('8');
        // USA has no value on Mar 2: rendered as an em dash with the muted class.
        expect(rows[1].querySelector('td[data-code="USA"]').textContent).toBe('—');
        expect(rows[1].querySelector('td[data-code="USA"]').classList.contains('is-muted')).toBe(
            true
        );
        expect(rows[1].querySelector('td[data-code="ITA"]').textContent).toBe('280');
        expect(rows[2].querySelector('td[data-code="USA"]').textContent).toBe('24');
        expect(rows[2].querySelector('td[data-code="USA"]').classList.contains('is-muted')).toBe(
            false
        );
    });

    it('labels rows by day in aligned mode and formats per-million values', () => {
        const container = mount();
        renderLineChartTable(container, {
            series: [
                {
                    code: 'USA',
                    label: 'United States',
                    values: [
                        { day: 0, date: '2020-03-03', value: 0.802 },
                        { day: 1, date: '2020-03-04', value: 15.498 },
                    ],
                },
                {
                    code: 'ITA',
                    label: 'Italy',
                    values: [{ day: 0, date: '2020-03-01', value: 249.959 }],
                },
            ],
            metric: 'new_cases_smoothed_per_million',
            mode: 'aligned',
            threshold: 100,
            unit: 'cases',
        });

        const table = container.querySelector('.chart-data-table');
        const headers = [...table.querySelectorAll('thead th')].map((th) => th.textContent);
        expect(headers).toEqual(['Day', 'United States', 'Italy']);
        const rows = [...table.querySelectorAll('tbody tr')];
        expect(rows).toHaveLength(2);
        expect(rows[0].querySelector('th').textContent).toBe('Day 0 (Mar 3)');
        expect(rows[0].querySelector('td[data-code="USA"]').textContent).toBe('0.80');
        expect(rows[0].querySelector('td[data-code="ITA"]').textContent).toBe('250.0');
        expect(rows[1].querySelector('th').textContent).toBe('Day 1 (Mar 4)');
        expect(rows[1].querySelector('td[data-code="ITA"]').textContent).toBe('—');
        expect(rows[1].querySelector('td[data-code="ITA"]').classList.contains('is-muted')).toBe(
            true
        );
    });

    it('samples long series down to at most 60 rows, keeping the first and last keys', () => {
        const container = mount();
        const values = Array.from({ length: 100 }, (_, index) => ({
            date: isoDate(index),
            value: index + 1,
        }));
        renderLineChartTable(container, {
            series: [{ code: 'USA', label: 'United States', values }],
            metric: 'total_cases',
        });

        const rows = [...container.querySelectorAll('tbody tr')];
        expect(rows.length).toBeLessThanOrEqual(60);
        expect(rows.length).toBeGreaterThan(1);
        expect(rows[0].querySelector('th').textContent).toBe('Jan 1, 2020');
        expect(rows[rows.length - 1].querySelector('th').textContent).toBe('Apr 9, 2020');
        expect(container.querySelector('caption').textContent).toBe(
            `Sampled chart data (${rows.length} of 100 points) for United States.`
        );
        // The sampled rows are evenly spaced and keep their original values.
        expect(rows[1].querySelector('td').textContent).toBe('3');
    });

    it('does not sample when there are exactly 60 keys', () => {
        const container = mount();
        const values = Array.from({ length: 60 }, (_, index) => ({
            date: isoDate(index),
            value: index,
        }));
        renderLineChartTable(container, {
            series: [{ code: 'USA', label: 'United States', values }],
            metric: 'total_cases',
        });
        const rows = [...container.querySelectorAll('tbody tr')];
        expect(rows).toHaveLength(60);
        expect(container.querySelector('caption').textContent).toBe(
            'Chart data for United States.'
        );
    });

    it('replaces previous content when rendered again', () => {
        const container = mount();
        const series = [
            {
                code: 'USA',
                label: 'United States',
                values: [{ date: '2020-03-01', value: 1 }],
            },
        ];
        renderLineChartTable(container, { series, metric: 'new_cases' });
        renderLineChartTable(container, { series, metric: 'new_cases' });
        expect(container.querySelectorAll('details')).toHaveLength(1);
    });
});
