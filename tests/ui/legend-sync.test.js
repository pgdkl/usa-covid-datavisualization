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

/**
 * Normalise a CSS colour value through the DOM.
 *
 * @param {string} value - Colour value.
 * @returns {string} Normalised colour.
 */
function cssColor(value) {
    const probe = document.createElement('span');
    probe.style.color = value;
    return probe.style.color;
}

/**
 * Read legend entries in DOM order.
 *
 * @param {HTMLElement} root - Dashboard root.
 * @returns {Array<{ code: string, label: string, meta: string, color: string, metaTitle: string }>} Legend entries.
 */
function readLegend(root) {
    return [...root.querySelectorAll('.legend-item')].map((item) => ({
        code: item.dataset.code,
        label: item.querySelector('.legend-item__label').textContent,
        meta: item.querySelector('.legend-item__meta').textContent,
        metaTitle: item.querySelector('.legend-item__meta').getAttribute('title') || '',
        color: cssColor(item.querySelector('.legend-swatch').style.backgroundColor),
    }));
}

describe('legend synchronisation with the charts', () => {
    it('matches legend swatches to line colours and keeps colours stable across changes', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const initial = readLegend(root);
        for (const entry of initial) {
            const stroke = root
                .querySelector(`path.series-line[data-code="${entry.code}"]`)
                .getAttribute('stroke');
            expect(entry.color).toBe(cssColor(stroke));
        }
        const colorsByCode = Object.fromEntries(initial.map((entry) => [entry.code, entry.color]));
        expect(new Set(Object.values(colorsByCode)).size).toBe(3);

        controller.addCountry('GBR');
        const withUk = readLegend(root);
        expect(withUk.map((entry) => entry.code)).toEqual(['USA', 'IND', 'ITA', 'GBR']);
        expect(withUk.find((entry) => entry.code === 'USA').color).toBe(colorsByCode.USA);
        expect(withUk.find((entry) => entry.code === 'IND').color).toBe(colorsByCode.IND);
        expect(withUk.find((entry) => entry.code === 'ITA').color).toBe(colorsByCode.ITA);
        const uk = withUk.find((entry) => entry.code === 'GBR');
        expect(uk.label).toBe('United Kingdom');
        expect(uk.meta).toBe('143');
        expect(uk.color).toBe(
            cssColor(
                root.querySelector('path.series-line[data-code="GBR"]').getAttribute('stroke')
            )
        );
        expect(new Set(withUk.map((entry) => entry.color)).size).toBe(4);

        controller.removeCountry('ITA');
        const afterRemove = readLegend(root);
        expect(afterRemove.map((entry) => entry.code)).toEqual(['USA', 'IND', 'GBR']);
        expect(afterRemove.find((entry) => entry.code === 'IND').color).toBe(colorsByCode.IND);
        expect(afterRemove.find((entry) => entry.code === 'GBR').color).toBe(uk.color);
        controller.destroy();
    });

    it('updates legend values when the metric changes and in aligned mode', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        expect(readLegend(root).map((entry) => entry.meta)).toEqual(['265', '24', '1,769']);
        expect(readLegend(root)[0].metaTitle).toBe('Latest value on Mar 12, 2020');

        controller.setMetric('total_deaths');
        expect(readLegend(root).map((entry) => entry.meta)).toEqual(['210', '32', '463']);

        controller.setMode('aligned');
        const aligned = readLegend(root);
        // India never reaches 100 deaths in the fixture, so it drops out in aligned mode.
        expect(aligned.map((entry) => entry.code)).toEqual(['USA', 'ITA']);
        expect(aligned.map((entry) => entry.meta)).toEqual(['210', '463']);
        expect(aligned[1].metaTitle).toBe('Latest value, day 5');
        expect(root.querySelector('#chart-note').textContent).toContain(
            'India has not reached 100 deaths'
        );
        controller.destroy();
    });

    it('leaves omitted aligned countries out of the legend, tooltip and data table', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.addCountry('NZL');
        controller.setMode('aligned');

        expect(readLegend(root).map((entry) => entry.code)).toEqual(['USA', 'IND', 'ITA']);
        expect(root.querySelectorAll('#line-chart-table thead th[data-code]')).toHaveLength(3);
        expect(
            root.querySelector('#line-chart-table thead th[data-code="NZL"]')
        ).toBeNull();

        root.querySelector('[data-chart-overlay]').dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: 830, clientY: 200 })
        );
        const tooltipCodes = [...root.querySelectorAll('.chart-tooltip__row')].map(
            (row) => row.dataset.code
        );
        expect(tooltipCodes).toEqual(['USA', 'IND', 'ITA']);
        controller.destroy();
    });

    it('clears legend dimming on blur and updates meta after removing a country', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const legend = root.querySelector('.chart-legend');
        const usa = legend.querySelector('.legend-item[data-code="USA"]');
        const india = legend.querySelector('.legend-item[data-code="IND"]');

        india.dispatchEvent(new FocusEvent('focus'));
        expect(usa.classList.contains('is-dimmed')).toBe(true);
        expect(
            root.querySelector('g.series[data-series-code="USA"]').classList.contains('is-dimmed')
        ).toBe(true);
        india.dispatchEvent(new FocusEvent('blur'));
        expect(usa.classList.contains('is-dimmed')).toBe(false);
        expect(
            root.querySelector('g.series[data-series-code="USA"]').classList.contains('is-dimmed')
        ).toBe(false);

        controller.setCountries(['USA', 'ITA']);
        expect(readLegend(root).map((entry) => entry.label)).toEqual([
            'United States',
            'Italy',
        ]);
        controller.destroy();
    });
});
