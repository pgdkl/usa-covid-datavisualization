import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDashboard } from '../../src/app.js';
import { createFixture } from './fixture.js';

const STYLES_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../src/styles');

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

describe('accessibility structure', () => {
    it('uses landmarks and a single h1 with labelled sections', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        expect(root.querySelectorAll('h1')).toHaveLength(1);
        expect(root.querySelector('h1').textContent).toBe('How is the USA handling COVID-19?');
        expect(root.querySelector('header.hero h1')).not.toBeNull();
        expect(root.querySelector('main h1')).toBeNull();
        expect([...root.querySelectorAll('main h2')].map((h) => h.textContent)).toEqual([
            'Key figures at a glance',
            'New cases, 7-day average over time',
            'Top 10 countries',
            'Latest statistics',
        ]);

        const labelledSections = [...root.querySelectorAll('main section[aria-labelledby]')];
        expect(labelledSections.length).toBe(4);
        for (const section of labelledSections) {
            const id = section.getAttribute('aria-labelledby');
            expect(root.querySelector(`#${id}`)).not.toBeNull();
        }
        expect(root.querySelector('.skip-link').getAttribute('href')).toBe('#main-content');
        controller.destroy();
    });

    it('gives every form control an accessible label', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const metric = root.querySelector('#metric-select');
        expect(root.querySelector(`label[for="${metric.id}"]`)).not.toBeNull();
        const country = root.querySelector('#country-select');
        expect(root.querySelector(`label[for="${country.id}"]`)).not.toBeNull();
        const log = root.querySelector('#log-toggle');
        expect(root.querySelector(`label[for="${log.id}"]`)).not.toBeNull();
        expect(log.getAttribute('role')).toBe('switch');

        const radios = [...root.querySelectorAll('input[name="mode"]')];
        expect(radios).toHaveLength(2);
        for (const radio of radios) {
            const label = radio.closest('label');
            expect(label).not.toBeNull();
            expect(label.textContent.trim().length).toBeGreaterThan(0);
        }
        expect(root.querySelector('.segmented').getAttribute('aria-label')).toBe(
            'Time axis mode'
        );
        controller.destroy();
    });

    it('describes the SVG chart, overlay and legend for assistive technology', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.getAttribute('role')).toBe('img');
        expect(svg.querySelector('title').textContent.length).toBeGreaterThan(0);
        const desc = svg.querySelector('desc');
        expect(desc.textContent.length).toBeGreaterThan(0);
        expect(svg.getAttribute('aria-describedby')).toBe(desc.id);

        const overlay = root.querySelector('[data-chart-overlay]');
        expect(overlay.getAttribute('tabindex')).toBe('0');
        expect(overlay.getAttribute('aria-label')).toMatch(/arrow keys/i);
        expect(overlay.getAttribute('aria-label')).toMatch(/each date/i);

        const legend = root.querySelector('.chart-legend');
        expect(legend.getAttribute('role')).toBe('group');
        expect(legend.getAttribute('aria-label')).toMatch(/legend/i);
        expect(root.querySelectorAll('.legend-item[data-code]')).toHaveLength(3);

        const tooltip = root.querySelector('[data-chart-tooltip]');
        expect(tooltip.getAttribute('role')).toBe('tooltip');
        expect(tooltip.hidden).toBe(true);
        controller.destroy();
    });

    it('labels ranking rows, chips and table headers semantically', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const list = root.querySelector('#ranking-chart ol.rank-list');
        expect(list.getAttribute('aria-label')).toMatch(/Top 7 countries ranked by/);
        const firstRow = root.querySelector('#ranking-chart .rank-row');
        expect(firstRow.tagName).toBe('BUTTON');
        expect(firstRow.getAttribute('type')).toBe('button');
        expect(firstRow.getAttribute('aria-label')).toMatch(
            /^Rank 1: Italy, 1,769 New cases, 7-day average\. Already in the comparison\.$/
        );
        expect(firstRow.disabled).toBe(true);

        const chipList = root.querySelector('.chips');
        expect(chipList.getAttribute('aria-labelledby')).toBe('chips-label');
        for (const button of root.querySelectorAll('.chip__remove')) {
            expect(button.getAttribute('aria-label')).toMatch(/^Remove .+ from the comparison$/);
        }

        const table = root.querySelector('#stats-table table');
        expect(table.querySelector('caption').textContent.length).toBeGreaterThan(10);
        expect(table.querySelectorAll('thead th[scope="col"]')).toHaveLength(8);
        expect(table.querySelectorAll('tbody th[scope="row"]')).toHaveLength(3);
        controller.destroy();
    });

    it('keeps a polite live region for announcements', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const live = root.querySelector('#live-region');
        expect(live.getAttribute('role')).toBe('status');
        expect(live.getAttribute('aria-live')).toBe('polite');
        expect(live.getAttribute('aria-atomic')).toBe('true');
        expect(live.classList.contains('visually-hidden')).toBe(true);

        controller.setScale('log');
        expect(live.textContent).toMatch(/Log scale enabled/);
        controller.destroy();
    });

    it('marks loading and error panels with live roles and retry button label', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: { invalid: true } });
        const alert = root.querySelector('[role="alert"]');
        expect(alert).not.toBeNull();
        expect(alert.querySelector('.status-panel__title').tagName).toBe('H1');
        expect(alert.querySelector('button').getAttribute('aria-label')).toMatch(/retry/i);
        controller.destroy();
    });
});

