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
 * Read the tooltip title, rows and visibility state.
 *
 * @param {HTMLElement} root - Dashboard root.
 * @returns {{ visible: boolean, title: string, rows: Array<{ code: string, label: string, value: string, missing: boolean }>, text: string }} Tooltip snapshot.
 */
function readTooltip(root) {
    const tooltip = root.querySelector('[data-chart-tooltip]');
    return {
        visible: tooltip.hidden === false,
        title: tooltip.querySelector('.chart-tooltip__title')?.textContent || '',
        rows: [...tooltip.querySelectorAll('.chart-tooltip__row')].map((row) => ({
            code: row.dataset.code,
            label: row.querySelector('.chart-tooltip__label').textContent,
            value: row.querySelector('.chart-tooltip__value').textContent,
            missing: row
                .querySelector('.chart-tooltip__value')
                .classList.contains('is-missing'),
        })),
        text: tooltip.textContent,
    };
}

/**
 * Dispatch a mouse event on the chart overlay.
 *
 * @param {HTMLElement} root - Dashboard root.
 * @param {string} type - Event type.
 * @param {{ clientX?: number, clientY?: number }} [init] - Mouse coordinates.
 */
function dispatchOverlay(root, type, init = {}) {
    const overlay = root.querySelector('[data-chart-overlay]');
    overlay.dispatchEvent(
        new MouseEvent(type, { bubbles: true, clientX: init.clientX ?? 0, clientY: init.clientY ?? 0 })
    );
}

describe('comparison line chart rendering', () => {
    it('renders an accessible SVG with viewBox, title, description and axes', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg).not.toBeNull();
        expect(svg.getAttribute('role')).toBe('img');
        expect(svg.getAttribute('viewBox')).toBe('0 0 860 420');
        expect(svg.getAttribute('aria-label')).toBe(
            'Line chart of New cases, 7-day average over time for United States, India, Italy'
        );
        expect(svg.getAttribute('data-mode')).toBe('timeline');
        expect(svg.querySelector('title').textContent).toBe(
            'New cases, 7-day average over time'
        );
        expect(svg.querySelector('desc').textContent).toContain('United States, India, Italy');
        expect(svg.querySelector('desc').textContent).toContain('Mar 1, 2020');
        expect(svg.querySelector('.axis--x').textContent).toMatch(/Mar/);
        expect(svg.querySelector('.axis--y').textContent.length).toBeGreaterThan(0);
        expect(svg.querySelectorAll('.grid--y line').length).toBeGreaterThan(0);
        expect(svg.querySelector('.axis-label--x').textContent).toBe('Date');
        expect(svg.querySelector('.axis-label--y').textContent).toBe(
            'New cases, 7-day average'
        );
        controller.destroy();
    });

    it('draws one coloured line per selected country with USA emphasised', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const paths = [...root.querySelectorAll('.series-layer path.series-line')];
        expect(paths.map((path) => path.dataset.code)).toEqual(['USA', 'IND', 'ITA']);
        for (const path of paths) {
            expect(path.getAttribute('d')).toMatch(/^M/);
            expect(path.getAttribute('fill')).toBeNull();
        }
        const usaGroup = root.querySelector('g.series[data-series-code="USA"]');
        expect(usaGroup.classList.contains('series--usa')).toBe(true);
        const usaPath = root.querySelector('path.series-line[data-code="USA"]');
        const indPath = root.querySelector('path.series-line[data-code="IND"]');
        expect(usaPath.getAttribute('stroke')).toBe('#c8102e');
        expect(indPath.getAttribute('stroke')).not.toBe('#c8102e');
        expect(usaPath.getAttribute('stroke')).not.toBe(indPath.getAttribute('stroke'));
        // USA has 11 non-null smoothed values (Mar 2 is null in the fixture).
        expect(usaGroup.dataset.pointCount).toBe('11');
        expect(
            root.querySelector('g.series[data-series-code="ITA"]').dataset.pointCount
        ).toBe('12');
        expect(root.querySelectorAll('.series-end').length).toBe(3);
        controller.destroy();
    });

    it('renders an interactive legend with swatches, labels and latest values', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const items = [...root.querySelectorAll('.chart-legend .legend-item')];
        expect(items.map((item) => item.dataset.code)).toEqual(['USA', 'IND', 'ITA']);
        expect(items.map((item) => item.querySelector('.legend-item__label').textContent)).toEqual([
            'United States',
            'India',
            'Italy',
        ]);
        expect(items.map((item) => item.querySelector('.legend-item__meta').textContent)).toEqual([
            '265',
            '24',
            '1,769',
        ]);
        expect(items.every((item) => item.tagName === 'BUTTON')).toBe(true);
        expect(
            items[0].querySelector('.legend-swatch').style.backgroundColor
        ).not.toBe('');
        controller.destroy();
    });

    it('dims other series while a legend item is hovered or focused', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const usaLegend = root.querySelector('.legend-item[data-code="USA"]');
        const indiaGroup = root.querySelector('g.series[data-series-code="IND"]');
        const usaGroup = root.querySelector('g.series[data-series-code="USA"]');

        usaLegend.dispatchEvent(new MouseEvent('mouseenter'));
        expect(indiaGroup.classList.contains('is-dimmed')).toBe(true);
        expect(usaGroup.classList.contains('is-dimmed')).toBe(false);
        expect(
            root.querySelector('.legend-item[data-code="IND"]').classList.contains('is-dimmed')
        ).toBe(true);

        usaLegend.dispatchEvent(new MouseEvent('mouseleave'));
        expect(indiaGroup.classList.contains('is-dimmed')).toBe(false);

        usaLegend.focus();
        usaLegend.dispatchEvent(new FocusEvent('focus'));
        expect(indiaGroup.classList.contains('is-dimmed')).toBe(true);
        usaLegend.blur();
        usaLegend.dispatchEvent(new FocusEvent('blur'));
        expect(indiaGroup.classList.contains('is-dimmed')).toBe(false);
        controller.destroy();
    });
});

