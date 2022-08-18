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
