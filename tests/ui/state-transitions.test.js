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

describe('state transition sequences and render invariants', () => {
    it('keeps a single chart, legend, tooltip and table after repeated re-renders', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const seenDescIds = new Set();

        for (let round = 0; round < 4; round += 1) {
            controller.setMetric(round % 2 === 0 ? 'total_deaths' : 'new_cases_smoothed');
            const svg = root.querySelector('#line-chart svg.line-chart__svg');
            seenDescIds.add(svg.querySelector('desc').id);
            controller.setMode(round % 2 === 0 ? 'aligned' : 'timeline');
            controller.setScale(round % 2 === 0 ? 'log' : 'linear');
            controller.setScale('linear');
            controller.setMode('timeline');
        }
        expect(seenDescIds.size).toBeGreaterThan(1);

        expect(root.querySelectorAll('#line-chart svg.line-chart__svg')).toHaveLength(1);
        expect(root.querySelectorAll('#line-chart .chart-legend')).toHaveLength(1);
        expect(root.querySelectorAll('#line-chart [data-chart-tooltip]')).toHaveLength(1);
        expect(root.querySelectorAll('#line-chart [data-chart-overlay]')).toHaveLength(1);
        expect(root.querySelectorAll('#line-chart-table details')).toHaveLength(1);
        expect(root.querySelectorAll('#stats-table table')).toHaveLength(1);
        expect(root.querySelectorAll('#ranking-chart .rank-row')).toHaveLength(7);
        expect(root.querySelectorAll('.kpi-card')).toHaveLength(6);

        // Pointer listeners are attached once per render, so one move yields one tooltip.
        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 830, clientY: 200 })
        );
        expect(root.querySelectorAll('.chart-tooltip__row')).toHaveLength(3);
        expect(root.querySelectorAll('[data-chart-tooltip]')).toHaveLength(1);
        controller.destroy();
    });

    it('walks through a full comparison flow and resets cleanly', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        // Add the UK from the ranking, switch to aligned days, then remove Italy.
        root.querySelector('#ranking-chart .rank-row[data-code="GBR"]').click();
        controller.setMode('aligned');
        root.querySelector('.chip[data-code="ITA"] .chip__remove').click();
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'GBR']);
        expect(root.querySelector('#chart-note').hidden).toBe(true);
        let pointCounts = Object.fromEntries(
            [...root.querySelectorAll('g.series')].map((group) => [
                group.dataset.seriesCode,
                group.dataset.pointCount,
            ])
        );
        // USA: 10 aligned days, India: 4, UK (anchor Mar 4): 9 days.
        expect(pointCounts).toEqual({ USA: '10', IND: '4', GBR: '9' });

        // Switch to total deaths: the UK and USA reach 100 deaths, India does not.
        controller.setMetric('total_deaths');
        expect(root.querySelector('#chart-note').hidden).toBe(false);
        expect(root.querySelector('#chart-note').textContent).toContain(
            'India has not reached 100 deaths'
        );
        pointCounts = Object.fromEntries(
            [...root.querySelectorAll('g.series')].map((group) => [
                group.dataset.seriesCode,
                group.dataset.pointCount,
            ])
        );
        expect(pointCounts).toEqual({ USA: '3', GBR: '3' });

        // Adding New Zealand in aligned death mode keeps it out of the chart and updates the note.
        controller.addCountry('NZL');
        expect(root.querySelector('#chart-note').textContent).toContain(
            'Not shown: India, New Zealand have not reached 100 deaths'
        );
        expect(root.querySelector('g.series[data-series-code="NZL"]')).toBeNull();
        expect(root.querySelectorAll('.chip')).toHaveLength(4);

        controller.setScale('log');
        expect(root.querySelector('#line-chart svg').getAttribute('data-scale')).toBe('log');

        root.querySelector('#reset-btn').click();
        expect(controller.getState()).toEqual({
            status: 'ready',
            countries: ['USA', 'IND', 'ITA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });
        expect(root.querySelector('#chart-note').hidden).toBe(true);
        expect(root.querySelector('#line-chart svg').getAttribute('data-mode')).toBe('timeline');
        expect(root.querySelector('#line-chart svg').getAttribute('data-scale')).toBe('linear');
        expect(root.querySelectorAll('.chip')).toHaveLength(3);
        controller.destroy();
    });

    it('keeps aligned wording when a country is added from the ranking', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: createFixture(),
            initialMode: 'aligned',
        });
        root.querySelector('#ranking-chart .rank-row[data-code="FRA"]').click();
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA', 'FRA']);
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'New cases, 7-day average since 100 cases'
        );
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.getAttribute('data-mode')).toBe('aligned');
        expect(svg.querySelector('.axis-label--x').textContent).toBe('Days since 100 cases');
        // France reaches 100 cases on day 0 in the fixture, so it has all 12 days.
        expect(svg.querySelector('g.series[data-series-code="FRA"]').dataset.pointCount).toBe(
            '12'
        );
        controller.destroy();
    });

    it('does not leave stale dimming classes after a re-render', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const usaLegend = root.querySelector('.legend-item[data-code="USA"]');
        usaLegend.dispatchEvent(new MouseEvent('mouseenter'));
        expect(
            root.querySelector('g.series[data-series-code="IND"]').classList.contains('is-dimmed')
        ).toBe(true);

        controller.setMetric('total_cases');
        for (const group of root.querySelectorAll('g.series')) {
            expect(group.classList.contains('is-dimmed')).toBe(false);
        }
        for (const item of root.querySelectorAll('.legend-item')) {
            expect(item.classList.contains('is-dimmed')).toBe(false);
        }

        // Highlighting still works on the freshly rendered legend.
        const italyLegend = root.querySelector('.legend-item[data-code="ITA"]');
        italyLegend.dispatchEvent(new MouseEvent('mouseenter'));
        expect(
            root.querySelector('g.series[data-series-code="USA"]').classList.contains('is-dimmed')
        ).toBe(true);
        expect(
            root.querySelector('g.series[data-series-code="ITA"]').classList.contains('is-dimmed')
        ).toBe(false);
        controller.destroy();
    });
});