describe('line chart tooltip and keyboard navigation', () => {
    it('shows formatted values for every country on mousemove and hides on mouseleave', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        expect(readTooltip(root).visible).toBe(false);

        dispatchOverlay(root, 'mousemove', { clientX: 830, clientY: 200 });
        const tip = readTooltip(root);
        expect(tip.visible).toBe(true);
        expect(tip.title).toBe('Mar 12, 2020');
        expect(tip.rows).toEqual([
            { code: 'USA', label: 'United States', value: '265', missing: false },
            { code: 'IND', label: 'India', value: '24', missing: false },
            { code: 'ITA', label: 'Italy', value: '1,769', missing: false },
        ]);
        const guide = root.querySelector('.hover-guide');
        expect(guide.getAttribute('visibility')).toBe('visible');
        expect(root.querySelectorAll('.hover-dot').length).toBe(3);
        expect(root.querySelector('.chart-tooltip').classList.contains('chart-tooltip--flip')).toBe(
            true
        );

        dispatchOverlay(root, 'mouseleave');
        expect(readTooltip(root).visible).toBe(false);
        expect(root.querySelector('.hover-guide').getAttribute('visibility')).toBe('hidden');
        expect(root.querySelectorAll('.hover-dot').length).toBe(0);
        controller.destroy();
    });

    it('shows No data for a country with a null value on the hovered date', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        dispatchOverlay(root, 'mousemove', { clientX: 136, clientY: 200 });
        const tip = readTooltip(root);
        expect(tip.title).toBe('Mar 2, 2020');
        expect(tip.rows.find((row) => row.code === 'USA')).toEqual({
            code: 'USA',
            label: 'United States',
            value: 'No data',
            missing: true,
        });
        expect(tip.rows.find((row) => row.code === 'ITA').value).toBe('280');
        controller.destroy();
    });

    it('positions the tooltip near the pointer and flips it on the right side', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const tooltip = root.querySelector('[data-chart-tooltip]');

        dispatchOverlay(root, 'mousemove', { clientX: 120, clientY: 120 });
        expect(parseFloat(tooltip.style.left)).toBeCloseTo((120 / 860) * 100, 1);
        expect(parseFloat(tooltip.style.top)).toBeCloseTo((120 / 420) * 100, 1);
        expect(tooltip.classList.contains('chart-tooltip--flip')).toBe(false);

        dispatchOverlay(root, 'mousemove', { clientX: 800, clientY: 300 });
        expect(tooltip.classList.contains('chart-tooltip--flip')).toBe(true);
        expect(parseFloat(tooltip.style.left)).toBeCloseTo((800 / 860) * 100, 1);
        controller.destroy();
    });

    it('supports arrow, Home/End and Escape keys on the focusable overlay', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        expect(overlay.getAttribute('tabindex')).toBe('0');

        overlay.dispatchEvent(new FocusEvent('focus'));
        expect(readTooltip(root).title).toBe('Mar 1, 2020');

        const press = (key) => {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            overlay.dispatchEvent(event);
            return event;
        };

        expect(press('ArrowRight').defaultPrevented).toBe(true);
        expect(readTooltip(root).title).toBe('Mar 2, 2020');
        press('End');
        expect(readTooltip(root).title).toBe('Mar 12, 2020');
        press('ArrowLeft');
        expect(readTooltip(root).title).toBe('Mar 11, 2020');
        press('Home');
        expect(readTooltip(root).title).toBe('Mar 1, 2020');
        press('PageDown');
        expect(readTooltip(root).title).toBe('Mar 8, 2020');
        press('Escape');
        expect(readTooltip(root).visible).toBe(false);
        controller.destroy();
    });

    it('hides the tooltip when the overlay loses focus', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(new FocusEvent('focus'));
        expect(readTooltip(root).visible).toBe(true);
        overlay.dispatchEvent(new FocusEvent('blur'));
        expect(readTooltip(root).visible).toBe(false);
        controller.destroy();
    });
});

