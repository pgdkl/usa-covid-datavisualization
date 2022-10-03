import { describe, it, expect, vi } from 'vitest';
import { startDashboard } from '../../src/app.js';
import { renderLineChart } from '../../src/charts/lineChart.js';
import { renderRankingChart } from '../../src/charts/barChart.js';
import { renderLineChartTable } from '../../src/components/lineChartTable.js';
import {
    NEUTRAL_BAR_COLOR,
    SERIES_PALETTE,
    USA_COLOR,
    createCountryColorScale,
} from '../../src/charts/theme.js';
import { createFixture } from './fixture.js';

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

const SAMPLE_ROWS = [
    { rank: 1, code: 'ITA', location: 'Italy', value: 400 },
    { rank: 2, code: 'USA', location: 'United States', value: 300 },
    { rank: 3, code: 'IND', location: 'India', value: 200 },
    { rank: 4, code: 'FRA', location: 'France', value: 100 },
];

/**
 * Normalise a CSS colour string the way the DOM does.
 *
 * @param {string} value - Colour value.
 * @returns {string} Normalised colour.
 */
function cssColor(value) {
    const probe = document.createElement('span');
    probe.style.color = value;
    return probe.style.color;
}

describe('renderRankingChart edge cases', () => {
    it('renders an empty message for missing, malformed or non-finite rows', () => {
        const container = mount();
        expect(renderRankingChart(container, {})).toBeNull();
        expect(container.querySelector('[data-empty="ranking-empty"]')).not.toBeNull();

        const result = renderRankingChart(container, {
            rows: [
                null,
                { rank: 1, code: 'USA', location: 'United States', value: Number.NaN },
                { rank: 2, code: 'IND', location: 'India', value: null },
                { rank: 3, location: 'Nowhere', value: 5 },
            ],
            metric: 'total_cases',
        });
        expect(result).toBeNull();
        expect(container.querySelectorAll('.chart-empty, .rank-row')).toHaveLength(0);
        expect(container.querySelectorAll('.ranking-empty')).toHaveLength(1);
    });

    it('filters out invalid rows but keeps the valid ones', () => {
        const container = mount();
        renderRankingChart(container, {
            rows: [
                { rank: 1, code: 'USA', location: 'United States', value: 100 },
                { rank: 2, code: 'BAD', location: 'Bad row', value: Number.POSITIVE_INFINITY },
                { rank: 3, code: 'IND', location: 'India', value: 0 },
            ],
            metric: 'total_cases',
        });
        const rows = [...container.querySelectorAll('.rank-row')];
        expect(rows.map((row) => row.dataset.code)).toEqual(['USA', 'IND']);
        expect(rows[0].querySelector('.rank-row__bar').style.width).toBe('100%');
        expect(rows[1].querySelector('.rank-row__bar').style.width).toBe('0%');
        expect(rows[1].querySelector('.rank-row__value').textContent).toBe('0');
    });

    it('invokes onAddCountry with the row code for unselected rows only', () => {
        const container = mount();
        const onAddCountry = vi.fn();
        renderRankingChart(container, {
            rows: SAMPLE_ROWS,
            metric: 'total_cases',
            selectedCodes: ['USA', 'IND'],
            onAddCountry,
        });

        container.querySelector('.rank-row[data-code="FRA"]').click();
        expect(onAddCountry).toHaveBeenCalledTimes(1);
        expect(onAddCountry).toHaveBeenCalledWith('FRA');

        container.querySelector('.rank-row[data-code="USA"]').click();
        expect(onAddCountry).toHaveBeenCalledTimes(1);
        expect(container.querySelector('.rank-row[data-code="USA"]').disabled).toBe(true);
        expect(container.querySelector('.rank-row[data-code="FRA"]').disabled).toBe(false);
    });

    it('works without an onAddCountry callback', () => {
        const container = mount();
        renderRankingChart(container, { rows: SAMPLE_ROWS, metric: 'total_cases' });
        expect(() => container.querySelector('.rank-row[data-code="ITA"]').click()).not.toThrow();
    });

    it('explains the limit on enabled rows when the comparison is full', () => {
        const container = mount();
        renderRankingChart(container, {
            rows: SAMPLE_ROWS,
            metric: 'total_cases',
            selectedCodes: ['ITA', 'USA', 'IND'],
            atLimit: true,
        });
        const fra = container.querySelector('.rank-row[data-code="FRA"]');
        expect(fra.disabled).toBe(false);
        expect(fra.getAttribute('aria-label')).toContain('Comparison is full with 6 countries.');
        expect(fra.getAttribute('title')).toContain('limit 6');
        const selected = container.querySelector('.rank-row[data-code="USA"]');
        expect(selected.getAttribute('aria-label')).toContain('Already in the comparison.');
    });

    it('colours bars by selection state and always highlights the USA', () => {
        const container = mount();
        const colorScale = createCountryColorScale(['USA', 'IND']);
        renderRankingChart(container, {
            rows: SAMPLE_ROWS,
            metric: 'total_cases',
            selectedCodes: ['USA', 'IND'],
            colorScale,
        });
        const barColor = (code) =>
            cssColor(
                document.querySelector(`.rank-row[data-code="${code}"] .rank-row__bar`).style
                    .backgroundColor
            );
        expect(barColor('USA')).toBe(cssColor(USA_COLOR));
        expect(barColor('IND')).toBe(cssColor(SERIES_PALETTE[0]));
        expect(barColor('ITA')).toBe(cssColor(NEUTRAL_BAR_COLOR));
        expect(barColor('FRA')).toBe(cssColor(NEUTRAL_BAR_COLOR));
        expect(container.querySelector('.rank-row[data-code="USA"]').classList.contains('rank-row--usa')).toBe(
            true
        );
        expect(container.querySelector('.rank-row__action').textContent).toBe('+ Add');
    });

    it('caps bar widths at 100% and keeps a minimum for tiny non-zero values', () => {
        const container = mount();
        renderRankingChart(container, {
            rows: [
                { rank: 1, code: 'USA', location: 'United States', value: 1000 },
                { rank: 2, code: 'IND', location: 'India', value: 500 },
                { rank: 3, code: 'ITA', location: 'Italy', value: 5 },
            ],
            metric: 'total_cases',
        });
        const widths = [...container.querySelectorAll('.rank-row__bar')].map((bar) =>
            parseFloat(bar.style.width)
        );
        expect(widths).toEqual([100, 50, 2]);
    });

    it('uses neutral widths when every value is zero or negative', () => {
        const container = mount();
        renderRankingChart(container, {
            rows: [
                { rank: 1, code: 'USA', location: 'United States', value: 0 },
                { rank: 2, code: 'IND', location: 'India', value: -4 },
            ],
            metric: 'new_cases',
        });
        const widths = [...container.querySelectorAll('.rank-row__bar')].map(
            (bar) => bar.style.width
        );
        expect(widths).toEqual(['0%', '0%']);
        expect(container.querySelector('.rank-row[data-code="IND"] .rank-row__value').textContent).toBe(
            '-4'
        );
    });

    it('trusts the provided row order and ranks and replaces prior content', () => {
        const container = mount();
        renderRankingChart(container, { rows: SAMPLE_ROWS, metric: 'total_cases' });
        const ol = renderRankingChart(container, {
            rows: [SAMPLE_ROWS[3], SAMPLE_ROWS[0]],
            metric: 'total_cases',
            selectedCodes: 'USA',
        });
        expect(ol.tagName).toBe('OL');
        expect(container.querySelectorAll('.rank-list')).toHaveLength(1);
        expect(container.dataset.metric).toBe('total_cases');
        expect(container.classList.contains('ranking-chart')).toBe(true);
        const rows = [...container.querySelectorAll('.rank-row')];
        expect(rows.map((row) => row.dataset.code)).toEqual(['FRA', 'ITA']);
        expect(rows.map((row) => row.querySelector('.rank-row__rank').textContent)).toEqual([
            '#4',
            '#1',
        ]);
        // Non-array selectedCodes is ignored without throwing.
        expect(rows.every((row) => !row.disabled)).toBe(true);
        expect(container.querySelector('[data-ranking-footnote]').textContent).toMatch(
            /World aggregate is not ranked/
        );
    });

    it('falls back to the raw metric id for unknown metrics', () => {
        const container = mount();
        renderRankingChart(container, {
            rows: [SAMPLE_ROWS[0]],
            metric: 'my_metric',
        });
        const list = container.querySelector('.rank-list');
        expect(list.getAttribute('aria-label')).toContain('my_metric');
        expect(container.querySelector('.rank-row__value').textContent).toBe('400');
        expect(container.querySelector('.rank-row').getAttribute('aria-label')).toContain(
            '400 my_metric'
        );
    });
});

