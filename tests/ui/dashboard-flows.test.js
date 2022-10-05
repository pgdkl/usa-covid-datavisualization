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

/**
 * Choose an option in the add-country select and fire change.
 *
 * @param {HTMLElement} root - Dashboard root.
 * @param {string} code - Country code.
 */
function addViaSelect(root, code) {
    const select = root.querySelector('#country-select');
    select.value = code;
    select.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('six-country limit flows', () => {
    it('fills the comparison through the select, blocks the seventh and allows swapping', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const hint = () => root.querySelector('[data-limit-hint]');

        addViaSelect(root, 'GBR');
        addViaSelect(root, 'FRA');
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA', 'GBR', 'FRA']);
        expect(hint().textContent).toContain('5 of 6 selected');
        expect(hint().classList.contains('control-hint--limit')).toBe(false);

        addViaSelect(root, 'BRA');
        expect(controller.getState().countries).toEqual([
            'USA',
            'IND',
            'ITA',
            'GBR',
            'FRA',
            'BRA',
        ]);
        expect(root.querySelector('#country-select').disabled).toBe(true);
        expect(root.querySelector('#add-country-btn').disabled).toBe(true);
        expect(hint().classList.contains('control-hint--limit')).toBe(true);
        expect(root.querySelectorAll('.chip')).toHaveLength(6);
        expect(root.querySelectorAll('.series-layer path.series-line')).toHaveLength(6);
        expect(root.querySelectorAll('#stats-table tbody tr')).toHaveLength(6);

        // The only remaining country (New Zealand) is still clickable in the ranking
        // but the dashboard announces the limit instead of adding a seventh country.
        const nzlRow = root.querySelector('#ranking-chart .rank-row[data-code="NZL"]');
        expect(nzlRow.disabled).toBe(false);
        nzlRow.click();
        expect(controller.getState().countries).toHaveLength(6);
        expect(root.querySelector('#live-region').textContent).toBe(
            'You can compare up to 6 countries. Remove one before adding another.'
        );

        // Remove one chip: controls unlock and the select offers the two free countries.
        root.querySelector('.chip[data-code="BRA"] .chip__remove').click();
        expect(controller.getState().countries).toHaveLength(5);
        expect(root.querySelector('#country-select').disabled).toBe(false);
        expect(
            [...root.querySelectorAll('#country-select option')].map((option) => option.value)
        ).toEqual(['BRA', 'NZL']);
        expect(hint().classList.contains('control-hint--limit')).toBe(false);
        expect(hint().textContent).toContain('5 of 6 selected');

        // Add the remaining country with the Add button.
        const select = root.querySelector('#country-select');
        select.value = 'NZL';
        root.querySelector('#add-country-btn').click();
        expect(controller.getState().countries).toEqual([
            'USA',
            'IND',
            'ITA',
            'GBR',
            'FRA',
            'NZL',
        ]);
        expect(root.querySelector('#country-select').disabled).toBe(true);
        expect(root.querySelector('[data-chip-count]').textContent).toBe(
            '6 of 6 countries selected'
        );
        controller.destroy();
    });

    it('restores the add controls after Reset from a full comparison', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries(['USA', 'IND', 'ITA', 'GBR', 'FRA', 'BRA']);
        expect(root.querySelector('#country-select').disabled).toBe(true);

        root.querySelector('#reset-btn').click();

        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA']);
        const select = root.querySelector('#country-select');
        expect(select.disabled).toBe(false);
        expect(root.querySelector('#add-country-btn').disabled).toBe(false);
        expect([...select.options].map((option) => option.value)).toEqual([
            'BRA',
            'FRA',
            'NZL',
            'GBR',
        ]);
        expect(root.querySelector('[data-limit-hint]').textContent).toContain('3 of 6 selected');
        expect(root.querySelectorAll('.chip')).toHaveLength(3);
        expect(root.querySelectorAll('.series-layer path.series-line')).toHaveLength(3);
        controller.destroy();
    });

    it('reports already-selected duplicates before checking the limit', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries(['USA', 'IND', 'ITA', 'GBR', 'FRA', 'BRA']);

        controller.addCountry('USA');
        expect(controller.getState().countries).toHaveLength(6);
        expect(root.querySelector('#live-region').textContent).toBe(
            'United States is already in the comparison.'
        );

        controller.addCountry('NZL');
        expect(root.querySelector('#live-region').textContent).toMatch(/up to 6 countries/i);
        expect(root.querySelector('.chip[data-code="NZL"]')).toBeNull();
        controller.destroy();
    });

    it('announces ignored extras when setCountries exceeds the limit', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries(['USA', 'IND', 'ITA', 'GBR', 'FRA', 'BRA', 'NZL']);

        expect(controller.getState().countries).toHaveLength(6);
        expect(root.querySelector('#live-region').textContent).toContain(
            'Extra countries were ignored.'
        );
        expect(root.querySelector('#ranking-chart .rank-row[data-code="NZL"]').dataset.selected).toBe(
            'false'
        );
        expect(root.querySelector('#ranking-chart .rank-row[data-code="NZL"]').disabled).toBe(false);

        controller.removeCountry('BRA');
        expect(root.querySelector('#live-region').textContent).toBe(
            'Brazil removed from the comparison.'
        );
        expect(root.querySelector('#country-select').disabled).toBe(false);
        controller.destroy();
    });
});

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