describe('empty selection state', () => {
    it('shows clear empty states across the chart, chips and table but keeps the ranking', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries([]);

        // Chart card
        expect(root.querySelector('#line-chart svg.line-chart__svg')).toBeNull();
        const chartEmpty = root.querySelector('#line-chart [data-empty="chart-empty"]');
        expect(chartEmpty).not.toBeNull();
        expect(chartEmpty.getAttribute('role')).toBe('status');
        expect(chartEmpty.textContent).toContain('No data to plot');
        expect(chartEmpty.textContent).toContain(
            'No countries selected. Add a country from the controls above or reset to the default comparison.'
        );
        expect(root.querySelector('#line-chart .chart-legend')).toBeNull();
        expect(root.querySelector('#line-chart-table').children).toHaveLength(0);
        expect(root.querySelector('#chart-subtitle').textContent).toMatch(
            /No countries are selected\./
        );
        expect(root.querySelector('#chart-note').hidden).toBe(true);

        // Chips
        expect(root.querySelector('.chips')).toBeNull();
        const chipsEmpty = root.querySelector('[data-chips-empty]');
        expect(chipsEmpty.textContent).toContain('No countries selected.');
        expect(root.querySelector('[data-chip-count]').textContent).toBe(
            '0 of 6 countries selected'
        );

        // Ranking still renders the global top 10
        expect(root.querySelectorAll('#ranking-chart .rank-row')).toHaveLength(7);

        // Stats table empty state
        expect(root.querySelector('#stats-table [data-empty="stats-empty"]')).not.toBeNull();

        // KPI cards stay visible
        expect(root.querySelectorAll('.kpi-card')).toHaveLength(6);

        // Controls allow adding a country again
        expect(root.querySelector('#country-select').disabled).toBe(false);
        expect(root.querySelector('#add-country-btn').disabled).toBe(false);
        expect(root.querySelector('#live-region').textContent).toBe(
            'No countries selected. The comparison chart is empty.'
        );
        controller.destroy();
    });

    it('recovers from the empty selection when a country is added', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries([]);

        const select = root.querySelector('#country-select');
        select.value = 'ITA';
        root.querySelector('#add-country-btn').click();

        expect(controller.getState().countries).toEqual(['ITA']);
        expect(root.querySelector('#line-chart svg.line-chart__svg')).not.toBeNull();
        expect(root.querySelector('#line-chart .chart-legend')).not.toBeNull();
        expect(root.querySelector('.chip[data-code="ITA"]')).not.toBeNull();
        expect(root.querySelector('#stats-table table')).not.toBeNull();
        expect(root.querySelector('#line-chart-table details')).not.toBeNull();
        controller.destroy();
    });
});

describe('stylesheets', () => {
    it('ships the four custom stylesheets with tokens and reduced-motion rules', () => {
        const files = readdirSync(STYLES_DIR).filter((file) => file.endsWith('.css')).sort();
        expect(files).toEqual(['base.css', 'charts.css', 'components.css', 'layout.css']);
        const content = Object.fromEntries(
            files.map((file) => [file, readFileSync(join(STYLES_DIR, file), 'utf8')])
        );
        expect(content['base.css']).toContain('--color-navy-900');
        expect(content['base.css']).toContain('prefers-reduced-motion: reduce');
        expect(content['base.css']).toContain(':focus-visible');
        expect(content['layout.css']).toContain('.kpi-grid');
        expect(content['components.css']).toContain('.chip');
        expect(content['charts.css']).toContain('.chart-tooltip');
        for (const [file, css] of Object.entries(content)) {
            expect(css, `${file} should not load external resources`).not.toMatch(
                /@import\s+url|https?:\/\//
            );
        }
    });
});
