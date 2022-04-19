import { describe, it, expect, vi } from 'vitest';
import { renderRankingChart } from '../../src/charts/barChart.js';
import {
    NEUTRAL_BAR_COLOR,
    SERIES_PALETTE,
    USA_COLOR,
    createCountryColorScale,
} from '../../src/charts/theme.js';

const SAMPLE_ROWS = [
    { rank: 1, code: 'ITA', location: 'Italy', value: 400 },
    { rank: 2, code: 'USA', location: 'United States', value: 300 },
    { rank: 3, code: 'IND', location: 'India', value: 200 },
    { rank: 4, code: 'FRA', location: 'France', value: 100 },
];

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