describe('line chart metric, aligned mode and log scale', () => {
    it('updates chart heading, SVG label and legend when the metric changes', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        controller.setMetric('total_deaths');
        expect(root.querySelector('#chart-heading').textContent).toBe('Total deaths over time');
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.getAttribute('aria-label')).toBe(
            'Line chart of Total deaths over time for United States, India, Italy'
        );
        expect(svg.getAttribute('data-mode')).toBe('timeline');
        expect(svg.querySelector('.axis-label--y').textContent).toBe('Total deaths');
        expect(
            [...root.querySelectorAll('.legend-item__meta')].map((node) => node.textContent)
        ).toEqual(['210', '32', '463']);
        expect(root.querySelectorAll('.series-layer path.series-line').length).toBe(3);
        controller.destroy();
    });

    it('switches to aligned mode with days-since-threshold x-axis and integer ticks', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        controller.setMode('aligned');
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'New cases, 7-day average since 100 cases'
        );
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.getAttribute('data-mode')).toBe('aligned');
        expect(svg.querySelector('.axis-label--x').textContent).toBe('Days since 100 cases');
        const ticks = [...svg.querySelectorAll('.axis--x .tick text')].map(
            (node) => node.textContent
        );
        expect(ticks.length).toBeGreaterThan(0);
        expect(ticks.every((tick) => /^\d+$/.test(tick))).toBe(true);
        expect(
            root.querySelector('g.series[data-series-code="USA"]').dataset.pointCount
        ).toBe('10');
        expect(
            root.querySelector('g.series[data-series-code="IND"]').dataset.pointCount
        ).toBe('4');
        expect(
            root.querySelector('g.series[data-series-code="ITA"]').dataset.pointCount
        ).toBe('12');
        expect(root.querySelector('#chart-note').hidden).toBe(true);
        controller.destroy();
    });

    it('shows day-based tooltip values in aligned mode', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMode('aligned');

        dispatchOverlay(root, 'mousemove', { clientX: 70, clientY: 200 });
        const tip = readTooltip(root);
        expect(tip.visible).toBe(true);
        expect(tip.title).toBe('Day 0 since 100 cases');
        expect(tip.rows).toEqual([
            { code: 'USA', label: 'United States', value: '24', missing: false },
            { code: 'IND', label: 'India', value: '12', missing: false },
            { code: 'ITA', label: 'Italy', value: '210', missing: false },
        ]);

        dispatchOverlay(root, 'mousemove', { clientX: 694, clientY: 200 });
        const dayNine = readTooltip(root);
        expect(dayNine.title).toBe('Day 9 since 100 cases');
        // India only has 4 aligned days (0–3), so day 9 has no value for India.
        expect(dayNine.rows.find((row) => row.code === 'IND').value).toBe('No data');
        expect(dayNine.rows.find((row) => row.code === 'USA').value).toBe('265');
        expect(dayNine.rows.find((row) => row.code === 'ITA').value).toBe('1,420');

        dispatchOverlay(root, 'mousemove', { clientX: 830, clientY: 200 });
        const last = readTooltip(root);
        expect(last.title).toBe('Day 11 since 100 cases');
        expect(last.rows.find((row) => row.code === 'USA').value).toBe('No data');
        expect(last.rows.find((row) => row.code === 'ITA').value).toBe('1,769');
        controller.destroy();
    });

    it('omits countries that never reach 100 cases in aligned mode and explains why', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.addCountry('NZL');
        controller.setMode('aligned');

        expect(root.querySelector('g.series[data-series-code="NZL"]')).toBeNull();
        const legendCodes = [...root.querySelectorAll('.legend-item')].map(
            (item) => item.dataset.code
        );
        expect(legendCodes).toEqual(['USA', 'IND', 'ITA']);
        const note = root.querySelector('#chart-note');
        expect(note.hidden).toBe(false);
        expect(note.textContent).toBe(
            'Not shown: New Zealand has not reached 100 cases in this dataset, so it is left out of this view.'
        );
        // The country is still part of the comparison chips and stats table.
        expect(root.querySelector('.chip[data-code="NZL"]')).not.toBeNull();
        controller.destroy();
    });

    it('uses total deaths as the threshold base for death metrics in aligned mode', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('total_deaths');
        controller.setMode('aligned');

        expect(root.querySelector('#chart-heading').textContent).toBe(
            'Total deaths since 100 deaths'
        );
        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.querySelector('.axis-label--x').textContent).toBe('Days since 100 deaths');
        expect(
            root.querySelector('g.series[data-series-code="USA"]').dataset.pointCount
        ).toBe('3');
        expect(
            root.querySelector('g.series[data-series-code="ITA"]').dataset.pointCount
        ).toBe('6');
        expect(root.querySelector('g.series[data-series-code="IND"]')).toBeNull();
        const note = root.querySelector('#chart-note');
        expect(note.hidden).toBe(false);
        expect(note.textContent).toContain('India has not reached 100 deaths');
        controller.destroy();
    });

    it('shows an aligned empty message when no selected country reaches the threshold', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries(['NZL']);
        controller.setMode('aligned');

        expect(root.querySelector('#line-chart svg.line-chart__svg')).toBeNull();
        const empty = root.querySelector('#line-chart [data-empty="chart-empty"]');
        expect(empty).not.toBeNull();
        expect(empty.textContent).toContain(
            'None of the selected countries have reached 100 cases in this dataset.'
        );
        expect(root.querySelector('#chart-note').textContent).toContain(
            'New Zealand has not reached 100 cases'
        );
        controller.destroy();
    });

    it('switches to a log scale and plots only positive values', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('total_deaths');
        controller.setScale('log');

        const svg = root.querySelector('#line-chart svg.line-chart__svg');
        expect(svg.getAttribute('data-scale')).toBe('log');
        expect(svg.querySelector('.axis-label--y').textContent).toBe('Total deaths (log scale)');
        expect(svg.getAttribute('aria-label')).toMatch(/, log scale$/);
        // USA starts at 0 deaths, which is dropped on a log scale (11 of 12 points remain).
        expect(
            root.querySelector('g.series[data-series-code="USA"]').dataset.pointCount
        ).toBe('11');
        // Italy's first total_deaths row is null, so all 11 finite values are positive.
        expect(
            root.querySelector('g.series[data-series-code="ITA"]').dataset.pointCount
        ).toBe('11');
        expect(root.querySelector('#log-toggle').checked).toBe(true);
        controller.destroy();
    });

    it('shows a helpful message when no positive values exist on a log scale', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries(['NZL']);
        controller.setMetric('new_deaths_smoothed');
        controller.setScale('log');

        expect(root.querySelector('#line-chart svg.line-chart__svg')).toBeNull();
        const empty = root.querySelector('#line-chart [data-empty="chart-log-empty"]');
        expect(empty).not.toBeNull();
        expect(empty.textContent).toMatch(/zero or negative/i);

        controller.setScale('linear');
        expect(root.querySelector('#line-chart svg.line-chart__svg')).not.toBeNull();
        expect(
            root.querySelector('g.series[data-series-code="NZL"]').dataset.pointCount
        ).toBe('12');
        controller.destroy();
    });

    it('renders a neutral empty state when a selected metric has no data at all', async () => {
        const fixture = createFixture();
        for (const country of Object.values(fixture.countries)) {
            for (const row of country.data) row.total_deaths = null;
        }
        const root = mountRoot();
        const controller = await startDashboard(root, { data: fixture });
        controller.setMetric('total_deaths');

        expect(root.querySelector('#line-chart svg.line-chart__svg')).toBeNull();
        const empty = root.querySelector('#line-chart [data-empty="chart-empty"]');
        expect(empty).not.toBeNull();
        expect(empty.textContent).toMatch(/No data to plot/);
        controller.destroy();
    });
});

