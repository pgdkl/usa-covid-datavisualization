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

/**
 * Build a minimal successful fetch response for the fixture dataset.
 *
 * @param {object} payload - JSON body.
 * @returns {{ ok: boolean, status: number, json: () => Promise<object> }} Response-like object.
 */
function okResponse(payload) {
    return { ok: true, status: 200, json: async () => payload };
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('load errors and retry', () => {
    it('shows an error panel when fetch rejects, then recovers on Retry', async () => {
        const fetchMock = vi.fn().mockRejectedValueOnce(new Error('Network down'));
        vi.stubGlobal('fetch', fetchMock);
        const root = mountRoot();

        const controller = await startDashboard(root, { dataUrl: './data/covid.json' });

        expect(controller.getState().status).toBe('error');
        expect(root.dataset.status).toBe('error');
        const alert = root.querySelector('[role="alert"]');
        expect(alert).not.toBeNull();
        expect(alert.textContent).toContain('Could not load the COVID-19 data');
        expect(alert.querySelector('[data-error-detail]').textContent).toBe('Network down');
        expect(alert.textContent).toContain('./data/covid.json');
        expect(root.querySelector('.dashboard')).toBeNull();

        const retry = alert.querySelector('button[data-action="retry"]');
        expect(retry.textContent).toBe('Retry');
        expect(retry.getAttribute('aria-label')).toBe('Retry loading the COVID-19 data');

        fetchMock.mockResolvedValueOnce(okResponse(createFixture()));
        retry.click();

        // Loading panel replaces the error panel immediately.
        expect(controller.getState().status).toBe('loading');
        expect(root.dataset.status).toBe('loading');
        expect(root.querySelector('[role="status"]').textContent).toMatch(/loading covid-19 data/i);
        expect(root.querySelector('[role="alert"]')).toBeNull();

        await vi.waitFor(() => expect(controller.getState().status).toBe('ready'));
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(root.dataset.status).toBe('ready');
        expect(root.querySelector('[role="alert"]')).toBeNull();
        expect(root.querySelector('.dashboard')).not.toBeNull();
        expect(root.querySelector('#line-chart svg.line-chart__svg')).not.toBeNull();

        // The same controller keeps working after a retry.
        controller.setMetric('total_deaths');
        expect(root.querySelector('#chart-heading').textContent).toBe('Total deaths over time');
        controller.destroy();
    });

    it('reports HTTP error statuses and still allows a Retry', async () => {
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce({ ok: false, status: 404, statusText: 'Not Found' });
        vi.stubGlobal('fetch', fetchMock);
        const root = mountRoot();

        const controller = await startDashboard(root, { dataUrl: './missing.json' });
        expect(controller.getState().status).toBe('error');
        const detail = root.querySelector('[data-error-detail]').textContent;
        expect(detail).toContain('404');
        expect(detail).toContain('missing.json');

        fetchMock.mockResolvedValueOnce(okResponse(createFixture()));
        root.querySelector('[data-action="retry"]').click();
        await vi.waitFor(() => expect(controller.getState().status).toBe('ready'));
        expect(root.querySelector('.dashboard')).not.toBeNull();
        controller.destroy();
    });

    it('shows a validation error when the fetched JSON is not a valid dataset', async () => {
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(okResponse({ countries: {} }))
            .mockResolvedValueOnce(okResponse(createFixture()));
        vi.stubGlobal('fetch', fetchMock);
        const root = mountRoot();

        const controller = await startDashboard(root, { dataUrl: './bad.json' });
        expect(controller.getState().status).toBe('error');
        expect(root.querySelector('[data-error-detail]').textContent).toContain(
            'Dataset.countries must be a non-empty object'
        );

        root.querySelector('[data-action="retry"]').click();
        await vi.waitFor(() => expect(controller.getState().status).toBe('ready'));
        expect(root.querySelector('.dashboard')).not.toBeNull();
        controller.destroy();
    });

    it('stays in the error state if a retry fails again', async () => {
        const fetchMock = vi
            .fn()
            .mockRejectedValueOnce(new Error('First failure'))
            .mockRejectedValueOnce(new Error('Second failure'))
            .mockResolvedValueOnce(okResponse(createFixture()));
        vi.stubGlobal('fetch', fetchMock);
        const root = mountRoot();

        const controller = await startDashboard(root, { dataUrl: './data.json' });
        expect(root.querySelector('[data-error-detail]').textContent).toBe('First failure');

        root.querySelector('[data-action="retry"]').click();
        await vi.waitFor(() =>
            expect(root.querySelector('[data-error-detail]')?.textContent).toBe('Second failure')
        );
        expect(controller.getState().status).toBe('error');

        root.querySelector('[data-action="retry"]').click();
        await vi.waitFor(() => expect(controller.getState().status).toBe('ready'));
        expect(fetchMock).toHaveBeenCalledTimes(3);
        controller.destroy();
    });

    it('shows an error panel for invalid options.data and keeps Retry safe', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, {
            data: { countries: {}, meta: {} },
        });
        expect(controller.getState().status).toBe('error');
        expect(root.querySelector('[role="alert"]')).not.toBeNull();
        expect(root.querySelector('[data-error-detail]').textContent).toContain('countries');

        root.querySelector('[data-action="retry"]').click();
        await vi.waitFor(() => expect(root.querySelector('[role="alert"]')).not.toBeNull());
        expect(controller.getState().status).toBe('error');
        controller.destroy();
        expect(root.children).toHaveLength(0);
    });

    it('handles a fetch response whose JSON parsing fails', async () => {
        const fetchMock = vi.fn().mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => {
                throw new SyntaxError('Unexpected token < in JSON');
            },
        });
        vi.stubGlobal('fetch', fetchMock);
        const root = mountRoot();

        const controller = await startDashboard(root, { dataUrl: './broken.json' });
        expect(controller.getState().status).toBe('error');
        expect(root.querySelector('[data-error-detail]').textContent).toContain(
            'Unexpected token'
        );
        controller.destroy();
    });

    it('passes the configured dataUrl to fetch', async () => {
        const fetchMock = vi.fn().mockResolvedValueOnce(okResponse(createFixture()));
        vi.stubGlobal('fetch', fetchMock);
        const root = mountRoot();
        const controller = await startDashboard(root, {
            dataUrl: 'https://example.test/covid.json',
        });
        expect(fetchMock).toHaveBeenCalledWith('https://example.test/covid.json');
        controller.destroy();
    });
});

