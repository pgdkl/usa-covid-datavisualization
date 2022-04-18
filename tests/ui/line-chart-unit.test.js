import { describe, it, expect } from 'vitest';
import { renderLineChart } from '../../src/charts/lineChart.js';
import { USA_COLOR, createCountryColorScale, SERIES_PALETTE } from '../../src/charts/theme.js';

/**
 * Create a chart container attached to the document.
 *
 * @returns {HTMLDivElement} Chart mount point.
 */
function mount() {
    const container = document.createElement('div');
    document.body.append(container);
    return container;
}

/**
 * Read the rendered tooltip rows.
 *
 * @param {HTMLElement} container - Chart container.
 * @returns {Array<{ code: string, value: string, missing: boolean }>} Tooltip rows.
 */
function tooltipRows(container) {
    return [...container.querySelectorAll('.chart-tooltip__row')].map((row) => ({
        code: row.dataset.code,
        value: row.querySelector('.chart-tooltip__value').textContent,
        missing: row
            .querySelector('.chart-tooltip__value')
            .classList.contains('is-missing'),
    }));
}

describe('renderLineChart edge cases', () => {
    it('renders an empty state and returns null when there are no usable series', () => {
        const container = mount();
        expect(renderLineChart(container, { series: [], metric: 'total_cases' })).toBeNull();
        const empty = container.querySelector('[data-empty="chart-empty"]');
        expect(empty).not.toBeNull();
        expect(empty.querySelector('.chart-empty__title').textContent).toBe('No data to plot');
        expect(empty.textContent).toContain('No total cases values are available');

        expect(
            renderLineChart(container, {
                series: [{ code: 'USA', label: 'United States', values: [] }],
                metric: 'total_cases',
                emptyMessage: 'Custom empty copy.',
            })
        ).toBeNull();
        expect(container.querySelectorAll('.chart-empty')).toHaveLength(1);
        expect(container.textContent).toContain('Custom empty copy.');
        expect(container.querySelector('svg.line-chart__svg')).toBeNull();
    });

    it('skips malformed series entries and non-finite values', () => {
        const container = mount();
        const svg = renderLineChart(container, {
            series: [
                null,
                { code: 'USA', values: [{ date: '2020-03-01', value: 10 }] },
                { code: 'IND', label: 'India', values: [] },
                {
                    code: 'ITA',
                    label: 'Italy',
                    values: [
                        { date: '2020-03-01', value: null },
                        { date: 'bad-date', value: 5 },
                        { date: '2020-03-02', value: Number.NaN },
                        { date: '2020-03-03', value: 7 },
                    ],
                },
            ],
            metric: 'total_cases',
        });
        expect(svg).not.toBeNull();
        expect([...container.querySelectorAll('.legend-item')].map((item) => item.dataset.code)).toEqual([
            'USA',
            'ITA',
        ]);
        expect(container.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe(
            '1'
        );
        expect(container.querySelector('g.series[data-series-code="ITA"]').dataset.pointCount).toBe(
            '1'
        );
        // Labels default to the country code when missing.
        expect(container.querySelector('.legend-item[data-code="USA"] .legend-item__label').textContent).toBe(
            'USA'
        );
    });

    it('draws a visible marker for a single-point timeline series without NaNs', () => {
        const container = mount();
        const svg = renderLineChart(container, {
            series: [
                {
                    code: 'USA',
                    label: 'United States',
                    values: [{ date: '2020-03-01', value: 42 }],
                },
            ],
            metric: 'new_cases_smoothed',
        });
        const path = svg.querySelector('path.series-line');
        expect(path.getAttribute('d')).toMatch(/^M/);
        expect(path.getAttribute('d')).not.toContain('NaN');
        const dot = svg.querySelector('.series-end');
        expect(Number.isFinite(Number(dot.getAttribute('cx')))).toBe(true);
        expect(Number.isFinite(Number(dot.getAttribute('cy')))).toBe(true);
        expect(svg.querySelectorAll('.axis--x .tick').length).toBeGreaterThanOrEqual(2);
        expect(svg.querySelectorAll('.grid--y line').length).toBeGreaterThan(0);
        expect(svg.getAttribute('data-mode')).toBe('timeline');
        expect(svg.getAttribute('data-scale')).toBe('linear');
    });

    it('handles a single aligned day by padding the numeric x domain', () => {
        const container = mount();
        const svg = renderLineChart(container, {
            series: [
                {
                    code: 'IND',
                    label: 'India',
                    anchorDate: '2020-03-09',
                    threshold: 100,
                    values: [{ day: 0, date: '2020-03-09', value: 12 }],
                },
            ],
            metric: 'new_cases_smoothed',
            mode: 'aligned',
        });
        expect(svg).not.toBeNull();
        expect(svg.querySelector('.axis-label--x').textContent).toBe('Days since 100 cases');
        const ticks = [...svg.querySelectorAll('.axis--x .tick text')].map((node) => node.textContent);
        expect(ticks).toEqual(['0', '1']);
        const path = svg.querySelector('path.series-line');
        expect(path.getAttribute('d')).not.toContain('NaN');
        expect(svg.querySelector('desc').textContent).toContain('Day 0 is the date each country reached 100 cases');
    });

    it('derives aligned day numbers from anchor dates when day is missing', () => {
        const container = mount();
        const svg = renderLineChart(container, {
            series: [
                {
                    code: 'ITA',
                    label: 'Italy',
                    anchorDate: '2020-03-01',
                    values: [
                        { date: '2020-03-01', value: 10 },
                        { date: '2020-03-03', value: 30 },
                        { date: '2020-03-06', value: 60 },
                    ],
                },
            ],
            metric: 'new_cases_smoothed',
            mode: 'aligned',
            threshold: 100,
            unit: 'cases',
        });
        expect(svg.querySelector('g.series[data-series-code="ITA"]').dataset.pointCount).toBe('3');
        const ticks = [...svg.querySelectorAll('.axis--x .tick text')].map((node) => node.textContent);
        expect(ticks).toContain('5');
        svg.querySelector('.chart-overlay').dispatchEvent(
            new MouseEvent('mousemove', { clientX: 830, clientY: 200, bubbles: true })
        );
        expect(container.querySelector('.chart-tooltip__title').textContent).toBe(
            'Day 5 since 100 cases'
        );
    });

    it('supports negative values on a linear scale', () => {
        const container = mount();
        const svg = renderLineChart(container, {
            series: [
                {
                    code: 'USA',
                    label: 'United States',
                    values: [
                        { date: '2020-03-01', value: -5 },
                        { date: '2020-03-02', value: -1 },
                        { date: '2020-03-03', value: 0 },
                        { date: '2020-03-04', value: 3 },
                    ],
                },
            ],
            metric: 'new_cases',
        });
        const path = svg.querySelector('path.series-line');
        expect(path.getAttribute('d')).not.toContain('NaN');
        expect(svg.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe('4');
        const yTicks = [...svg.querySelectorAll('.axis--y .tick text')].map((node) => node.textContent);
        expect(yTicks.some((tick) => tick.startsWith('-'))).toBe(true);
        svg.querySelector('.chart-overlay').dispatchEvent(
            new MouseEvent('mousemove', { clientX: 67, clientY: 200, bubbles: true })
        );
        expect(tooltipRows(container)).toEqual([{ code: 'USA', value: '-5', missing: false }]);
    });
});

describe('renderLineChart log scale handling', () => {
    it('plots only strictly positive values and marks non-positive tooltip values', () => {
        const container = mount();
        const svg = renderLineChart(container, {
            series: [
                {
                    code: 'USA',
                    label: 'United States',
                    values: [
                        { date: '2020-03-01', value: 0 },
                        { date: '2020-03-02', value: -2 },
                        { date: '2020-03-03', value: 5 },
                        { date: '2020-03-04', value: 50 },
                    ],
                },
            ],
            metric: 'new_cases',
            scale: 'log',
        });
        expect(svg.getAttribute('data-scale')).toBe('log');
        expect(svg.querySelector('.axis-label--y').textContent).toBe('New cases (log scale)');
        expect(svg.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe('2');
        const path = svg.querySelector('path.series-line');
        expect(path.getAttribute('d')).not.toContain('NaN');

        const overlay = svg.querySelector('.chart-overlay');
        overlay.dispatchEvent(new MouseEvent('mousemove', { clientX: 67, clientY: 150, bubbles: true }));
        expect(tooltipRows(container)).toEqual([{ code: 'USA', value: '0', missing: true }]);
        expect(container.querySelectorAll('.hover-dot')).toHaveLength(0);

        overlay.dispatchEvent(new MouseEvent('mousemove', { clientX: 830, clientY: 150, bubbles: true }));
        expect(tooltipRows(container)).toEqual([{ code: 'USA', value: '50', missing: false }]);
        expect(container.querySelectorAll('.hover-dot')).toHaveLength(1);
    });

    it('mutes legend items and skips paths for series without positive values', () => {
        const container = mount();
        const svg = renderLineChart(container, {
            series: [
                {
                    code: 'USA',
                    label: 'United States',
                    values: [
                        { date: '2020-03-01', value: 10 },
                        { date: '2020-03-02', value: 20 },
                    ],
                },
                {
                    code: 'NZL',
                    label: 'New Zealand',
                    values: [
                        { date: '2020-03-01', value: 0 },
                        { date: '2020-03-02', value: -1 },
                    ],
                },
            ],
            metric: 'new_deaths',
            scale: 'log',
        });
        const nzlGroup = svg.querySelector('g.series[data-series-code="NZL"]');
        expect(nzlGroup.dataset.pointCount).toBe('0');
        expect(nzlGroup.querySelector('path')).toBeNull();
        const nzlLegend = container.querySelector('.legend-item[data-code="NZL"]');
        expect(nzlLegend.classList.contains('is-muted')).toBe(true);
        expect(nzlLegend.querySelector('.legend-item__meta').textContent).toBe(
            'not on log scale'
        );
        expect(container.querySelector('.legend-item[data-code="USA"]').classList.contains('is-muted')).toBe(
            false
        );
        // Tooltip still lists both countries so the hidden zero is explained.
        svg.querySelector('.chart-overlay').dispatchEvent(
            new MouseEvent('mousemove', { clientX: 830, clientY: 150, bubbles: true })
        );
        expect(tooltipRows(container)).toEqual([
            { code: 'USA', value: '20', missing: false },
            { code: 'NZL', value: '-1', missing: true },
        ]);
    });

    it('shows a log-specific empty state when nothing is positive', () => {
        const container = mount();
        const result = renderLineChart(container, {
            series: [
                {
                    code: 'NZL',
                    label: 'New Zealand',
                    values: [
                        { date: '2020-03-01', value: 0 },
                        { date: '2020-03-02', value: 0 },
                    ],
                },
            ],
            metric: 'new_deaths_smoothed',
            scale: 'log',
        });
        expect(result).toBeNull();
        const empty = container.querySelector('[data-empty="chart-log-empty"]');
        expect(empty).not.toBeNull();
        expect(empty.textContent).toMatch(/log scale/i);
        expect(container.querySelector('svg.line-chart__svg')).toBeNull();
    });
});

describe('renderLineChart colours, identity and pointer events', () => {
    it('uses the USA colour by default and respects a provided colour scale', () => {
        const container = mount();
        const colorScale = createCountryColorScale(['USA', 'IND']);
        const svg = renderLineChart(container, {
            series: [
                {
                    code: 'USA',
                    label: 'United States',
                    values: [
                        { date: '2020-03-01', value: 1 },
                        { date: '2020-03-02', value: 2 },
                    ],
                },
                {
                    code: 'IND',
                    label: 'India',
                    values: [
                        { date: '2020-03-01', value: 1 },
                        { date: '2020-03-02', value: 1 },
                    ],
                },
            ],
            metric: 'new_cases',
            colorScale,
        });
        expect(svg.querySelector('path.series-line[data-code="USA"]').getAttribute('stroke')).toBe(
            USA_COLOR
        );
        expect(svg.querySelector('path.series-line[data-code="IND"]').getAttribute('stroke')).toBe(
            SERIES_PALETTE[0]
        );
        expect(
            container.querySelector('.legend-item[data-code="IND"] .legend-swatch').style
                .backgroundColor
        ).not.toBe('');
        expect(container.querySelector('.chart-overlay').getAttribute('width')).toBe('768');
        expect(container.querySelector('.chart-overlay').getAttribute('height')).toBe('336');
    });

    it('generates unique description ids on every render and replaces old content', () => {
        const container = mount();
        const series = [
            {
                code: 'USA',
                label: 'United States',
                values: [{ date: '2020-03-01', value: 5 }],
            },
        ];
        const first = renderLineChart(container, { series, metric: 'new_cases' });
        const firstDesc = first.querySelector('desc').id;
        const second = renderLineChart(container, { series, metric: 'total_cases' });
        const secondDesc = second.querySelector('desc').id;
        expect(firstDesc).not.toBe(secondDesc);
        expect(container.querySelectorAll('svg.line-chart__svg')).toHaveLength(1);
        expect(container.querySelector('.line-chart')?.classList ?? container.classList).toContain(
            'line-chart'
        );
    });

    it('handles svg-level mousemove, touch events and unknown metric ids', () => {
        const container = mount();
        const svg = renderLineChart(container, {
            series: [
                {
                    code: 'USA',
                    label: 'United States',
                    values: [
                        { date: '2020-03-01', value: 5 },
                        { date: '2020-03-02', value: 8 },
                    ],
                },
            ],
            metric: 'custom_metric',
        });
        expect(svg.getAttribute('aria-label')).toContain('custom_metric');
        expect(svg.querySelector('.axis-label--y').textContent).toBe('custom_metric');

        svg.dispatchEvent(new MouseEvent('mousemove', { clientX: 830, clientY: 200, bubbles: true }));
        const tooltip = container.querySelector('.chart-tooltip');
        expect(tooltip.hidden).toBe(false);
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 2, 2020');
        expect(tooltip.querySelector('.chart-tooltip__value').textContent).toBe('8');

        svg.dispatchEvent(new MouseEvent('mouseleave'));
        expect(tooltip.hidden).toBe(true);

        const touch = new Event('touchstart', { bubbles: true });
        Object.defineProperty(touch, 'touches', {
            value: [{ clientX: 67, clientY: 200 }],
        });
        svg.querySelector('.chart-overlay').dispatchEvent(touch);
        expect(tooltip.hidden).toBe(false);
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 1, 2020');
        expect(tooltip.querySelector('.chart-tooltip__value').textContent).toBe('5');
    });

    it('ignores non-navigation keys on the overlay', () => {
        const container = mount();
        renderLineChart(container, {
            series: [
                {
                    code: 'USA',
                    label: 'United States',
                    values: [
                        { date: '2020-03-01', value: 5 },
                        { date: '2020-03-02', value: 8 },
                    ],
                },
            ],
            metric: 'new_cases',
        });
        const overlay = container.querySelector('.chart-overlay');
        const event = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
        overlay.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(container.querySelector('.chart-tooltip').hidden).toBe(true);
    });
});