describe('line chart data table', () => {
    it('provides a collapsible table with formatted values and country columns', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const details = root.querySelector('#line-chart-table details.chart-data-details');
        expect(details).not.toBeNull();
        expect(details.open).toBe(false);
        expect(details.querySelector('summary').textContent).toBe('View chart data as table');

        const headers = [...details.querySelectorAll('thead th')].map((th) => th.textContent);
        expect(headers).toEqual(['Date', 'United States', 'India', 'Italy']);
        const rows = [...details.querySelectorAll('tbody tr')];
        expect(rows).toHaveLength(12);
        expect(rows[0].querySelector('th').textContent).toBe('Mar 1, 2020');
        expect(rows[0].querySelector('td[data-code="USA"]').textContent).toBe('8');
        expect(rows[1].querySelector('td[data-code="USA"]').textContent).toBe('—');
        expect(rows[1].querySelector('td[data-code="USA"]').classList.contains('is-muted')).toBe(
            true
        );
        expect(rows[11].querySelector('td[data-code="ITA"]').textContent).toBe('1,769');
        controller.destroy();
    });

    it('updates the data table for aligned mode and metric changes', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('total_deaths');
        controller.setMode('aligned');

        const details = root.querySelector('#line-chart-table details.chart-data-details');
        const headers = [...details.querySelectorAll('thead th')].map((th) => th.textContent);
        expect(headers).toEqual(['Day', 'United States', 'Italy']);
        const rows = [...details.querySelectorAll('tbody tr')];
        expect(rows).toHaveLength(6);
        expect(rows[0].querySelector('th').textContent).toMatch(/^Day 0 \(/);
        expect(rows[0].querySelector('td[data-code="USA"]').textContent).toBe('120');
        expect(rows[0].querySelector('td[data-code="ITA"]').textContent).toBe('101');
        controller.destroy();
    });

    it('removes the data table when no countries are selected', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries([]);
        expect(root.querySelector('#line-chart-table').children).toHaveLength(0);
        controller.destroy();
    });
});
