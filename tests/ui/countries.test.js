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
 * List the option values of the add-country select.
 *
 * @param {HTMLElement} root - Dashboard root.
 * @returns {string[]} Option values.
 */
function countryOptionValues(root) {
    return [...root.querySelectorAll('#country-select option')].map((option) => option.value);
}

/**
 * Pick an option in a select and dispatch a change event.
 *
 * @param {HTMLSelectElement} select - Select element.
 * @param {string} value - Option value to choose.
 */
function selectValue(select, value) {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('metric and mode controls', () => {
    it('groups the 12 metrics into optgroups by theme', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const groups = [...root.querySelectorAll('#metric-select optgroup')];
        expect(groups.map((group) => group.label)).toEqual(['Cases', 'Deaths', 'Per million']);
        expect(
            groups.map((group) => [...group.querySelectorAll('option')].map((o) => o.value))
        ).toEqual([
            ['new_cases', 'new_cases_smoothed', 'total_cases'],
            ['new_deaths', 'new_deaths_smoothed', 'total_deaths'],
            [
                'new_cases_per_million',
                'new_cases_smoothed_per_million',
                'total_cases_per_million',
                'new_deaths_per_million',
                'new_deaths_smoothed_per_million',
                'total_deaths_per_million',
            ],
        ]);
        expect(root.querySelector('#metric-select').value).toBe('new_cases_smoothed');
        expect(root.querySelector('#metric-description').textContent).toBe(
            'Seven-day rolling average of daily confirmed cases'
        );
        controller.destroy();
    });

    it('changes the metric through the select and updates chart, ranking and table', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        selectValue(root.querySelector('#metric-select'), 'total_cases');

        expect(controller.getState().metric).toBe('total_cases');
        expect(root.querySelector('#chart-heading').textContent).toBe('Total cases over time');
        expect(root.querySelector('.axis-label--y').textContent).toBe('Total cases');
        expect(
            [...root.querySelectorAll('#ranking-chart .rank-row')].map((row) => row.dataset.code)
        ).toEqual(['ITA', 'USA', 'FRA', 'GBR', 'BRA', 'IND', 'NZL']);
        const usaRow = root.querySelector('#stats-table tr[data-code="USA"]');
        expect(usaRow.querySelector('td[data-col="totalCases"]').textContent).toBe('5,130');
        expect(root.querySelector('#metric-description').textContent).toBe(
            'Cumulative confirmed cases since the start of the outbreak'
        );
        expect(root.querySelector('#live-region').textContent).toBe(
            'Metric changed to Total cases.'
        );
        controller.destroy();
    });

    it('ignores unknown metric ids from the controller', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMetric('does_not_exist');
        expect(controller.getState().metric).toBe('new_cases_smoothed');
        controller.destroy();
    });

    it('toggles aligned mode and log scale through the form controls', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const alignedInput = root.querySelector('#mode-aligned');
        alignedInput.click();
        expect(alignedInput.checked).toBe(true);
        expect(controller.getState().mode).toBe('aligned');
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'New cases, 7-day average since 100 cases'
        );
        expect(root.querySelector('#live-region').textContent).toBe(
            'Showing New cases, 7-day average by days since 100 cases.'
        );

        const timelineInput = root.querySelector('#mode-timeline');
        timelineInput.click();
        expect(timelineInput.checked).toBe(true);
        expect(controller.getState().mode).toBe('timeline');
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'New cases, 7-day average over time'
        );

        const logToggle = root.querySelector('#log-toggle');
        logToggle.click();
        expect(logToggle.checked).toBe(true);
        expect(controller.getState().scale).toBe('log');
        expect(root.querySelector('#live-region').textContent).toMatch(/Log scale enabled/);

        logToggle.click();
        expect(logToggle.checked).toBe(false);
        expect(controller.getState().scale).toBe('linear');
        expect(root.querySelector('#live-region').textContent).toMatch(/linear scale restored/);
        controller.destroy();
    });

    it('ignores unsupported mode and scale values from the controller', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setMode('diagonal');
        controller.setScale('sqrt');
        expect(controller.getState().mode).toBe('timeline');
        expect(controller.getState().scale).toBe('linear');
        controller.destroy();
    });

    it('labels every control for assistive technology', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        expect(root.querySelector('label[for="metric-select"]').textContent).toBe('Metric');
        expect(root.querySelector('label[for="country-select"]').textContent).toBe('Add a country');
        expect(root.querySelector('fieldset legend').textContent).toBe('Time axis');
        expect(root.querySelector('label[for="log-toggle"]').textContent).toContain('Log scale');
        expect(root.querySelector('#add-country-btn').textContent).toBe('Add country');
        expect(root.querySelector('#reset-btn').textContent).toBe('Reset');
        expect(
            [...root.querySelectorAll('.segmented__label')].map((label) => label.textContent)
        ).toEqual(['Over time', 'Since 100 cases']);
        controller.destroy();
    });
});

