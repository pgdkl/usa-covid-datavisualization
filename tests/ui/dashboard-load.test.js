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
    root.id = 'test-root';
    document.body.append(root);
    return root;
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('dashboard loading and shell', () => {
    it('renders a loading state first, then the dashboard once data arrives', async () => {
        const fixture = createFixture();
        let resolveFetch;
        const fetchMock = vi.fn(
            () =>
                new Promise((resolve) => {
                    resolveFetch = resolve;
                })
        );
        vi.stubGlobal('fetch', fetchMock);
        const root = mountRoot();

        const pending = startDashboard(root, { dataUrl: './fixture-data.json' });

        expect(root.dataset.status).toBe('loading');
        const loading = root.querySelector('[role="status"]');
        expect(loading).not.toBeNull();
        expect(loading.textContent).toMatch(/loading covid-19 data/i);
        expect(root.querySelector('.dashboard')).toBeNull();

        resolveFetch({ ok: true, json: async () => fixture });
        const controller = await pending;

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith('./fixture-data.json');
        expect(controller.getState()).toEqual({
            status: 'ready',
            countries: ['USA', 'IND', 'ITA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });
        expect(root.dataset.status).toBe('ready');
        expect(root.querySelector('.status-panel')).toBeNull();
        expect(root.querySelector('.dashboard')).not.toBeNull();
        controller.destroy();
    });

    it('shows the loading panel for one tick even when options.data is supplied', async () => {
        const root = mountRoot();
        const pending = startDashboard(root, { data: createFixture() });

        expect(root.dataset.status).toBe('loading');
        expect(root.querySelector('[role="status"]').textContent).toMatch(/loading covid-19 data/i);
        expect(root.querySelector('.dashboard')).toBeNull();

        const controller = await pending;
        expect(controller.getState().status).toBe('ready');
        expect(root.dataset.status).toBe('ready');
        expect(root.querySelector('.dashboard')).not.toBeNull();
        expect(root.querySelector('.status-panel')).toBeNull();
        controller.destroy();
    });

    it('renders from options.data and exposes a skip link and landmarks', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        expect(root.querySelector('header.hero')).not.toBeNull();
        expect(root.querySelector('main#main-content')).not.toBeNull();
        expect(root.querySelector('footer.site-footer')).not.toBeNull();
        expect(root.querySelector('a.skip-link').getAttribute('href')).toBe('#main-content');
        expect(root.querySelectorAll('main section.card').length).toBe(3);
        controller.destroy();
    });

    it('shows the headline, subtitle, as-of badge and source note in the hero', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        expect(root.querySelector('.hero__title').textContent).toBe(
            'How is the USA handling COVID-19?'
        );
        expect(root.querySelector('.hero__subtitle').textContent).toMatch(/Our World in Data/);
        const asOf = root.querySelector('[data-as-of]');
        expect(asOf.textContent).toBe('As of Mar 12, 2020');
        const source = root.querySelector('[data-source="owid"]');
        expect(source.textContent).toMatch(/Our World in Data/);
        expect(source.textContent).toMatch(/demo snapshot/i);
        const countriesFact = root.querySelector('[data-hero-fact="countries"]');
        expect(countriesFact.textContent).toContain('7 countries and territories');
        controller.destroy();
    });

    it('renders dataset totals and source note in the footer', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const footer = root.querySelector('footer.site-footer');
        expect(footer.textContent).toMatch(/Our World in Data/);
        expect(footer.textContent).toMatch(/not live/i);
        expect(footer.textContent).toContain('7 countries and territories');
        expect(footer.textContent).toContain('Mar 1, 2020 – Mar 12, 2020');
        controller.destroy();
    });

    it('accepts initial countries, metric, mode and scale options', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: createFixture(),
            initialCountries: ['GBR', 'FRA'],
            initialMetric: 'total_deaths',
            initialMode: 'aligned',
            initialScale: 'log',
        });

        expect(controller.getState()).toEqual({
            status: 'ready',
            countries: ['GBR', 'FRA'],
            metric: 'total_deaths',
            mode: 'aligned',
            scale: 'log',
        });
        expect(root.querySelector('#metric-select').value).toBe('total_deaths');
        expect(root.querySelector('#log-toggle').checked).toBe(true);
        expect(root.querySelector('input[name="mode"][value="aligned"]').checked).toBe(true);
        expect(root.querySelector('[data-chart-overlay]')).not.toBeNull();
        controller.destroy();
    });

    it('caps initial countries at six and ignores unknown codes', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: createFixture(),
            initialCountries: ['USA', 'IND', 'ITA', 'GBR', 'FRA', 'BRA', 'NZL', 'XXX', 'USA'],
        });
        expect(controller.getState().countries).toEqual([
            'USA',
            'IND',
            'ITA',
            'GBR',
            'FRA',
            'BRA',
        ]);
        controller.destroy();
    });

    it('falls back to safe defaults for unknown initial metric and mode values', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: createFixture(),
            initialMetric: 'not_a_metric',
            initialMode: 'sideways',
            initialScale: 'cubed',
        });
        expect(controller.getState().metric).toBe('new_cases_smoothed');
        expect(controller.getState().mode).toBe('timeline');
        expect(controller.getState().scale).toBe('linear');
        controller.destroy();
    });
});