describe('destroy and lifecycle', () => {
    it('removes all dashboard content, listeners and status from the root', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        expect(root.children.length).toBeGreaterThan(0);

        const addButton = root.querySelector('#add-country-btn');
        const metricSelect = root.querySelector('#metric-select');
        controller.destroy();

        expect(root.children).toHaveLength(0);
        expect(root.dataset.status).toBeUndefined();
        expect(controller.getState().status).toBe('ready');

        // Detached controls can no longer change state or re-render the root.
        metricSelect.value = 'total_deaths';
        metricSelect.dispatchEvent(new Event('change', { bubbles: true }));
        addButton.click();
        expect(controller.getState().metric).toBe('new_cases_smoothed');
        controller.setCountries(['GBR']);
        controller.setMetric('total_deaths');
        expect(root.children).toHaveLength(0);
        controller.destroy();
    });

    it('does not render after being destroyed while a retry fetch is in flight', async () => {
        const fetchMock = vi.fn().mockRejectedValueOnce(new Error('offline'));
        vi.stubGlobal('fetch', fetchMock);
        const root = mountRoot();
        const controller = await startDashboard(root, { dataUrl: './slow.json' });
        expect(controller.getState().status).toBe('error');

        let resolveFetch;
        fetchMock.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveFetch = resolve;
                })
        );
        root.querySelector('[data-action="retry"]').click();
        expect(controller.getState().status).toBe('loading');
        expect(root.children.length).toBeGreaterThan(0);

        controller.destroy();
        expect(root.children).toHaveLength(0);
        expect(root.dataset.status).toBeUndefined();

        resolveFetch(okResponse(createFixture()));
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(root.children).toHaveLength(0);
        expect(root.dataset.status).toBeUndefined();
        expect(root.querySelector('.dashboard')).toBeNull();
    });

    it('rejects when no root element is provided', async () => {
        await expect(startDashboard(null, { data: createFixture() })).rejects.toThrow(
            /root must be a DOM element/
        );
    });

    it('clears a previous dashboard when startDashboard is called again on the same root', async () => {
        const root = mountRoot();
        const first = await startDashboard(root, { data: createFixture() });
        first.setMetric('total_deaths');
        const second = await startDashboard(root, {
            data: createFixture(),
            initialMetric: 'total_cases',
        });
        expect(root.querySelectorAll('.dashboard')).toHaveLength(1);
        expect(second.getState().metric).toBe('total_cases');
        expect(root.querySelector('#chart-heading').textContent).toBe('Total cases over time');
        second.destroy();
    });
});