describe('adding and removing countries', () => {
    it('lists only unselected non-aggregate countries in the add-country select', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        expect(countryOptionValues(root)).toEqual(['BRA', 'FRA', 'NZL', 'GBR']);
        expect(
            [...root.querySelectorAll('#country-select option')].map((o) => o.textContent)
        ).toEqual(['Brazil', 'France', 'New Zealand', 'United Kingdom']);
        expect(root.querySelector('[data-limit-hint]').textContent).toContain(
            'Up to 6 countries can be compared at once (3 of 6 selected).'
        );
        controller.destroy();
    });

    it('adds a country with the Add country button and updates every panel', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const select = root.querySelector('#country-select');
        select.value = 'GBR';
        root.querySelector('#add-country-btn').click();

        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA', 'GBR']);
        const chips = [...root.querySelectorAll('.chip')].map((chip) => chip.dataset.code);
        expect(chips).toEqual(['USA', 'IND', 'ITA', 'GBR']);
        expect(root.querySelector('.chip[data-code="GBR"] .chip__label').textContent).toBe(
            'United Kingdom'
        );
        expect(root.querySelectorAll('.series-layer path.series-line')).toHaveLength(4);
        expect(root.querySelector('path.series-line[data-code="GBR"]')).not.toBeNull();
        expect(
            root.querySelector('#ranking-chart .rank-row[data-code="GBR"]').dataset.selected
        ).toBe('true');
        expect(root.querySelector('#stats-table tr[data-code="GBR"]')).not.toBeNull();
        expect(countryOptionValues(root)).toEqual(['BRA', 'FRA', 'NZL']);
        expect(root.querySelector('[data-chip-count]').textContent).toBe(
            '4 of 6 countries selected'
        );
        expect(root.querySelector('#live-region').textContent).toBe(
            'United Kingdom added to the comparison.'
        );
        controller.destroy();
    });

    it('adds a country immediately when the add-country select changes', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        selectValue(root.querySelector('#country-select'), 'FRA');

        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA', 'FRA']);
        expect(root.querySelector('.chip[data-code="FRA"] .chip__label').textContent).toBe(
            'France'
        );
        expect(root.querySelector('#live-region').textContent).toBe(
            'France added to the comparison.'
        );
        controller.destroy();
    });

    it('does not add duplicates or unknown countries', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        controller.addCountry('USA');
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA']);
        expect(root.querySelector('#live-region').textContent).toBe(
            'United States is already in the comparison.'
        );

        controller.addCountry('ZZZ');
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA']);
        expect(root.querySelector('#live-region').textContent).toBe(
            'That country is not available in this dataset.'
        );
        controller.destroy();
    });

    it('removes a country with its chip button and restores it to the select', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const removeButton = root.querySelector('.chip[data-code="IND"] .chip__remove');
        expect(removeButton.getAttribute('aria-label')).toBe(
            'Remove India from the comparison'
        );
        removeButton.click();

        expect(controller.getState().countries).toEqual(['USA', 'ITA']);
        expect(root.querySelector('.chip[data-code="IND"]')).toBeNull();
        expect(root.querySelector('g.series[data-series-code="IND"]')).toBeNull();
        expect(root.querySelector('#stats-table tr[data-code="IND"]')).toBeNull();
        expect(countryOptionValues(root)).toEqual(['BRA', 'FRA', 'IND', 'NZL', 'GBR']);
        expect(root.querySelector('#live-region').textContent).toBe(
            'India removed from the comparison.'
        );
        expect(document.activeElement).toBe(root.querySelector('#country-select'));
        controller.destroy();
    });

    it('keeps USA styled with its own chip class and colour', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const usaChip = root.querySelector('.chip[data-code="USA"]');
        expect(usaChip.classList.contains('chip--usa')).toBe(true);
        expect(root.querySelector('.chip[data-code="ITA"]').classList.contains('chip--usa')).toBe(
            false
        );
        expect(usaChip.querySelector('.chip__swatch').style.backgroundColor).not.toBe('');
        controller.destroy();
    });
});

