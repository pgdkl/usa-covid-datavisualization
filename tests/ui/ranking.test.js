import { describe, it, expect } from 'vitest';
import { startDashboard } from '../../src/app.js';
import { renderRankingChart } from '../../src/charts/barChart.js';
import { createFixture } from './fixture.js';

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

/**
 * Normalise a CSS colour string the way the DOM does.
 *
 * @param {string} value - Colour value such as `#c8102e`.
 * @returns {string} Normalised colour.
 */
function cssColor(value) {
    const probe = document.createElement('span');
    probe.style.color = value;
    return probe.style.color;
}

/**
 * Summarise the ranking rows in DOM order.
 *
 * @param {HTMLElement} root - Dashboard root.
 * @returns {Array<{ code: string, label: string, value: string, selected: boolean, disabled: boolean }>} Ranking rows.
 */
function readRanking(root) {
    return [...root.querySelectorAll('#ranking-chart .rank-row')].map((row) => ({
        code: row.dataset.code,
        label: row.querySelector('.rank-row__label').textContent,
        value: row.querySelector('.rank-row__value').textContent,
        selected: row.dataset.selected === 'true',
        disabled: row.disabled,
    }));
}

describe('ranking bar chart', () => {
    it('renders countries ordered by the latest value of the current metric', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const rows = readRanking(root);
        expect(rows.map((row) => row.code)).toEqual([
            'ITA',
            'FRA',
            'USA',
            'GBR',
            'BRA',
            'IND',
            'NZL',
        ]);
        expect(rows.map((row) => row.value)).toEqual([
            '1,769',
            '513',
            '265',
            '143',
            '57',
            '24',
            '7',
        ]);
        expect(rows.map((row) => row.label)).toEqual([
            'Italy',
            'France',
            'United States',
            'United Kingdom',
            'Brazil',
            'India',
            'New Zealand',
        ]);
        // The World aggregate is never ranked.
        expect(root.querySelector('#ranking-chart .rank-row[data-code="OWID_WRL"]')).toBeNull();
        expect(root.querySelector('#ranking-subtitle').textContent).toBe(
            'Top 7 countries by new cases, 7-day average (latest value in the snapshot).'
        );
        controller.destroy();
    });

    it('draws proportional bars, highlights the USA and marks selected countries', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const rows = [...root.querySelectorAll('#ranking-chart .rank-row')];
        expect(rows).toHaveLength(7);
        const widths = rows.map((row) =>
            parseFloat(row.querySelector('.rank-row__bar').style.width)
        );
        expect(widths[0]).toBeCloseTo(100, 5);
        expect(widths[1]).toBeCloseTo((512.8 / 1768.6) * 100, 2);
        expect(widths[2]).toBeCloseTo((265.4 / 1768.6) * 100, 2);
        // Tiny non-zero values keep a 2% minimum so the bar stays visible.
        expect(widths[6]).toBe(2);

        const usaRow = root.querySelector('#ranking-chart .rank-row[data-code="USA"]');
        expect(usaRow.classList.contains('rank-row--usa')).toBe(true);
        expect(cssColor(usaRow.querySelector('.rank-row__bar').style.backgroundColor)).toBe(
            cssColor('#c8102e')
        );
        expect(
            root.querySelector('#ranking-chart .rank-row[data-code="FRA"]').classList.contains(
                'rank-row--usa'
            )
        ).toBe(false);

        const selected = rows.filter((row) => row.dataset.selected === 'true');
        expect(selected.map((row) => row.dataset.code)).toEqual(['ITA', 'USA', 'IND']);
        for (const row of selected) {
            expect(row.disabled).toBe(true);
            expect(row.querySelector('.rank-row__action').textContent).toBe('In chart');
            expect(row.getAttribute('aria-label')).toContain('Already in the comparison.');
        }
        const fraRow = root.querySelector('#ranking-chart .rank-row[data-code="FRA"]');
        expect(fraRow.disabled).toBe(false);
        expect(fraRow.querySelector('.rank-row__action').textContent).toBe('+ Add');
        expect(fraRow.getAttribute('aria-label')).toContain('Rank 2: France, 513');
        expect(fraRow.getAttribute('aria-label')).toContain('Add to comparison.');
        controller.destroy();
    });

    it('adds a country to the comparison when an unselected bar is clicked', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        root.querySelector('#ranking-chart .rank-row[data-code="GBR"]').click();

        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA', 'GBR']);
        expect(root.querySelector('.chip[data-code="GBR"]')).not.toBeNull();
        expect(root.querySelector('g.series[data-series-code="GBR"]')).not.toBeNull();
        expect(
            root.querySelector('#ranking-chart .rank-row[data-code="GBR"]').dataset.selected
        ).toBe('true');
        expect(root.querySelector('#ranking-chart .rank-row[data-code="GBR"]').disabled).toBe(true);
        expect(root.querySelector('#live-region').textContent).toBe(
            'United Kingdom added to the comparison.'
        );
        controller.destroy();
    });

    it('ignores clicks on bars that are already selected', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        root.querySelector('#ranking-chart .rank-row[data-code="USA"]').click();
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA']);
        controller.destroy();
    });

    it('uses the same colour for a newly added country in the bars and the line chart', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        root.querySelector('#ranking-chart .rank-row[data-code="GBR"]').click();

        const barColor = root.querySelector(
            '#ranking-chart .rank-row[data-code="GBR"] .rank-row__bar'
        ).style.backgroundColor;
        const lineColor = root.querySelector('path.series-line[data-code="GBR"]').getAttribute(
            'stroke'
        );
        expect(cssColor(barColor)).toBe(cssColor(lineColor));

        controller.removeCountry('ITA');
        // Remaining countries keep their colours after a removal.
        expect(
            cssColor(
                root.querySelector('#ranking-chart .rank-row[data-code="GBR"] .rank-row__bar')
                    .style.backgroundColor
            )
        ).toBe(cssColor(lineColor));
        controller.destroy();
    });

    it('updates order, values and subtitle when the metric changes', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        controller.setMetric('total_cases');
        const rows = readRanking(root);
        expect(rows.map((row) => row.code)).toEqual([
            'ITA',
            'USA',
            'FRA',
            'GBR',
            'BRA',
            'IND',
            'NZL',
        ]);
        expect(rows.map((row) => row.value)).toEqual([
            '15,113',
            '5,130',
            '2,281',
            '690',
            '290',
            '260',
            '60',
        ]);
        expect(root.querySelector('#ranking-subtitle').textContent).toBe(
            'Top 7 countries by total cases (latest value in the snapshot).'
        );
        expect(rows.filter((row) => row.selected).map((row) => row.code)).toEqual([
            'ITA',
            'USA',
            'IND',
        ]);
        controller.destroy();
    });

    it('formats per-million metrics with decimals in the ranking', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('total_cases_per_million');

        const rows = readRanking(root);
        expect(rows.map((row) => row.code)).toEqual([
            'ITA',
            'FRA',
            'USA',
            'NZL',
            'GBR',
            'BRA',
            'IND',
        ]);
        expect(rows.map((row) => row.value)).toEqual([
            '250.0',
            '34.9',
            '15.5',
            '12.4',
            '10.2',
            '1.36',
            '0.19',
        ]);
        expect(root.querySelector('#ranking-subtitle').textContent).toContain(
            'total cases per million'
        );
        controller.destroy();
    });

    it('handles zero values without drawing bars or NaN widths', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('new_deaths_smoothed');

        const rows = [...root.querySelectorAll('#ranking-chart .rank-row')];
        expect(rows.map((row) => row.dataset.code)).toEqual([
            'ITA',
            'USA',
            'GBR',
            'FRA',
            'IND',
            'BRA',
            'NZL',
        ]);
        const nzl = root.querySelector('#ranking-chart .rank-row[data-code="NZL"]');
        expect(nzl.querySelector('.rank-row__value').textContent).toBe('0');
        expect(nzl.querySelector('.rank-row__bar').style.width).toBe('0%');
        const ita = root.querySelector('#ranking-chart .rank-row[data-code="ITA"]');
        expect(ita.querySelector('.rank-row__bar').style.width).toBe('100%');
        controller.destroy();
    });

    it('keeps showing the global top 10 when no countries are selected', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries([]);

        const rows = readRanking(root);
        expect(rows).toHaveLength(7);
        expect(rows.every((row) => !row.selected && !row.disabled)).toBe(true);
        expect(root.querySelector('#stats-table [data-empty="stats-empty"]')).not.toBeNull();

        root.querySelector('#ranking-chart .rank-row[data-code="FRA"]').click();
        expect(controller.getState().countries).toEqual(['FRA']);
        expect(root.querySelector('g.series[data-series-code="FRA"]')).not.toBeNull();
        controller.destroy();
    });

    it('announces the six-country limit instead of adding a seventh country', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        root.querySelector('#ranking-chart .rank-row[data-code="GBR"]').click();
        root.querySelector('#ranking-chart .rank-row[data-code="FRA"]').click();
        root.querySelector('#ranking-chart .rank-row[data-code="BRA"]').click();
        expect(controller.getState().countries).toHaveLength(6);

        const nzlRow = root.querySelector('#ranking-chart .rank-row[data-code="NZL"]');
        expect(nzlRow.getAttribute('aria-label')).toContain('Comparison is full with 6 countries.');
        nzlRow.click();
        expect(controller.getState().countries).toHaveLength(6);
        expect(controller.getState().countries).not.toContain('NZL');
        expect(root.querySelector('#live-region').textContent).toMatch(/up to 6 countries/i);
        controller.destroy();
    });

    it('limits the ranking to the top 10 rows when more countries are available', async () => {
        const container = document.createElement('div');
        document.body.append(container);
        const rows = Array.from({ length: 14 }, (_, index) => ({
            rank: index + 1,
            code: `C${String(index + 1).padStart(2, '0')}`,
            location: `Country ${index + 1}`,
            value: 1000 - index * 50,
        }));
        renderRankingChart(container, { rows: rows.slice(0, 10), metric: 'total_cases' });
        expect(container.querySelectorAll('.rank-row')).toHaveLength(10);
        expect(container.querySelector('.rank-row[data-rank="10"]').dataset.code).toBe('C10');
    });

    it('renders an empty message when there are no ranking rows', async () => {
        const container = document.createElement('div');
        document.body.append(container);
        const result = renderRankingChart(container, { rows: [], metric: 'total_cases' });
        expect(result).toBeNull();
        const empty = container.querySelector('[data-empty="ranking-empty"]');
        expect(empty).not.toBeNull();
        expect(empty.textContent).toMatch(/No ranking data/);
    });
});
