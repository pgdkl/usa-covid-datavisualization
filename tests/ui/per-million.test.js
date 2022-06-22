import { describe, it, expect } from 'vitest';
import { startDashboard } from '../../src/app.js';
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

describe('per-million metrics in the UI', () => {
    it('ranks and labels countries with rate precision for the smoothed cases rate', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('new_cases_smoothed_per_million');

        const rows = [...root.querySelectorAll('#ranking-chart .rank-row')];
        expect(rows.map((row) => row.dataset.code)).toEqual([
            'ITA',
            'FRA',
            'GBR',
            'NZL',
            'USA',
            'BRA',
            'IND',
        ]);
        expect(rows.map((row) => row.querySelector('.rank-row__value').textContent)).toEqual([
            '29.3',
            '7.86',
            '2.11',
            '1.49',
            '0.80',
            '0.27',
            '0.02',
        ]);
        expect(root.querySelector('#ranking-subtitle').textContent).toBe(
            'Top 7 countries by new cases per million, 7-day average (latest value in the snapshot).'
        );
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'New cases per million, 7-day average over time'
        );

        const legendMeta = Object.fromEntries(
            [...root.querySelectorAll('.legend-item')].map((item) => [
                item.dataset.code,
                item.querySelector('.legend-item__meta').textContent,
            ])
        );
        expect(legendMeta).toEqual({ USA: '0.80', IND: '0.02', ITA: '29.3' });
        const yTicks = [...root.querySelectorAll('.axis--y .tick text')].map(
            (node) => node.textContent
        );
        expect(yTicks.length).toBeGreaterThan(0);
        for (const tick of yTicks) {
            expect(tick).not.toContain('NaN');
            expect(tick).not.toContain('undefined');
        }
        controller.destroy();
    });

    it('formats per-million values in the chart tooltip', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('new_cases_smoothed_per_million');

        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { clientX: 830, clientY: 200, bubbles: true })
        );
        const rows = Object.fromEntries(
            [...root.querySelectorAll('.chart-tooltip__row')].map((row) => [
                row.dataset.code,
                row.querySelector('.chart-tooltip__value').textContent,
            ])
        );
        expect(rows).toEqual({ USA: '0.80', IND: '0.02', ITA: '29.3' });
        controller.destroy();
    });

    it('shows two decimals for small daily death rates and aligns death metrics', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        controller.setMetric('new_deaths_per_million');
        let legendMeta = Object.fromEntries(
            [...root.querySelectorAll('.legend-item')].map((item) => [
                item.dataset.code,
                item.querySelector('.legend-item__meta').textContent,
            ])
        );
        expect(legendMeta.USA).toBe('0.15');
        expect(root.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe(
            '12'
        );

        controller.setMetric('total_deaths_per_million');
        controller.setMode('aligned');
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'Total deaths per million since 100 deaths'
        );
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.querySelector('.axis-label--x').textContent).toBe('Days since 100 deaths');
        expect(root.querySelector('g.series[data-series-code="USA"]').dataset.pointCount).toBe(
            '3'
        );
        expect(root.querySelector('g.series[data-series-code="ITA"]').dataset.pointCount).toBe(
            '6'
        );
        expect(root.querySelector('g.series[data-series-code="IND"]')).toBeNull();
        expect(root.querySelector('#chart-note').textContent).toContain(
            'India has not reached 100 deaths'
        );
        legendMeta = Object.fromEntries(
            [...root.querySelectorAll('.legend-item')].map((item) => [
                item.dataset.code,
                item.querySelector('.legend-item__meta').textContent,
            ])
        );
        expect(legendMeta).toEqual({ USA: '0.63', ITA: '7.66' });
        controller.destroy();
    });

    it('renders a log scale for per-million daily cases', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('new_cases_per_million');
        controller.setScale('log');

        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg).not.toBeNull();
        expect(svg.getAttribute('data-scale')).toBe('log');
        expect(svg.querySelector('.axis-label--y').textContent).toBe(
            'New cases per million (log scale)'
        );
        for (const path of svg.querySelectorAll('path.series-line')) {
            expect(path.getAttribute('d')).not.toContain('NaN');
        }
        controller.destroy();
    });
});
