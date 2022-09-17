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

describe('keyboard interaction flows', () => {
    it('moves focus to the new chip after adding a country from a ranking row', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const row = root.querySelector('#ranking-chart .rank-row[data-code="GBR"]');
        row.focus();
        expect(document.activeElement).toBe(row);

        // Enter on a focused button triggers a click in browsers.
        row.click();

        expect(controller.getState().countries).toContain('GBR');
        const chipRemove = root.querySelector('.chip[data-code="GBR"] .chip__remove');
        expect(document.activeElement).toBe(chipRemove);
        expect(chipRemove.getAttribute('aria-label')).toBe(
            'Remove United Kingdom from the comparison'
        );

        // Activating the chip button removes the country and focuses the select.
        chipRemove.click();
        expect(controller.getState().countries).not.toContain('GBR');
        expect(document.activeElement).toBe(root.querySelector('#country-select'));
        controller.destroy();
    });

    it('keeps focus on the add button after adding a country through the controls', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const select = root.querySelector('#country-select');
        const addButton = root.querySelector('#add-country-btn');
        select.value = 'FRA';
        addButton.focus();
        addButton.click();
        expect(controller.getState().countries).toContain('FRA');
        expect(document.activeElement).toBe(addButton);
        controller.destroy();
    });

    it('lets the metric select, mode radios and log switch be driven by change events', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });

        const metric = root.querySelector('#metric-select');
        metric.focus();
        metric.value = 'new_cases_per_million';
        metric.dispatchEvent(new Event('change', { bubbles: true }));
        expect(document.activeElement).toBe(metric);
        expect(controller.getState().metric).toBe('new_cases_per_million');

        const aligned = root.querySelector('#mode-aligned');
        aligned.focus();
        aligned.click();
        expect(controller.getState().mode).toBe('aligned');

        const log = root.querySelector('#log-toggle');
        log.focus();
        log.click();
        expect(controller.getState().scale).toBe('log');
        expect(root.querySelector('#chart-heading').textContent).toBe(
            'New cases per million since 100 cases'
        );
        controller.destroy();
    });

    it('enters keyboard mode when the chart overlay receives focus programmatically', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');

        overlay.focus();

        expect(document.activeElement).toBe(overlay);
        const tooltip = root.querySelector('[data-chart-tooltip]');
        expect(tooltip.hidden).toBe(false);
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 1, 2020');
        expect(tooltip.querySelector('.chart-tooltip__hint--keys')).not.toBeNull();
        expect(root.querySelector('[data-chart-status]').textContent).toBe(
            'Mar 1, 2020. United States: 8. India: 1. Italy: 210.'
        );

        overlay.blur();
        expect(tooltip.hidden).toBe(true);
        controller.destroy();
    });

    it('supports Escape, Home and End while navigating the chart with the keyboard', async () => {
        const root = mountRoot();
        const controller = await startDashboard(root, { data: createFixture() });
        const overlay = root.querySelector('[data-chart-overlay]');
        overlay.dispatchEvent(new FocusEvent('focus'));
        const tooltip = root.querySelector('[data-chart-tooltip]');
        expect(tooltip.hidden).toBe(false);

        const key = (name) =>
            overlay.dispatchEvent(
                new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
            );
        key('ArrowRight');
        key('ArrowRight');
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 3, 2020');
        key('End');
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 12, 2020');
        // ArrowRight at the end stays on the last key.
        key('ArrowRight');
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 12, 2020');
        key('Home');
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 1, 2020');
        key('ArrowLeft');
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 1, 2020');
        key('Escape');
        expect(tooltip.hidden).toBe(true);
        // Navigation keys still work after Escape.
        key('ArrowRight');
        expect(tooltip.hidden).toBe(false);
        expect(tooltip.querySelector('.chart-tooltip__title').textContent).toBe('Mar 1, 2020');
        controller.destroy();
    });
});