/**
 * Create and attach a dashboard root element.
 *
 * @returns {HTMLDivElement} Mounted root.
 */
function mountRoot() {
    const root = document.createElement('div');
    document.body.append(root);
    return root;
}

describe('tooltip positioning and pointer mapping', () => {
    it('maps client coordinates through the rendered SVG bounding box when available', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        // Simulate a responsive 50% scale rendering of the 860x420 viewBox.
        svg.getBoundingClientRect = () => ({
            left: 10,
            top: 20,
            width: 430,
            height: 210,
            right: 440,
            bottom: 230,
        });
        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(
            new MouseEvent('mousemove', {
                bubbles: true,
                clientX: 10 + 430 * (830 / 860),
                clientY: 20 + 210 * (200 / 420),
            })
        );
        const tooltip = root.querySelector('[data-chart-tooltip]');
        expect(tooltip.hidden).toBe(false);
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 12, 2020');
        expect(parseFloat(tooltip.style.left)).toBeCloseTo((830 / 860) * 100, 1);
        controller.destroy();
    });

    it('clamps pointer positions to the chart area at the edges', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        const tooltip = root.querySelector('[data-chart-tooltip]');

        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: -50, clientY: -50 })
        );
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 1, 2020');
        expect(parseFloat(tooltip.style.left)).toBe(0);
        // Vertical position is limited to the plot area (top margin 26 of 420).
        expect(parseFloat(tooltip.style.top)).toBeCloseTo((26 / 420) * 100, 2);
        const guide = root.querySelector('.hover-guide');
        expect(Number(guide.getAttribute('x1'))).toBeGreaterThanOrEqual(0);
        expect(Number(guide.getAttribute('x1'))).toBeLessThanOrEqual(768);

        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 2000, clientY: 2000 })
        );
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 12, 2020');
        expect(parseFloat(tooltip.style.left)).toBe(100);
        // Bottom of the plot area: 26 + 336 = 362 of 420.
        expect(parseFloat(tooltip.style.top)).toBeCloseTo((362 / 420) * 100, 2);
        expect(tooltip.classList.contains('chart-tooltip--flip')).toBe(true);
        controller.destroy();
    });

    it('flips the tooltip just past 62% of the plot width', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        const tooltip = root.querySelector('[data-chart-tooltip]');
        // Flip is based on the snapped key position. The plot spans x = 66..834,
        // so the threshold is 66 + 768 * 0.62 = 542.16.
        // clientX 500 snaps to Mar 7 at x = 484.9 (no flip).
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 500, clientY: 200 })
        );
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 7, 2020');
        expect(tooltip.classList.contains('chart-tooltip--flip')).toBe(false);
        // clientX 600 snaps to Mar 9 at x = 624.5 (flip).
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 600, clientY: 200 })
        );
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 9, 2020');
        expect(tooltip.classList.contains('chart-tooltip--flip')).toBe(true);
        controller.destroy();
    });

    it('handles the same mouse event dispatched from the overlay or the SVG once', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 830, clientY: 200 })
        );
        const rows = [...root.querySelectorAll('.chart-tooltip__row')];
        expect(rows).toHaveLength(3);
        expect(new Set(rows.map((row) => row.dataset.code)).size).toBe(3);

        svg.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 70, clientY: 200 }));
        expect(root.querySelector('.chart-tooltip__title').textContent).toBe('Mar 1, 2020');
        svg.dispatchEvent(new MouseEvent('mouseleave'));
        expect(root.querySelector('[data-chart-tooltip]').hidden).toBe(true);
        controller.destroy();
    });

    it('hides the tooltip when the pointer leaves the overlay but stays on the SVG', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 400, clientY: 200 })
        );
        expect(root.querySelector('[data-chart-tooltip]').hidden).toBe(false);
        overlay.dispatchEvent(new MouseEvent('mouseleave'));
        expect(root.querySelector('[data-chart-tooltip]').hidden).toBe(true);
        controller.destroy();
    });
});

