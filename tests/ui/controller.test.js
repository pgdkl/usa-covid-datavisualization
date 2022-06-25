import { describe, it, expect, vi, afterEach } from 'vitest';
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

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('dashboard controller edge cases', () => {
    it('fetches the default data URL when no data or dataUrl is provided', async () => {
        const fetchMock = vi.fn().mockResolvedValueOnce({
            ok: true,
            json: async () => createFixture(),
        });
        vi.stubGlobal('fetch', fetchMock);
        const root = mountRoot();
        const stale = document.createElement('p');
        stale.id = 'stale-content';
        root.append(stale);
        const controller = await startDashboard(root);

        expect(fetchMock).toHaveBeenCalledWith('./data/covid-data.json');
        expect(root.querySelector('#stale-content')).toBeNull();
        expect(controller.getState()).toEqual({
            status: 'ready',
            countries: ['USA', 'IND', 'ITA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });
        controller.destroy();
    });

    it('returns the current state from mutators and keeps getState snapshots isolated', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const afterMetric = controller.setMetric('total_cases');
        expect(afterMetric).toEqual(controller.getState());
        expect(afterMetric.countries).not.toBe(controller.getState().countries);
        afterMetric.countries.push('GBR');
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA']);
        expect(controller.getState().metric).toBe('total_cases');
    });

    it('treats repeated identical mutations as no-ops for announcements', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const live = root.querySelector('#live-region');

        controller.setMetric('total_cases');
        expect(live.textContent).toBe('Metric changed to Total cases.');
        controller.setMetric('total_cases');
        expect(live.textContent).toBe('Metric changed to Total cases.');

        controller.setMode('aligned');
        expect(live.textContent).toBe('Showing Total cases by days since 100 cases.');
        controller.setMode('aligned');
        expect(live.textContent).toBe('Showing Total cases by days since 100 cases.');

        controller.setScale('log');
        expect(live.textContent).toMatch(/Log scale enabled/);
        controller.setScale('log');
        expect(live.textContent).toMatch(/Log scale enabled/);

        controller.setCountries(['USA', 'USA']);
        expect(controller.getState().countries).toEqual(['USA']);
        expect(live.textContent).toBe('Comparing United States.');
        controller.setCountries(['USA']);
        expect(live.textContent).toBe('Comparing United States.');
    });

    it('ignores removals of countries that are not selected and empty add requests', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const live = root.querySelector('#live-region');

        controller.addCountry('GBR');
        expect(live.textContent).toBe('United Kingdom added to the comparison.');
        controller.removeCountry('FRA');
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA', 'GBR']);
        expect(live.textContent).toBe('United Kingdom added to the comparison.');

        controller.addCountry('');
        controller.addCountry(null);
        controller.addCountry(42);
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA', 'GBR']);
        expect(live.textContent).toBe('United Kingdom added to the comparison.');
        controller.destroy();
    });

    it('treats a selection of only unknown codes as an empty comparison', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries(['ZZZ', 'XXX']);

        expect(controller.getState().countries).toEqual([]);
        expect(root.querySelector('#live-region').textContent).toBe(
            'No countries selected. The comparison chart is empty.'
        );
        expect(root.querySelector('#line-chart [data-empty="chart-empty"]')).not.toBeNull();
        controller.destroy();
    });

    it('combines metric changes with aligned mode announcements', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMode('aligned');
        controller.setMetric('total_deaths');
        expect(root.querySelector('#live-region').textContent).toBe(
            'Metric changed to Total deaths. Showing days since 100 deaths.'
        );
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'Total deaths since 100 deaths'
        );

        controller.setMetric('new_cases_per_million');
        expect(root.querySelector('#live-region').textContent).toBe(
            'Metric changed to New cases per million. Showing days since 100 cases.'
        );
        controller.setMode('timeline');
        expect(root.querySelector('#live-region').textContent).toBe(
          'Showing New cases per million over time.'
        );
        controller.destroy();
    });

    it('keeps scale and mode independent when toggled in any order', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setScale('log');
        controller.setMode('aligned');
        expect(controller.getState().scale).toBe('log');
        expect(controller.getState().mode).toBe('aligned');
        expect(root.querySelector('#log-toggle').checked).toBe(true);
        expect(root.querySelector('#mode-aligned').checked).toBe(true);
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.getAttribute('data-scale')).toBe('log');
        expect(svg.getAttribute('data-mode')).toBe('aligned');
        controller.destroy();
    });

    it('announces Reset even when the dashboard is already at its defaults', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.reset();
        expect(root.querySelector('#live-region').textContent).toBe(
            'Reset to the default view: United States, India, Italy.'
        );
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA']);
        controller.destroy();
    });

    it('supports an empty initial country list and destroys idempotently', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: createFixture(),
            initialCountries: [],
        });
        expect(controller.getState().countries).toEqual([]);
        expect(root.querySelector('#line-chart [data-empty="chart-empty"]')).not.toBeNull();
        expect(root.querySelector('#line-chart [data-empty-action="reset"]')).not.toBeNull();

        controller.destroy();
        controller.destroy();
        expect(root.children).toHaveLength(0);
        expect(controller.getState().countries).toEqual([]);
        expect(() => controller.reset()).not.toThrow();
        expect(root.children).toHaveLength(0);
    });
});
