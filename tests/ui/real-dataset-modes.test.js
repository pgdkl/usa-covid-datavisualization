import { describe, it, expect } from 'vitest';
import { startDashboard } from '../../src/app.js';
import { loadRealDataset } from './realFixture.js';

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

describe('prepared dataset dashboard: metric and mode changes', () => {
    it('re-ranks countries by total cases and updates the chart heading', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });

        controller.setMetric('total_cases');
        expect(root.querySelector('#chart-heading').textContent).toBe('Total cases over time');
        const rows = [...root.querySelectorAll('#ranking-chart .rank-row')];
        expect(rows.map((row) => row.dataset.code)).toEqual([
            'USA',
            'IND',
            'BRA',
            'RUS',
            'ARG',
            'ESP',
            'COL',
            'FRA',
            'PER',
            'MEX',
        ]);
        expect(rows[0].querySelector('.rank-row__value').textContent).toBe('8,273,304');
        expect(root.querySelector('#ranking-subtitle').textContent).toBe(
            'Top 10 countries by total cases (latest value in the snapshot).'
        );
        expect(
            root.querySelector('#stats-table tr[data-code="USA"] td[data-col="totalCases"]')
                .textContent
        ).toBe('8,273,304');
        controller.destroy();
    });

    it('aligns default countries by 100 cases and drops Fiji with a note', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });

        controller.setMode('aligned');
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'New cases, 7-day average since 100 cases'
        );
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.querySelector('.axis-label--x').textContent).toBe('Days since 100 cases');
        expect(svg.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe(
            '233'
        );
        expect(svg.querySelector('g.series[data-series-code="IND"]').dataset.pointCount).toBe(
            '219'
        );
        expect(svg.querySelector('g.series[data-series-code="ITA"]').dataset.pointCount).toBe(
            '241'
        );
        expect(root.querySelector('#chart-note').hidden).toBe(true);

        controller.addCountry('FJI');
        const note = root.querySelector('#chart-note');
        expect(note.hidden).toBe(false);
        expect(note.textContent).toBe(
            'Not shown: Fiji has not reached 100 cases in this dataset, so it is left out of this view.'
        );
        expect(root.querySelector('g.series[data-series-code="FJI"]')).toBeNull();
        expect(root.querySelector('.chip[data-code="FJI"]')).not.toBeNull();
        expect(
            root.querySelector('#stats-table tr[data-code="FJI"] td[data-col="totalCases"]')
                .textContent
        ).toBe('33');
        controller.destroy();
    });

    it('uses the 100-death threshold for death metrics in aligned mode', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });
        controller.setMetric('total_deaths');
        controller.setMode('aligned');

        expect(root.querySelector('#chart-heading').textContent).toBe(
            'Total deaths since 100 deaths'
        );
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.querySelector('.axis-label--x').textContent).toBe('Days since 100 deaths');
        expect(svg.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe(
            '218'
        );
        expect(svg.querySelector('g.series[data-series-code="IND"]').dataset.pointCount).toBe(
            '199'
        );
        expect(svg.querySelector('g.series[data-series-code="ITA"]').dataset.pointCount).toBe(
            '231'
        );

        controller.addCountry('FJI');
        const note = root.querySelector('#chart-note');
        expect(note.hidden).toBe(false);
        expect(note.textContent).toBe(
            'Not shown: Fiji has not reached 100 deaths in this dataset, so it is left out of this view.'
        );
        expect(
            root.querySelector('#stats-table tr[data-code="FJI"] td[data-col="totalDeaths"]')
                .textContent
        ).toBe('2');
        controller.destroy();
    });

    it('supports adding a country, per-million metrics and log scale together', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });

        const select = root.querySelector('#country-select');
        select.value = 'GBR';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA', 'GBR']);

        controller.setMetric('total_cases_per_million');
        controller.setScale('log');
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'Total cases per million over time'
        );
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.getAttribute('data-scale')).toBe('log');
        expect(svg.getAttribute('data-mode')).toBe('timeline');
        const paths = [...svg.querySelectorAll('path.series-line')];
        expect(paths.map((path) => path.dataset.code)).toEqual(['USA', 'IND', 'ITA', 'GBR']);
        for (const path of paths) {
            expect(path.getAttribute('d')).toMatch(/^M/);
            expect(path.getAttribute('d')).not.toContain('NaN');
        }

        const legendMeta = Object.fromEntries(
            [...root.querySelectorAll('.legend-item')].map((item) => [
                item.dataset.code,
                item.querySelector('.legend-item__meta').textContent,
            ])
        );
        expect(legendMeta.USA).toBe('24,994.7');
        expect(legendMeta.GBR).toBe('11,232.7');

        svg.querySelector('.chart-overlay').dispatchEvent(
            new MouseEvent('mousemove', { clientX: 840, clientY: 180, bubbles: true })
        );
        const tooltip = root.querySelector('[data-chart-tooltip]');
        expect(tooltip.hidden).toBe(false);
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Oct 21, 2020');
        const values = Object.fromEntries(
            [...tooltip.querySelectorAll('.chart-tooltip__row')].map((row) => [
                row.dataset.code,
                row.querySelector('.chart-tooltip__value').textContent,
            ])
        );
        expect(values).toEqual({
            USA: '24,994.7',
            IND: '5,544.3',
            ITA: '7,185.5',
            GBR: '11,232.7',
        });
        controller.destroy();
    });

    it('adds a country from the ranking and resets back to defaults', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: loadRealDataset() });

        const fraRow = root.querySelector('#ranking-chart .rank-row[data-code="FRA"]');
        expect(fraRow.disabled).toBe(false);
        fraRow.click();

        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA', 'FRA']);
        expect(root.querySelector('#live-region').textContent).toBe(
            'France added to the comparison.'
        );
        expect(root.querySelectorAll('.series-layer path.series-line')).toHaveLength(4);
        expect(
            root.querySelector('#ranking-chart .rank-row[data-code="FRA"]').dataset.selected
        ).toBe('true');

        controller.setMetric('total_deaths_per_million');
        controller.setMode('aligned');
        controller.setScale('log');
        root.querySelector('#reset-btn').click();

        expect(controller.getState()).toEqual({
            status: 'ready',
            countries: ['USA', 'IND', 'ITA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });
        expect(root.querySelector('#ranking-chart .rank-row[data-code="FRA"]').dataset.selected).toBe(
            'false'
        );
        expect(root.querySelector('#line-chart svg').getAttribute('data-mode')).toBe('timeline');
        controller.destroy();
    });
});