describe('six-country limit and reset', () => {
    it('disables adding and shows a hint when six countries are selected', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        root.querySelector('#ranking-chart .rank-row[data-code="GBR"]').click();
        root.querySelector('#ranking-chart .rank-row[data-code="FRA"]').click();
        controller.addCountry('BRA');

        expect(controller.getState().countries).toHaveLength(6);
        expect(root.querySelectorAll('.chip')).toHaveLength(6);
        expect(root.querySelector('#country-select').disabled).toBe(true);
        expect(root.querySelector('#add-country-btn').disabled).toBe(true);
        expect(root.querySelector('#country-select option').textContent).toBe(
            'Limit reached (6 countries)'
        );
        const hint = root.querySelector('[data-limit-hint]');
        expect(hint.textContent).toContain('Limit reached');
        expect(hint.textContent).toContain('up to 6 countries');
        expect(hint.classList.contains('control-hint--limit')).toBe(true);
        expect(root.querySelector('[data-chip-count]').textContent).toBe(
            '6 of 6 countries selected'
        );

        controller.addCountry('NZL');
        expect(controller.getState().countries).toEqual([
            'USA',
            'IND',
            'ITA',
            'GBR',
            'FRA',
            'BRA',
        ]);
        expect(root.querySelector('#live-region').textContent).toBe(
            'You can compare up to 6 countries. Remove one before adding another.'
        );

        root.querySelector('.chip[data-code="BRA"] .chip__remove').click();
        expect(controller.getState().countries).toHaveLength(5);
        expect(root.querySelector('#country-select').disabled).toBe(false);
        expect(countryOptionValues(root)).toEqual(['BRA', 'NZL']);
        controller.destroy();
    });

    it('sanitises setCountries: deduplicates, drops unknown codes and caps at six', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        controller.setCountries([
            'USA',
            'USA',
            'IND',
            'ITA',
            'GBR',
            'FRA',
            'BRA',
            'NZL',
            'XXX',
        ]);
        expect(controller.getState().countries).toEqual([
            'USA',
            'IND',
            'ITA',
            'GBR',
            'FRA',
            'BRA',
        ]);
        expect(root.querySelector('#live-region').textContent).toBe(
            'You can compare up to 6 countries at once. Extra countries were ignored.'
        );
        // getState returns a copy that cannot mutate internal state.
        const snapshot = controller.getState();
        snapshot.countries.push('NZL');
        expect(controller.getState().countries).not.toContain('NZL');
        controller.destroy();
    });

    it('treats a non-array setCountries input as an empty selection', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries('USA');
        expect(controller.getState().countries).toEqual([]);
        expect(root.querySelector('#line-chart [data-empty="chart-empty"]')).not.toBeNull();
        controller.destroy();
    });

    it('resets countries, metric, mode and scale with the Reset button', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        root.querySelector('#ranking-chart .rank-row[data-code="GBR"]').click();
        selectValue(root.querySelector('#metric-select'), 'total_deaths');
        root.querySelector('#mode-aligned').click();
        root.querySelector('#log-toggle').click();
        expect(controller.getState()).toEqual({
            status: 'ready',
            countries: ['USA', 'IND', 'ITA', 'GBR'],
            metric: 'total_deaths',
            mode: 'aligned',
            scale: 'log',
        });

        root.querySelector('#reset-btn').click();

        expect(controller.getState()).toEqual({
            status: 'ready',
            countries: ['USA', 'IND', 'ITA'],
            metric: 'new_cases_smoothed',
            mode: 'timeline',
            scale: 'linear',
        });
        expect(root.querySelector('#metric-select').value).toBe('new_cases_smoothed');
        expect(root.querySelector('#mode-timeline').checked).toBe(true);
        expect(root.querySelector('#log-toggle').checked).toBe(false);
        expect([...root.querySelectorAll('.chip')].map((chip) => chip.dataset.code)).toEqual([
            'USA',
            'IND',
            'ITA',
        ]);
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'New cases, 7-day average over time'
        );
        expect(root.querySelector('#line-chart svg').getAttribute('data-scale')).toBe('linear');
        expect(root.querySelector('#live-region').textContent).toBe(
            'Reset to the default view: United States, India, Italy.'
        );
        controller.destroy();
    });

    it('recovers from an empty selection with Reset', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        controller.setCountries([]);
        expect(controller.getState().countries).toEqual([]);
        controller.reset();
        expect(controller.getState().countries).toEqual(['USA', 'IND', 'ITA']);
        expect(root.querySelector('#line-chart svg.line-chart__svg')).not.toBeNull();
        controller.destroy();
    });
});