describe('tooltip content safety and formatting', () => {
    it('renders country labels as text, never as HTML', () => {
        const container = document.createElement('div');
        document.body.append(container);
        const hostileLabel = '<img src=x onerror="window.__xss = true">';
        renderLineChart(container, {
            series: [
                {
                    code: 'USA',
                    label: hostileLabel,
                    values: [
                        { date: '2020-03-01', value: 10 },
                        { date: '2020-03-02', value: 20 },
                    ],
                },
            ],
            metric: 'new_cases',
        });
        container.querySelector('.chart-overlay').dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 830, clientY: 200 })
        );
        const tooltip = container.querySelector('.chart-tooltip');
        expect(tooltip.querySelector('img')).toBeNull();
        expect(tooltip.querySelector('.chart-tooltip__label').textContent).toBe(hostileLabel);
        expect(container.querySelector('.legend-item__label').textContent).toBe(hostileLabel);
        expect(container.querySelector('.line-chart__svg desc').textContent).toContain(hostileLabel);
    });

    it('shows formatted death counts and No data rows in the tooltip', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('total_deaths');

        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 70, clientY: 180 })
        );
        const rows = [...root.querySelectorAll('.chart-tooltip__row')].map((row) => ({
            code: row.dataset.code,
            value: row.querySelector('.chart-tooltip__value').textContent,
            missing: row
                .querySelector('.chart-tooltip__value')
                .classList.contains('is-missing'),
        }));
        // Italy's first total_deaths row is null in the fixture.
        expect(rows).toEqual([
            { code: 'USA', value: '0', missing: false },
            { code: 'IND', value: '0', missing: false },
            { code: 'ITA', value: 'No data', missing: true },
        ]);
        expect(root.querySelectorAll('.hover-dot')).toHaveLength(2);
        controller.destroy();
    });
});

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
